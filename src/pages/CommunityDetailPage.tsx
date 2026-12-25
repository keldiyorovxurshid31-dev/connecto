import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Trash2, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  createNotification,
  deleteCommunity,
  fetchCommunity,
  fetchCommunityMembers,
  fetchPosts,
  fetchPublicProfiles,
  joinCommunity,
  leaveCommunity,
  updateMemberRole,
} from '../services/firestoreService';
import type {
  Community,
  CommunityMember,
  CommunityRole,
  Post,
  RouteName,
  UserProfile,
} from '../types/models';
import { Avatar, EmptyState, Modal, SafeImage, SkeletonCard } from '../components/SharedUI';
import { PostComposer } from '../components/PostComposer';
import { PostCard } from '../components/PostCard';

export function CommunityDetailPage({
  communityId,
  navigate,
}: {
  communityId?: string;
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user, profile, isAdmin } = useAuth();
  const { t } = useLanguage();

  const [community, setCommunity] = useState<Community | null>(null);
  const [members, setMembers] = useState<CommunityMember[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [tab, setTab] = useState<'posts' | 'members'>('posts');
  const [loading, setLoading] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [invitableUsers, setInvitableUsers] = useState<UserProfile[]>([]);
  const [invitedMsg, setInvitedMsg] = useState('');

  const loadAll = useCallback(async () => {
    if (!communityId) return;
    setLoading(true);
    try {
      const [c, m, p] = await Promise.all([
        fetchCommunity(communityId),
        fetchCommunityMembers(communityId),
        fetchPosts({ communityId, sort: 'newest', maxCount: 30 }),
      ]);
      setCommunity(c);
      setMembers(m);
      setPosts(p);
    } finally {
      setLoading(false);
    }
  }, [communityId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const myMembership = members.find((m) => m.userId === user?.uid);
  const isStaff =
    isAdmin ||
    myMembership?.role === 'owner' ||
    myMembership?.role === 'admin' ||
    myMembership?.role === 'moderator';
  const canManageRoles =
    isAdmin || myMembership?.role === 'owner' || myMembership?.role === 'admin';
  const isOwner = isAdmin || community?.ownerId === user?.uid;

  const handleJoinLeave = async () => {
    if (!profile || !community) {
      navigate('login');
      return;
    }
    if (myMembership) {
      if (myMembership.role === 'owner') return;
      await leaveCommunity(community.id, profile.uid);
    } else {
      await joinCommunity(community.id, profile);
    }
    await loadAll();
  };

  const handleRoleChange = async (memberId: string, role: CommunityRole) => {
    if (!community) return;
    await updateMemberRole(community.id, memberId, role);
    await loadAll();
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!community) return;
    await leaveCommunity(community.id, memberId);
    await loadAll();
  };

  const handleOpenInvite = async () => {
    setInviteOpen(true);
    const list = await fetchPublicProfiles(30);
    const existingIds = new Set(members.map((m) => m.userId));
    setInvitableUsers(list.filter((u) => !existingIds.has(u.uid)));
  };

  const handleInvite = async (target: UserProfile) => {
    if (!profile || !community) return;
    await createNotification({
      recipientId: target.uid,
      actor: profile,
      type: 'invite',
      entityId: community.id,
      entityType: 'community',
      text: `${profile.displayName} → ${community.name}`,
    });
    setInvitedMsg(t.communities.inviteSent);
    window.setTimeout(() => setInvitedMsg(''), 2500);
  };

  const handleDeleteCommunity = async () => {
    if (!community) return;
    await deleteCommunity(community.id);
    navigate('communities');
  };

  const roleLabel = (role: CommunityRole) => {
    if (role === 'owner') return t.communities.roleOwner;
    if (role === 'admin') return t.communities.roleAdmin;
    if (role === 'moderator') return t.communities.roleModerator;
    return t.communities.roleMember;
  };

  if (loading) return <SkeletonCard />;
  if (!community) return <EmptyState title={t.communities.emptyTitle} />;

  return (
    <div className="space-y-6 animate-fade-in">
      <button
        onClick={() => navigate('communities')}
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.common.back}
      </button>

      {/* Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden">
        <div className="h-44 sm:h-56 bg-slate-200 dark:bg-slate-900 overflow-hidden">
          <SafeImage
            src={community.coverUrl}
            alt={community.name}
            className="w-full h-full object-cover"
            fallbackTitle={community.name}
          />
        </div>
        <div className="p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {community.category} · {community.visibility === 'public' ? t.common.public : t.common.private} ·{' '}
              <span className="tabular-nums">{community.membersCount} {t.common.members}</span>
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {community.name}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {community.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {profile && (
              <button
                onClick={handleOpenInvite}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                {t.communities.invite}
              </button>
            )}
            {myMembership?.role !== 'owner' && (
              <button
                onClick={handleJoinLeave}
                className={`px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer ${
                  myMembership
                    ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                {myMembership ? t.communities.leave : t.communities.join}
              </button>
            )}
            {isOwner && (
              <button
                onClick={handleDeleteCommunity}
                className="p-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                title={t.communities.deleteCommunity}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setTab('posts')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px cursor-pointer ${
            tab === 'posts'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-600 dark:text-slate-400'
          }`}
        >
          {t.communities.postsTab} ({posts.length})
        </button>
        <button
          onClick={() => setTab('members')}
          className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px cursor-pointer ${
            tab === 'members'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-600 dark:text-slate-400'
          }`}
        >
          {t.communities.membersTab} ({members.length})
        </button>
      </div>

      {tab === 'posts' ? (
        <div className="max-w-3xl space-y-4">
          {profile && (
            <PostComposer
              fixedCommunity={{ id: community.id, name: community.name }}
              onCreated={loadAll}
            />
          )}
          {posts.length === 0 ? (
            <EmptyState title={t.feed.emptyTitle} />
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                canModerate={isStaff}
                navigate={navigate}
                onChanged={loadAll}
              />
            ))
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {members.map((m) => (
            <div
              key={m.userId}
              className="flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926]"
            >
              <button
                onClick={() => navigate('profile', m.userId)}
                className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
              >
                <Avatar src={m.avatarUrl} name={m.displayName} size="md" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {m.displayName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    @{m.username} · {roleLabel(m.role)}
                  </p>
                </div>
              </button>

              {canManageRoles && m.role !== 'owner' && m.userId !== user?.uid && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    value={m.role}
                    onChange={(e) => handleRoleChange(m.userId, e.target.value as CommunityRole)}
                    className="rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                  >
                    <option value="member">{t.communities.roleMember}</option>
                    <option value="moderator">{t.communities.roleModerator}</option>
                    <option value="admin">{t.communities.roleAdmin}</option>
                  </select>
                  <button
                    onClick={() => handleRemoveMember(m.userId)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    title={t.communities.removeMember}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Invite Modal */}
      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title={t.communities.inviteTitle}>
        {invitedMsg && (
          <p className="mb-3 text-xs text-emerald-600 dark:text-emerald-400">{invitedMsg}</p>
        )}
        {invitableUsers.length === 0 ? (
          <p className="text-sm text-slate-500">{t.common.emptyDefault}</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {invitableUsers.map((u) => (
              <div key={u.uid} className="flex items-center justify-between gap-3 py-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{u.displayName}</p>
                    <p className="text-xs text-slate-500 truncate">@{u.username}</p>
                  </div>
                </div>
                <button
                  onClick={() => handleInvite(u)}
                  className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.communities.invite}
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
