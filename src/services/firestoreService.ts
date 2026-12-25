import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { makeDeterministicId, sanitizeExternalUrl, slugify } from '../lib/validation';
import {
  GENERATED_ASSETS,
  type CommentItem,
  type Community,
  type CommunityMember,
  type CommunityRole,
  type NotificationType,
  type Post,
  type ProjectItem,
  type ReportItem,
  type UserProfile,
} from '../types/models';

// ---- Notifications Helper ----
export async function createNotification(params: {
  recipientId: string;
  actor: Pick<UserProfile, 'uid' | 'displayName' | 'avatarUrl'>;
  type: NotificationType;
  entityId?: string;
  entityType?: string;
  text: string;
}) {
  if (!params.recipientId || params.recipientId === params.actor.uid) return;
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientId: params.recipientId,
      actorId: params.actor.uid,
      actorName: params.actor.displayName,
      actorAvatar: params.actor.avatarUrl || '',
      type: params.type,
      entityId: params.entityId || '',
      entityType: params.entityType || '',
      text: params.text.slice(0, 280),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Could not write notification:', error);
  }
}

export async function markNotificationRead(notificationId: string) {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(userId: string) {
  try {
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', userId),
      where('isRead', '==', false),
      limit(100),
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    snap.forEach((docSnap) => {
      batch.update(docSnap.ref, { isRead: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

// ---- Profiles & Social Graph ----
export async function fetchProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `profiles/${uid}`);
  }
}

export async function fetchPublicProfiles(maxCount = 40): Promise<UserProfile[]> {
  try {
    const q = query(
      collection(db, 'profiles'),
      where('isPrivate', '==', false),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

export async function updateUserProfile(uid: string, patch: Partial<UserProfile>) {
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    const allowed: (keyof UserProfile)[] = [
      'username',
      'displayName',
      'bio',
      'location',
      'website',
      'avatarUrl',
      'coverUrl',
      'interests',
      'skills',
      'isPrivate',
      'showOnlineStatus',
      'onboarded',
    ];
    for (const key of allowed) {
      if (patch[key] !== undefined) {
        if (key === 'website') {
          payload[key] = sanitizeExternalUrl(String(patch[key]));
        } else {
          payload[key] = patch[key];
        }
      }
    }
    await updateDoc(doc(db, 'profiles', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${uid}`);
  }
}

export async function checkIsFollowing(followerId: string, followingId: string): Promise<boolean> {
  const id = `${followerId}_${followingId}`;
  try {
    const snap = await getDoc(doc(db, 'follows', id));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleFollow(
  actor: UserProfile,
  targetId: string,
  currentlyFollowing: boolean,
): Promise<boolean> {
  const id = `${actor.uid}_${targetId}`;
  const followRef = doc(db, 'follows', id);
  try {
    if (currentlyFollowing) {
      await deleteDoc(followRef);
      await updateDoc(doc(db, 'profiles', actor.uid), {
        followingCount: increment(-1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      await updateDoc(doc(db, 'profiles', targetId), {
        followersCount: increment(-1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      return false;
    } else {
      await setDoc(followRef, {
        followerId: actor.uid,
        followingId: targetId,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'profiles', actor.uid), {
        followingCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      await updateDoc(doc(db, 'profiles', targetId), {
        followersCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      await createNotification({
        recipientId: targetId,
        actor,
        type: 'follow',
        entityId: actor.uid,
        entityType: 'profile',
        text: `${actor.displayName} sizga obuna bo'ldi`,
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `follows/${id}`);
  }
}

export async function fetchFollowIds(uid: string, mode: 'followers' | 'following'): Promise<string[]> {
  try {
    const field = mode === 'followers' ? 'followingId' : 'followerId';
    const targetField = mode === 'followers' ? 'followerId' : 'followingId';
    const q = query(collection(db, 'follows'), where(field, '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data()[targetField]));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'follows');
  }
}

export async function toggleBlock(blockerId: string, blockedId: string, isBlocked: boolean): Promise<boolean> {
  const id = `${blockerId}_${blockedId}`;
  try {
    if (isBlocked) {
      await deleteDoc(doc(db, 'blocks', id));
      return false;
    } else {
      await setDoc(doc(db, 'blocks', id), {
        blockerId,
        blockedId,
        createdAt: serverTimestamp(),
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `blocks/${id}`);
  }
}

export async function fetchBlockedIds(blockerId: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'blocks'), where('blockerId', '==', blockerId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().blockedId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'blocks');
  }
}

export async function checkIsBlocked(blockerId: string, blockedId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'blocks', `${blockerId}_${blockedId}`));
    return snap.exists();
  } catch {
    return false;
  }
}

// ---- Posts ----
export async function createPost(params: {
  author: UserProfile;
  content: string;
  imageUrls?: string[];
  communityId?: string;
  communityName?: string;
  projectRefId?: string;
  projectRefTitle?: string;
  tags?: string[];
  visibility?: 'public' | 'community' | 'followers';
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'posts'), {
      authorId: params.author.uid,
      authorName: params.author.displayName,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl || '',
      content: params.content.trim().slice(0, 3000),
      imageUrls: (params.imageUrls || []).slice(0, 4),
      communityId: params.communityId || '',
      communityName: params.communityName || '',
      projectRefId: params.projectRefId || '',
      projectRefTitle: params.projectRefTitle || '',
      tags: (params.tags || []).slice(0, 6),
      visibility: params.communityId ? 'community' : params.visibility || 'public',
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'profiles', params.author.uid), {
      postsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    if (params.communityId) {
      await updateDoc(doc(db, 'communities', params.communityId), {
        postsCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'posts');
  }
}

export async function fetchPosts(options?: {
  communityId?: string;
  authorId?: string;
  sort?: 'newest' | 'popular';
  maxCount?: number;
}): Promise<Post[]> {
  try {
    const constraints = [];
    if (options?.communityId) {
      constraints.push(where('communityId', '==', options.communityId));
    } else if (options?.authorId) {
      constraints.push(where('authorId', '==', options.authorId));
    } else {
      constraints.push(where('visibility', 'in', ['public', 'community']));
    }
    constraints.push(orderBy(options?.sort === 'popular' ? 'likesCount' : 'createdAt', 'desc'));
    constraints.push(limit(options?.maxCount ?? 30));

    const snap = await getDocs(query(collection(db, 'posts'), ...constraints));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
  } catch (error) {
    // Fallback without composite index ordering if index isn't built yet
    try {
      const q = options?.communityId
        ? query(collection(db, 'posts'), where('communityId', '==', options.communityId), limit(40))
        : options?.authorId
          ? query(collection(db, 'posts'), where('authorId', '==', options.authorId), limit(40))
          : query(collection(db, 'posts'), where('visibility', '==', 'public'), limit(40));
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Post);
      return list.sort((a, b) => {
        if (options?.sort === 'popular') return (b.likesCount || 0) - (a.likesCount || 0);
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
    } catch (fallbackErr) {
      handleFirestoreError(fallbackErr, OperationType.LIST, 'posts');
    }
  }
}

export async function updatePost(postId: string, content: string, tags: string[]) {
  try {
    await updateDoc(doc(db, 'posts', postId), {
      content: content.trim().slice(0, 3000),
      tags: tags.slice(0, 6),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function deletePost(postId: string, authorId: string, communityId?: string) {
  try {
    await deleteDoc(doc(db, 'posts', postId));
    await updateDoc(doc(db, 'profiles', authorId), {
      postsCount: increment(-1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    if (communityId) {
      await updateDoc(doc(db, 'communities', communityId), {
        postsCount: increment(-1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function togglePostLike(post: Post, actor: UserProfile, liked: boolean): Promise<boolean> {
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  try {
    if (liked) {
      await deleteDoc(likeRef);
      await updateDoc(doc(db, 'posts', post.id), {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      return false;
    } else {
      await setDoc(likeRef, { userId: actor.uid, createdAt: serverTimestamp() });
      await updateDoc(doc(db, 'posts', post.id), {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        recipientId: post.authorId,
        actor,
        type: 'like',
        entityId: post.id,
        entityType: 'post',
        text: `${actor.displayName} postingizga layk bosdi`,
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${actor.uid}`);
  }
}

export async function incrementPostShare(postId: string) {
  try {
    await updateDoc(doc(db, 'posts', postId), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

export async function checkPostLiked(postId: string, userId: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', userId));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function toggleSavePost(userId: string, postId: string, saved: boolean): Promise<boolean> {
  const ref = doc(db, 'savedPosts', `${userId}_${postId}`);
  try {
    if (saved) {
      await deleteDoc(ref);
      return false;
    } else {
      await setDoc(ref, { userId, postId, createdAt: serverTimestamp() });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `savedPosts/${userId}_${postId}`);
  }
}

export async function fetchSavedPostIds(userId: string): Promise<string[]> {
  try {
    const q = query(collection(db, 'savedPosts'), where('userId', '==', userId), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => String(d.data().postId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'savedPosts');
  }
}

export async function fetchPostsByIds(ids: string[]): Promise<Post[]> {
  const results: Post[] = [];
  for (const id of ids.slice(0, 30)) {
    try {
      const snap = await getDoc(doc(db, 'posts', id));
      if (snap.exists()) results.push({ id: snap.id, ...snap.data() } as Post);
    } catch {
      // skip deleted
    }
  }
  return results;
}

export async function fetchPostComments(postId: string): Promise<CommentItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'posts', postId, 'comments'), orderBy('createdAt', 'asc'), limit(100)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CommentItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `posts/${postId}/comments`);
  }
}

export async function addPostComment(params: {
  post: Post;
  author: UserProfile;
  content: string;
  parentId?: string;
  parentAuthorId?: string;
}): Promise<CommentItem> {
  try {
    const ref = await addDoc(collection(db, 'posts', params.post.id, 'comments'), {
      authorId: params.author.uid,
      authorName: params.author.displayName,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl || '',
      content: params.content.trim().slice(0, 1000),
      parentId: params.parentId || '',
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'posts', params.post.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});

    if (params.parentId && params.parentAuthorId) {
      await createNotification({
        recipientId: params.parentAuthorId,
        actor: params.author,
        type: 'reply',
        entityId: params.post.id,
        entityType: 'post',
        text: `${params.author.displayName} izohingizga javob berdi`,
      });
    } else {
      await createNotification({
        recipientId: params.post.authorId,
        actor: params.author,
        type: 'comment',
        entityId: params.post.id,
        entityType: 'post',
        text: `${params.author.displayName} postingizga izoh qoldirdi`,
      });
    }

    return {
      id: ref.id,
      authorId: params.author.uid,
      authorName: params.author.displayName,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl || '',
      content: params.content.trim().slice(0, 1000),
      parentId: params.parentId || '',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${params.post.id}/comments`);
  }
}

export async function deletePostComment(postId: string, commentId: string) {
  try {
    await deleteDoc(doc(db, 'posts', postId, 'comments', commentId));
    await updateDoc(doc(db, 'posts', postId), {
      commentsCount: increment(-1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}/comments/${commentId}`);
  }
}

// ---- Communities ----
export async function createCommunity(params: {
  owner: UserProfile;
  name: string;
  description: string;
  category: string;
  visibility: 'public' | 'private';
  coverUrl?: string;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'communities'), {
      name: params.name.trim().slice(0, 80),
      slug: slugify(params.name),
      description: params.description.trim().slice(0, 1000),
      category: params.category,
      visibility: params.visibility,
      coverUrl: params.coverUrl || '',
      ownerId: params.owner.uid,
      ownerName: params.owner.displayName,
      membersCount: 1,
      postsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'communities', ref.id, 'members', params.owner.uid), {
      userId: params.owner.uid,
      displayName: params.owner.displayName,
      username: params.owner.username,
      avatarUrl: params.owner.avatarUrl || '',
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'communities');
  }
}

export async function fetchCommunities(maxCount = 40): Promise<Community[]> {
  try {
    const q = query(collection(db, 'communities'), where('visibility', '==', 'public'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Community)
      .sort((a, b) => (b.membersCount || 0) - (a.membersCount || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'communities');
  }
}

export async function fetchCommunity(id: string): Promise<Community | null> {
  try {
    const snap = await getDoc(doc(db, 'communities', id));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as Community) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `communities/${id}`);
  }
}

export async function fetchCommunityMembers(communityId: string): Promise<CommunityMember[]> {
  try {
    const snap = await getDocs(query(collection(db, 'communities', communityId, 'members'), limit(100)));
    return snap.docs.map((d) => d.data() as CommunityMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `communities/${communityId}/members`);
  }
}

export async function joinCommunity(communityId: string, user: UserProfile) {
  try {
    await setDoc(doc(db, 'communities', communityId, 'members', user.uid), {
      userId: user.uid,
      displayName: user.displayName,
      username: user.username,
      avatarUrl: user.avatarUrl || '',
      role: 'member',
      joinedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'communities', communityId), {
      membersCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `communities/${communityId}/members/${user.uid}`);
  }
}

export async function leaveCommunity(communityId: string, userId: string) {
  try {
    await deleteDoc(doc(db, 'communities', communityId, 'members', userId));
    await updateDoc(doc(db, 'communities', communityId), {
      membersCount: increment(-1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `communities/${communityId}/members/${userId}`);
  }
}

export async function updateMemberRole(communityId: string, memberId: string, role: CommunityRole) {
  try {
    await updateDoc(doc(db, 'communities', communityId, 'members', memberId), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `communities/${communityId}/members/${memberId}`);
  }
}

export async function deleteCommunity(communityId: string) {
  try {
    await deleteDoc(doc(db, 'communities', communityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `communities/${communityId}`);
  }
}

// ---- Conversations & Real-time Messages ----
export async function getOrCreateConversation(me: UserProfile, other: UserProfile): Promise<string> {
  const convId = makeDeterministicId(me.uid, other.uid);
  const convRef = doc(db, 'conversations', convId);
  try {
    const snap = await getDoc(convRef);
    if (!snap.exists()) {
      await setDoc(convRef, {
        participantIds: [me.uid, other.uid].sort(),
        participantNames: {
          [me.uid]: me.displayName,
          [other.uid]: other.displayName,
        },
        participantAvatars: {
          [me.uid]: me.avatarUrl || '',
          [other.uid]: other.avatarUrl || '',
        },
        lastMessage: '',
        lastSenderId: me.uid,
        unreadBy: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendDirectMessage(params: {
  conversationId: string;
  sender: UserProfile;
  recipientId: string;
  content: string;
  imageUrl?: string;
}) {
  try {
    const textPreview = params.content.trim() || (params.imageUrl ? 'Rasm' : '');
    await addDoc(collection(db, 'conversations', params.conversationId, 'messages'), {
      senderId: params.sender.uid,
      content: params.content.trim().slice(0, 2000),
      imageUrl: params.imageUrl || '',
      readBy: [params.sender.uid],
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'conversations', params.conversationId), {
      lastMessage: textPreview.slice(0, 480),
      lastSenderId: params.sender.uid,
      lastMessageAt: serverTimestamp(),
      unreadBy: [params.recipientId],
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      recipientId: params.recipientId,
      actor: params.sender,
      type: 'message',
      entityId: params.conversationId,
      entityType: 'conversation',
      text: `${params.sender.displayName}: ${textPreview.slice(0, 90)}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${params.conversationId}/messages`);
  }
}

export async function markConversationRead(conversationId: string, userId: string, unreadBy: string[]) {
  if (!unreadBy.includes(userId)) return;
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      unreadBy: unreadBy.filter((id) => id !== userId),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // non-fatal
  }
}

// ---- Projects Showcase ----
export async function createProject(params: {
  author: UserProfile;
  title: string;
  description: string;
  category: string;
  technologies: string[];
  screenshotUrls: string[];
  demoUrl?: string;
  repoUrl?: string;
}): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'projects'), {
      authorId: params.author.uid,
      authorName: params.author.displayName,
      authorUsername: params.author.username,
      authorAvatar: params.author.avatarUrl || '',
      title: params.title.trim().slice(0, 120),
      description: params.description.trim().slice(0, 4000),
      category: params.category,
      technologies: params.technologies.slice(0, 10),
      screenshotUrls: params.screenshotUrls.slice(0, 4),
      demoUrl: sanitizeExternalUrl(params.demoUrl || ''),
      repoUrl: sanitizeExternalUrl(params.repoUrl || ''),
      likesCount: 0,
      commentsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'profiles', params.author.uid), {
      projectsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'projects');
  }
}

export async function fetchProjects(sort: 'newest' | 'popular' = 'newest', maxCount = 40): Promise<ProjectItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'projects'), limit(maxCount)));
    const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as ProjectItem);
    return list.sort((a, b) => {
      if (sort === 'popular') return (b.likesCount || 0) - (a.likesCount || 0);
      return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'projects');
  }
}

export async function fetchProject(id: string): Promise<ProjectItem | null> {
  try {
    const snap = await getDoc(doc(db, 'projects', id));
    return snap.exists() ? ({ id: snap.id, ...snap.data() } as ProjectItem) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `projects/${id}`);
  }
}

export async function updateProject(id: string, patch: Partial<ProjectItem>) {
  try {
    await updateDoc(doc(db, 'projects', id), {
      title: patch.title?.trim().slice(0, 120),
      description: patch.description?.trim().slice(0, 4000),
      category: patch.category,
      technologies: patch.technologies?.slice(0, 10) || [],
      demoUrl: sanitizeExternalUrl(patch.demoUrl || ''),
      repoUrl: sanitizeExternalUrl(patch.repoUrl || ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `projects/${id}`);
  }
}

export async function deleteProject(id: string, authorId: string) {
  try {
    await deleteDoc(doc(db, 'projects', id));
    await updateDoc(doc(db, 'profiles', authorId), {
      projectsCount: increment(-1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projects/${id}`);
  }
}

export async function toggleProjectLike(project: ProjectItem, actor: UserProfile, liked: boolean): Promise<boolean> {
  const ref = doc(db, 'projects', project.id, 'likes', actor.uid);
  try {
    if (liked) {
      await deleteDoc(ref);
      await updateDoc(doc(db, 'projects', project.id), {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
      return false;
    } else {
      await setDoc(ref, { userId: actor.uid, createdAt: serverTimestamp() });
      await updateDoc(doc(db, 'projects', project.id), {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await createNotification({
        recipientId: project.authorId,
        actor,
        type: 'like',
        entityId: project.id,
        entityType: 'project',
        text: `${actor.displayName} "${project.title}" loyihangizga layk bosdi`,
      });
      return true;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `projects/${project.id}/likes/${actor.uid}`);
  }
}

export async function fetchProjectComments(projectId: string): Promise<CommentItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'projects', projectId, 'comments'), orderBy('createdAt', 'asc'), limit(100)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as CommentItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `projects/${projectId}/comments`);
  }
}

export async function addProjectComment(project: ProjectItem, author: UserProfile, content: string): Promise<CommentItem> {
  try {
    const ref = await addDoc(collection(db, 'projects', project.id, 'comments'), {
      authorId: author.uid,
      authorName: author.displayName,
      authorUsername: author.username,
      authorAvatar: author.avatarUrl || '',
      content: content.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'projects', project.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    await createNotification({
      recipientId: project.authorId,
      actor: author,
      type: 'comment',
      entityId: project.id,
      entityType: 'project',
      text: `${author.displayName} "${project.title}" loyihangizga izoh qoldirdi`,
    });
    return {
      id: ref.id,
      authorId: author.uid,
      authorName: author.displayName,
      authorUsername: author.username,
      authorAvatar: author.avatarUrl || '',
      content: content.trim().slice(0, 1000),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `projects/${project.id}/comments`);
  }
}

// ---- Reports & Support ----
export async function submitReport(params: {
  reporter: UserProfile;
  targetType: ReportItem['targetType'];
  targetId: string;
  reason: string;
  details?: string;
}) {
  try {
    await addDoc(collection(db, 'reports'), {
      reporterId: params.reporter.uid,
      reporterName: params.reporter.displayName,
      targetType: params.targetType,
      targetId: params.targetId,
      reason: params.reason.trim().slice(0, 120),
      details: (params.details || '').trim().slice(0, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reports');
  }
}

export async function fetchAllReports(): Promise<ReportItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reports'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as ReportItem)
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reports');
  }
}

export async function updateReportStatus(reportId: string, status: ReportItem['status']) {
  try {
    await updateDoc(doc(db, 'reports', reportId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${reportId}`);
  }
}

export async function adminToggleSuspend(targetUid: string, suspended: boolean) {
  try {
    await updateDoc(doc(db, 'profiles', targetUid), {
      isSuspended: suspended,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `profiles/${targetUid}`);
  }
}

export async function adminFetchAllProfiles(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'profiles'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'profiles');
  }
}

// ---- Explicit One-Time Starter Seed (Guarded by meta/seeded) ----
export async function seedStarterContent(actor: UserProfile): Promise<boolean> {
  const sentinelRef = doc(db, 'meta', 'seeded');
  const existing = await getDoc(sentinelRef);
  if (existing.exists()) return false;

  const comm1 = await createCommunity({
    owner: actor,
    name: 'Tashkent Builders',
    description:
      "Dasturchilar, mahsulot menejerlari va startap asoschilari uchun tajriba almashish hamjamiyati.",
    category: 'Dasturlash',
    visibility: 'public',
    coverUrl: GENERATED_ASSETS.engineeringCover,
  });

  await createCommunity({
    owner: actor,
    name: 'Design Systems Hub',
    description:
      "UI/UX dizaynerlar, tipografiya ixlosmandlari va dizayn tizimlari mualliflari makoni.",
    category: 'Dizayn',
    visibility: 'public',
    coverUrl: GENERATED_ASSETS.designCover,
  });

  const proj1 = await createProject({
    author: actor,
    title: 'PayLedger Analytics',
    description:
      "Kichik va o‘rta biznes uchun real vaqtda moliyaviy oqimlar va hisobotlarni boshqarish paneli.",
    category: 'Fintex',
    technologies: ['TypeScript', 'React', 'Tailwind CSS', 'Firestore'],
    screenshotUrls: [GENERATED_ASSETS.projectFintech],
    demoUrl: 'https://example.com',
  });

  await createProject({
    author: actor,
    title: 'Connecto Mobile Concept',
    description:
      "Tezkor jamiyat muloqoti va loyiha yangiliklarini kuzatish uchun mobil-birinchi interfeys arxitekturasi.",
    category: 'Mobil ilova',
    technologies: ['React', 'PWA', 'Tailwind CSS'],
    screenshotUrls: [GENERATED_ASSETS.projectMobile],
  });

  await createPost({
    author: actor,
    content:
      "CONNECTO platformasiga xush kelibsiz! Bu yerda jamiyatlarga qo‘shilishingiz, loyihalaringizni joylashingiz va boshqa ijodkorlar bilan real vaqtda muloqot qilishingiz mumkin.",
    imageUrls: [GENERATED_ASSETS.heroWorkspace],
    communityId: comm1,
    communityName: 'Tashkent Builders',
    projectRefId: proj1,
    projectRefTitle: 'PayLedger Analytics',
    tags: ['connecto', 'startup', 'community'],
    visibility: 'public',
  });

  await setDoc(sentinelRef, {
    seededBy: actor.uid,
    createdAt: serverTimestamp(),
  });
  return true;
}
