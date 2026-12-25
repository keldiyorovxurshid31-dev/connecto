import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Ban,
  ExternalLink,
  Flag,
  ImagePlus,
  MapPin,
  MessageSquare,
  Pencil,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { compressImageFile } from '../lib/imageUtils';
import { splitCsvTags } from '../lib/formatters';
import { sanitizeExternalUrl } from '../lib/validation';
import {
  checkIsBlocked,
  checkIsFollowing,
  fetchFollowIds,
  fetchPosts,
  fetchProfile,
  fetchProjects,
  fetchSavedPostIds,
  getOrCreateConversation,
  submitReport,
  toggleBlock,
  toggleFollow,
  updateUserProfile,
} from '../services/firestoreService';
import type { Post, ProjectItem, RouteName, UserProfile } from '../types/models';
import { Avatar, EmptyState, Modal, ReportModal, SafeImage, SkeletonCard } from '../components/SharedUI';
import { PostCard } from '../components/PostCard';

export function ProfilePage({
  targetUid,
  navigate,
}: {
  targetUid?: string;
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user, profile: myProfile, refreshProfile } = useAuth();
  const { t } = useLanguage();
  const uid = targetUid || user?.uid;

  const [viewed, setViewed] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<'posts' | 'projects' | 'followers' | 'following'>('posts');
  const [followUsers, setFollowUsers] = useState<UserProfile[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    displayName: '',
    username: '',
    bio: '',
    location: '',
    website: '',
    interests: '',
    skills: '',
    avatarUrl: '',
    coverUrl: '',
  });
  const [saving, setSaving] = useState(false);
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);

  const isOwn = !!user?.uid && user.uid === uid;

  const loadData = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    try {
      const [p, userPosts, allProjects] = await Promise.all([
        fetchProfile(uid),
        fetchPosts({ authorId: uid, sort: 'newest', maxCount: 25 }),
        fetchProjects('newest', 40),
      ]);
      setViewed(p);
      setPosts(userPosts);
      setProjects(allProjects.filter((pr) => pr.authorId === uid));

      if (user?.uid) {
        const sIds = await fetchSavedPostIds(user.uid);
        setSavedIds(new Set(sIds));
        if (user.uid !== uid) {
          const [f, b] = await Promise.all([
            checkIsFollowing(user.uid, uid),
            checkIsBlocked(user.uid, uid),
          ]);
          setIsFollowing(f);
          setIsBlocked(b);
        }
      }
      if (p) {
        setEditForm({
          displayName: p.displayName || '',
          username: p.username || '',
          bio: p.bio || '',
          location: p.location || '',
          website: p.website || '',
          interests: (p.interests || []).join(', '),
          skills: (p.skills || []).join(', '),
          avatarUrl: p.avatarUrl || '',
          coverUrl: p.coverUrl || '',
        });
      }
    } finally {
      setLoading(false);
    }
  }, [uid, user?.uid]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!uid || (tab !== 'followers' && tab !== 'following')) return;
    let active = true;
    void fetchFollowIds(uid, tab).then(async (ids) => {
      const fetched = await Promise.all(ids.slice(0, 30).map((id) => fetchProfile(id)));
      if (active) setFollowUsers(fetched.filter(Boolean) as UserProfile[]);
    });
    return () => {
      active = false;
    };
  }, [tab, uid]);

  const handleFollow = async () => {
    if (!myProfile || !viewed) {
      navigate('login');
      return;
    }
    const next = await toggleFollow(myProfile, viewed.uid, isFollowing);
    setIsFollowing(next);
    setViewed((prev) =>
      prev
        ? { ...prev, followersCount: Math.max(0, (prev.followersCount || 0) + (next ? 1 : -1)) }
        : prev,
    );
  };

  const handleBlock = async () => {
    if (!user?.uid || !viewed) return;
    const next = await toggleBlock(user.uid, viewed.uid, isBlocked);
    setIsBlocked(next);
  };

  const handleMessage = async () => {
    if (!myProfile || !viewed) {
      navigate('login');
      return;
    }
    const convId = await getOrCreateConversation(myProfile, viewed);
    navigate('messages', convId);
  };

  const handleImagePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'avatarUrl' | 'coverUrl',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, field === 'avatarUrl' ? 400 : 1000, 160000);
      setEditForm((prev) => ({ ...prev, [field]: dataUrl }));
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid) return;
    setSaving(true);
    try {
      await updateUserProfile(uid, {
        displayName: editForm.displayName.trim(),
        username: editForm.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, ''),
        bio: editForm.bio.trim(),
        location: editForm.location.trim(),
        website: sanitizeExternalUrl(editForm.website),
        interests: splitCsvTags(editForm.interests, 10),
        skills: splitCsvTags(editForm.skills, 10),
        avatarUrl: editForm.avatarUrl,
        coverUrl: editForm.coverUrl,
      });
      await refreshProfile();
      await loadData();
      setEditOpen(false);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <SkeletonCard />;
  if (!viewed) {
    return <EmptyState title={t.common.emptyDefault} />;
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Profile Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden">
        {/* Cover */}
        <div className="h-44 sm:h-52 bg-gradient-to-r from-slate-800 via-slate-700 to-blue-900 relative overflow-hidden">
          {viewed.coverUrl && (
            <SafeImage src={viewed.coverUrl} alt="Cover" className="w-full h-full object-cover" />
          )}
        </div>

        {/* Info */}
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-10 sm:-mt-12 relative z-10">
            <Avatar
              src={viewed.avatarUrl}
              name={viewed.displayName}
              size="xl"
              className="ring-4 ring-white dark:ring-[#131926]"
            />

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {isOwn ? (
                <button
                  onClick={() => setEditOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {t.profile.editProfile}
                </button>
              ) : (
                <>
                  <button
                    onClick={handleFollow}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                      isFollowing
                        ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    {isFollowing ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                    {isFollowing ? t.profile.followingBtn : t.profile.follow}
                  </button>
                  <button
                    onClick={handleMessage}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {t.profile.messageBtn}
                  </button>
                  <button
                    onClick={handleBlock}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                    title={isBlocked ? t.profile.unblock : t.profile.block}
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setReportOpen(true)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-amber-600 cursor-pointer"
                    title={t.common.report}
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {viewed.displayName}
              </h1>
              {viewed.isSuspended && (
                <span className="text-xs font-medium text-red-600 dark:text-red-400">
                  {t.profile.suspendedBadge}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              @{viewed.username}
              {viewed.showOnlineStatus && (
                <>
                  <span className="mx-1.5">·</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{t.profile.online}</span>
                </>
              )}
            </p>

            {isBlocked && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">
                {t.profile.blockedNotice}
              </p>
            )}

            {viewed.bio && (
              <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 max-w-2xl leading-relaxed">
                {viewed.bio}
              </p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
              {viewed.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {viewed.location}
                </span>
              )}
              {viewed.website && sanitizeExternalUrl(viewed.website) && (
                <a
                  href={sanitizeExternalUrl(viewed.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {viewed.website.replace(/^https?:\/\//, '')}
                </a>
              )}
            </div>

            {(viewed.skills?.length || 0) > 0 && (
              <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                <strong className="font-medium text-slate-900 dark:text-slate-200">{t.profile.skills}:</strong>{' '}
                {viewed.skills!.join(' · ')}
              </p>
            )}
            {(viewed.interests?.length || 0) > 0 && (
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                <strong className="font-medium text-slate-900 dark:text-slate-200">{t.profile.interests}:</strong>{' '}
                {viewed.interests!.join(' · ')}
              </p>
            )}

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-6 text-sm tabular-nums">
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">{viewed.followersCount || 0}</strong>{' '}
                <span className="text-slate-500 dark:text-slate-400">{t.common.followers}</span>
              </span>
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">{viewed.followingCount || 0}</strong>{' '}
                <span className="text-slate-500 dark:text-slate-400">{t.common.following}</span>
              </span>
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">{posts.length}</strong>{' '}
                <span className="text-slate-500 dark:text-slate-400">{t.common.posts}</span>
              </span>
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">{projects.length}</strong>{' '}
                <span className="text-slate-500 dark:text-slate-400">{t.common.projectsLabel}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      {viewed.isPrivate && !isOwn ? (
        <EmptyState title={t.profile.privateProfile} />
      ) : (
        <>
          <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
            {(['posts', 'projects', 'followers', 'following'] as const).map((key) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === key
                    ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.profile[`${key}Tab`]}
              </button>
            ))}
          </div>

          {tab === 'posts' && (
            <div className="space-y-4">
              {posts.length === 0 ? (
                <EmptyState title={t.profile.noPosts} />
              ) : (
                posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    initiallySaved={savedIds.has(post.id)}
                    navigate={navigate}
                    onChanged={loadData}
                  />
                ))
              )}
            </div>
          )}

          {tab === 'projects' && (
            projects.length === 0 ? (
              <EmptyState title={t.profile.noProjects} />
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {projects.map((pr) => (
                  <button
                    key={pr.id}
                    onClick={() => navigate('project-detail', pr.id)}
                    className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden hover:border-blue-400 transition-colors cursor-pointer"
                  >
                    <SafeImage
                      src={pr.screenshotUrls?.[0]}
                      alt={pr.title}
                      className="w-full aspect-[16/10] object-cover"
                      fallbackTitle={pr.title}
                    />
                    <div className="p-4">
                      <p className="text-xs text-slate-500">{pr.category}</p>
                      <h3 className="font-display font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                        {pr.title}
                      </h3>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}

          {(tab === 'followers' || tab === 'following') && (
            followUsers.length === 0 ? (
              <EmptyState title={t.common.emptyDefault} />
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {followUsers.map((u) => (
                  <button
                    key={u.uid}
                    onClick={() => navigate('profile', u.uid)}
                    className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] text-left hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                  >
                    <Avatar src={u.avatarUrl} name={u.displayName} size="md" />
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-slate-900 dark:text-white truncate">{u.displayName}</p>
                      <p className="text-xs text-slate-500 truncate">@{u.username}</p>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}
        </>
      )}

      {/* Edit Profile Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={t.profile.editProfile}>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input ref={avatarRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, 'avatarUrl')} />
            <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleImagePick(e, 'coverUrl')} />
            <button
              type="button"
              onClick={() => avatarRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {t.profile.avatar}
            </button>
            <button
              type="button"
              onClick={() => coverRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              {t.profile.cover}
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.auth.fullName}</label>
              <input
                required
                value={editForm.displayName}
                onChange={(e) => setEditForm((f) => ({ ...f, displayName: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.auth.username}</label>
              <input
                required
                value={editForm.username}
                onChange={(e) => setEditForm((f) => ({ ...f, username: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.profile.bio}</label>
            <textarea
              rows={3}
              maxLength={500}
              value={editForm.bio}
              onChange={(e) => setEditForm((f) => ({ ...f, bio: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.profile.location}</label>
              <input
                value={editForm.location}
                onChange={(e) => setEditForm((f) => ({ ...f, location: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.profile.website}</label>
              <input
                value={editForm.website}
                placeholder="https://"
                onChange={(e) => setEditForm((f) => ({ ...f, website: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.auth.skillsHint}</label>
            <input
              value={editForm.skills}
              onChange={(e) => setEditForm((f) => ({ ...f, skills: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.auth.interestsHint}</label>
            <input
              value={editForm.interests}
              onChange={(e) => setEditForm((f) => ({ ...f, interests: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditOpen(false)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
              {t.common.cancel}
            </button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
              {saving ? t.common.saving : t.common.save}
            </button>
          </div>
        </form>
      </Modal>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="user"
        targetId={viewed.uid}
        onSubmit={async (reason, details) => {
          if (!myProfile) return;
          await submitReport({ reporter: myProfile, targetType: 'user', targetId: viewed.uid, reason, details });
        }}
      />
    </div>
  );
}
