import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  signInWithPopup,
  signOut,
} from '../lib/firebase';
import type { Language, PrivateUserData, ThemeMode, UserProfile } from '../types/models';
import { useTheme } from './ThemeContext';
import { useLanguage } from './LanguageContext';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  privateData: PrivateUserData | null;
  authReady: boolean;
  isAdmin: boolean;
  unreadNotifications: number;
  unreadMessages: number;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updatePreferences: (patch: Partial<PrivateUserData>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function makeUsernameFromUser(user: User): string {
  const base = (user.email?.split('@')[0] || user.displayName || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 24);
  return `${base || 'member'}${user.uid.slice(0, 4).toLowerCase()}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setTheme, theme } = useTheme();
  const { setLanguage, language } = useLanguage();

  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateData, setPrivateData] = useState<PrivateUserData | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const ensureUserDocuments = useCallback(
    async (firebaseUser: User) => {
      const profileRef = doc(db, 'profiles', firebaseUser.uid);
      const privateRef = doc(db, 'privateUsers', firebaseUser.uid);

      try {
        const profileSnap = await getDoc(profileRef);
        if (!profileSnap.exists()) {
          const initialProfile = {
            uid: firebaseUser.uid,
            username: makeUsernameFromUser(firebaseUser),
            displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Member',
            bio: '',
            location: '',
            website: '',
            avatarUrl: firebaseUser.photoURL || '',
            coverUrl: '',
            interests: [] as string[],
            skills: [] as string[],
            isPrivate: false,
            showOnlineStatus: true,
            isSuspended: false,
            followersCount: 0,
            followingCount: 0,
            postsCount: 0,
            projectsCount: 0,
            onboarded: false,
            lastActiveAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, initialProfile);
        } else {
          await updateDoc(profileRef, {
            lastActiveAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }

        const privateSnap = await getDoc(privateRef);
        if (!privateSnap.exists()) {
          const initialPrivate = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            language: (localStorage.getItem('connecto_lang') as Language) || language || 'uz',
            theme: (localStorage.getItem('connecto_theme') as ThemeMode) || theme || 'light',
            notifyFollow: true,
            notifyLike: true,
            notifyComment: true,
            notifyMessage: true,
            notifyCommunity: true,
            recentSearches: [] as string[],
            updatedAt: serverTimestamp(),
          };
          await setDoc(privateRef, initialPrivate);
          setPrivateData(initialPrivate as unknown as PrivateUserData);
        } else {
          const data = privateSnap.data() as PrivateUserData;
          setPrivateData(data);
          if (data.language === 'uz' || data.language === 'ru' || data.language === 'en') {
            setLanguage(data.language);
          }
          if (data.theme === 'light' || data.theme === 'dark') {
            setTheme(data.theme);
          }
        }

        const adminCheckEmail =
          firebaseUser.emailVerified && firebaseUser.email === ADMIN_EMAIL;
        if (adminCheckEmail) {
          setIsAdmin(true);
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
            setIsAdmin(adminSnap.exists());
          } catch {
            setIsAdmin(false);
          }
        }

        const freshProfile = await getDoc(profileRef);
        if (freshProfile.exists()) {
          setProfile(freshProfile.data() as UserProfile);
        }
      } catch (error) {
        console.error('Error initializing user docs:', error);
      }
    },
    [language, setLanguage, setTheme, theme],
  );

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const snap = await getDoc(doc(db, 'profiles', auth.currentUser.uid));
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      }
      const pSnap = await getDoc(doc(db, 'privateUsers', auth.currentUser.uid));
      if (pSnap.exists()) {
        setPrivateData(pSnap.data() as PrivateUserData);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `profiles/${auth.currentUser.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await ensureUserDocuments(nextUser);
      } else {
        setProfile(null);
        setPrivateData(null);
        setIsAdmin(false);
        setUnreadNotifications(0);
        setUnreadMessages(0);
      }
      setAuthReady(true);
    });
    return unsub;
  }, [ensureUserDocuments]);

  // Live unread notifications listener
  useEffect(() => {
    if (!authReady || !user?.uid) return;
    const path = 'notifications';
    const q = query(
      collection(db, path),
      where('recipientId', '==', user.uid),
      where('isRead', '==', false),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setUnreadNotifications(snap.size);
      },
      (err) => {
        console.warn('Notification count listener error:', err.message);
      },
    );
    return unsub;
  }, [authReady, user?.uid]);

  // Live unread conversations listener
  useEffect(() => {
    if (!authReady || !user?.uid) return;
    const path = 'conversations';
    const q = query(
      collection(db, path),
      where('participantIds', 'array-contains', user.uid),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        let count = 0;
        snap.forEach((docSnap) => {
          const data = docSnap.data();
          if (Array.isArray(data.unreadBy) && data.unreadBy.includes(user.uid)) {
            count += 1;
          }
        });
        setUnreadMessages(count);
      },
      (err) => {
        console.warn('Conversation unread listener error:', err.message);
      },
    );
    return unsub;
  }, [authReady, user?.uid]);

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updatePreferences = async (patch: Partial<PrivateUserData>) => {
    if (!user?.uid) return;
    const ref = doc(db, 'privateUsers', user.uid);
    try {
      const merged = {
        uid: user.uid,
        email: privateData?.email || user.email || '',
        language: patch.language ?? privateData?.language ?? language,
        theme: patch.theme ?? privateData?.theme ?? theme,
        notifyFollow: patch.notifyFollow ?? privateData?.notifyFollow ?? true,
        notifyLike: patch.notifyLike ?? privateData?.notifyLike ?? true,
        notifyComment: patch.notifyComment ?? privateData?.notifyComment ?? true,
        notifyMessage: patch.notifyMessage ?? privateData?.notifyMessage ?? true,
        notifyCommunity: patch.notifyCommunity ?? privateData?.notifyCommunity ?? true,
        recentSearches: (patch.recentSearches ?? privateData?.recentSearches ?? []).slice(0, 10),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, merged);
      setPrivateData(merged as unknown as PrivateUserData);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `privateUsers/${user.uid}`);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        privateData,
        authReady,
        isAdmin,
        unreadNotifications,
        unreadMessages,
        loginWithGoogle,
        logout,
        refreshProfile,
        updatePreferences,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
