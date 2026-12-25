import React, { useEffect, useState } from 'react';
import { deleteDoc, doc } from 'firebase/firestore';
import {
  auth,
  db,
  deleteUser,
  sendEmailVerification,
  updatePassword,
} from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  fetchBlockedIds,
  fetchProfile,
  toggleBlock,
  updateUserProfile,
} from '../services/firestoreService';
import { splitCsvTags } from '../lib/formatters';
import type { Language, RouteName, ThemeMode, UserProfile } from '../types/models';
import { Avatar } from '../components/SharedUI';

type TabKey =
  | 'account'
  | 'profile'
  | 'password'
  | 'privacy'
  | 'notifications'
  | 'language'
  | 'appearance'
  | 'blocked'
  | 'danger';

export function SettingsPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user, profile, privateData, refreshProfile, updatePreferences, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();

  const [tab, setTab] = useState<TabKey>('account');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [profileForm, setProfileForm] = useState({
    displayName: profile?.displayName || '',
    username: profile?.username || '',
    bio: profile?.bio || '',
    location: profile?.location || '',
    website: profile?.website || '',
    skills: (profile?.skills || []).join(', '),
  });

  const [newPassword, setNewPassword] = useState('');
  const [blockedUsers, setBlockedUsers] = useState<UserProfile[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState('');

  useEffect(() => {
    if (profile) {
      setProfileForm({
        displayName: profile.displayName || '',
        username: profile.username || '',
        bio: profile.bio || '',
        location: profile.location || '',
        website: profile.website || '',
        skills: (profile.skills || []).join(', '),
      });
    }
  }, [profile]);

  useEffect(() => {
    if (tab !== 'blocked' || !user?.uid) return;
    void fetchBlockedIds(user.uid).then(async (ids) => {
      const list = await Promise.all(ids.map((id) => fetchProfile(id)));
      setBlockedUsers(list.filter(Boolean) as UserProfile[]);
    });
  }, [tab, user?.uid]);

  const flash = (msg: string) => {
    setErrorMsg('');
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 3000);
  };

  if (!user || !profile) {
    return null;
  }

  const isPasswordProvider = user.providerData.some((p) => p.providerId === 'password');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateUserProfile(user.uid, {
        displayName: profileForm.displayName.trim(),
        username: profileForm.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, ''),
        bio: profileForm.bio.trim(),
        location: profileForm.location.trim(),
        website: profileForm.website.trim(),
        skills: splitCsvTags(profileForm.skills, 10),
      });
      await refreshProfile();
      flash(t.settings.savedSuccess);
    } catch {
      setErrorMsg(t.common.errorGeneric);
    }
  };

  const handlePrivacyToggle = async (field: 'isPrivate' | 'showOnlineStatus', val: boolean) => {
    await updateUserProfile(user.uid, { [field]: val });
    await refreshProfile();
    flash(t.settings.savedSuccess);
  };

  const handleNotifyToggle = async (
    field: 'notifyFollow' | 'notifyLike' | 'notifyComment' | 'notifyMessage' | 'notifyCommunity',
    val: boolean,
  ) => {
    await updatePreferences({ [field]: val });
    flash(t.settings.savedSuccess);
  };

  const handleLanguage = async (lang: Language) => {
    setLanguage(lang);
    await updatePreferences({ language: lang });
    flash(t.settings.savedSuccess);
  };

  const handleTheme = async (mode: ThemeMode) => {
    setTheme(mode);
    await updatePreferences({ theme: mode });
    flash(t.settings.savedSuccess);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    if (newPassword.length < 6) {
      setErrorMsg(t.auth.weakPassword);
      return;
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
      setNewPassword('');
      flash(t.settings.passwordUpdated);
    } catch {
      setErrorMsg(t.common.errorGeneric);
    }
  };

  const handleUnblock = async (blockedId: string) => {
    await toggleBlock(user.uid, blockedId, true);
    setBlockedUsers((prev) => prev.filter((u) => u.uid !== blockedId));
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE' && deleteConfirm !== 'OCHIRISH') return;
    try {
      await deleteDoc(doc(db, 'privateUsers', user.uid)).catch(() => {});
      await deleteDoc(doc(db, 'profiles', user.uid)).catch(() => {});
      if (auth.currentUser) {
        await deleteUser(auth.currentUser);
      }
      await logout().catch(() => {});
      navigate('landing');
    } catch {
      setErrorMsg(t.common.errorGeneric);
    }
  };

  const tabs: TabKey[] = [
    'account',
    'profile',
    'password',
    'privacy',
    'notifications',
    'language',
    'appearance',
    'blocked',
    'danger',
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
        {t.settings.title}
      </h1>

      <div className="grid md:grid-cols-12 gap-6 items-start">
        <nav className="md:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-2 space-y-0.5">
          {tabs.map((k) => (
            <button
              key={k}
              onClick={() => {
                setTab(k);
                setStatusMsg('');
                setErrorMsg('');
              }}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                tab === k
                  ? k === 'danger'
                    ? 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400'
                    : 'bg-blue-600/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              {t.settings.tabs[k]}
            </button>
          ))}
        </nav>

        <div className="md:col-span-9 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6 space-y-5">
          {statusMsg && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-sm text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {tab === 'account' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.account}</h2>
              <div className="text-sm space-y-2 text-slate-700 dark:text-slate-300">
                <p><span className="text-slate-500">{t.auth.email}:</span> {user.email}</p>
                <p><span className="text-slate-500">{t.auth.username}:</span> @{profile.username}</p>
                <p>
                  <span className="text-slate-500">Email status:</span>{' '}
                  {user.emailVerified ? 'Verified' : 'Unverified'}
                </p>
              </div>
              {!user.emailVerified && (
                <button
                  onClick={async () => {
                    await sendEmailVerification(user);
                    flash(t.auth.verifyEmailSent);
                  }}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  {t.auth.resendVerify}
                </button>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.profile}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <input value={profileForm.displayName} onChange={(e) => setProfileForm((f) => ({ ...f, displayName: e.target.value }))} placeholder={t.auth.fullName} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
                <input value={profileForm.username} onChange={(e) => setProfileForm((f) => ({ ...f, username: e.target.value }))} placeholder={t.auth.username} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
              </div>
              <textarea rows={3} value={profileForm.bio} onChange={(e) => setProfileForm((f) => ({ ...f, bio: e.target.value }))} placeholder={t.profile.bio} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
              <div className="grid sm:grid-cols-2 gap-3">
                <input value={profileForm.location} onChange={(e) => setProfileForm((f) => ({ ...f, location: e.target.value }))} placeholder={t.profile.location} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
                <input value={profileForm.website} onChange={(e) => setProfileForm((f) => ({ ...f, website: e.target.value }))} placeholder={t.profile.website} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
              </div>
              <input value={profileForm.skills} onChange={(e) => setProfileForm((f) => ({ ...f, skills: e.target.value }))} placeholder={t.auth.skillsHint} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
              <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer">
                {t.common.save}
              </button>
            </form>
          )}

          {tab === 'password' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.password}</h2>
              {isPasswordProvider ? (
                <form onSubmit={handlePasswordChange} className="space-y-3 max-w-sm">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t.settings.newPassword}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
                  />
                  <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer">
                    {t.common.save}
                  </button>
                </form>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {t.settings.passwordGoogleNote}
                </p>
              )}
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.privacy}</h2>
              <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                <span className="text-sm text-slate-800 dark:text-slate-200">{t.settings.privacyPrivate}</span>
                <input
                  type="checkbox"
                  checked={!!profile.isPrivate}
                  onChange={(e) => handlePrivacyToggle('isPrivate', e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
              <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                <span className="text-sm text-slate-800 dark:text-slate-200">{t.settings.privacyOnline}</span>
                <input
                  type="checkbox"
                  checked={!!profile.showOnlineStatus}
                  onChange={(e) => handlePrivacyToggle('showOnlineStatus', e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
              </label>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.notifications}</h2>
              {(
                [
                  ['notifyFollow', t.settings.notifyFollow],
                  ['notifyLike', t.settings.notifyLike],
                  ['notifyComment', t.settings.notifyComment],
                  ['notifyMessage', t.settings.notifyMessage],
                  ['notifyCommunity', t.settings.notifyCommunity],
                ] as const
              ).map(([field, label]) => (
                <label key={field} className="flex items-center justify-between gap-4 py-2 cursor-pointer">
                  <span className="text-sm text-slate-800 dark:text-slate-200">{label}</span>
                  <input
                    type="checkbox"
                    checked={privateData?.[field] !== false}
                    onChange={(e) => handleNotifyToggle(field, e.target.checked)}
                    className="w-4 h-4 accent-blue-600"
                  />
                </label>
              ))}
            </div>
          )}

          {tab === 'language' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.language}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.settings.languageDesc}</p>
              <div className="grid sm:grid-cols-3 gap-3">
                {(
                  [
                    ['uz', "O'zbekcha"],
                    ['ru', 'Русский'],
                    ['en', 'English'],
                  ] as [Language, string][]
                ).map(([code, label]) => (
                  <button
                    key={code}
                    onClick={() => handleLanguage(code)}
                    className={`p-4 rounded-xl border text-left font-medium text-sm cursor-pointer transition-colors ${
                      language === code
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'appearance' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.appearance}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">{t.settings.appearanceDesc}</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {(['light', 'dark'] as ThemeMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => handleTheme(mode)}
                    className={`p-4 rounded-xl border text-left font-medium text-sm cursor-pointer transition-colors ${
                      theme === mode
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    {mode === 'light' ? t.common.lightMode : t.common.darkMode}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'blocked' && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold">{t.settings.tabs.blocked}</h2>
              {blockedUsers.length === 0 ? (
                <p className="text-sm text-slate-500">{t.settings.noBlocked}</p>
              ) : (
                blockedUsers.map((u) => (
                  <div key={u.uid} className="flex items-center justify-between gap-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                      <span className="text-sm font-medium">{u.displayName}</span>
                    </div>
                    <button
                      onClick={() => handleUnblock(u.uid)}
                      className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      {t.profile.unblock}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'danger' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-red-600 dark:text-red-400">
                {t.settings.tabs.danger}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t.settings.deleteAccountWarning}
              </p>
              <input
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder={t.settings.deleteConfirmText}
                className="w-full max-w-xs rounded-lg border border-red-300 dark:border-red-900 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
              <div>
                <button
                  onClick={handleDeleteAccount}
                  disabled={deleteConfirm !== 'DELETE' && deleteConfirm !== 'OCHIRISH'}
                  className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white text-sm font-semibold cursor-pointer"
                >
                  {t.settings.deleteAccountBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
