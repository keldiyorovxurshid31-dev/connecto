import { useCallback, useEffect, useState } from 'react';
import { Bell, FolderKanban, Sparkles, Users } from 'lucide-react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  fetchCommunities,
  fetchPosts,
  fetchProjects,
  fetchPublicProfiles,
  fetchSavedPostIds,
  seedStarterContent,
} from '../services/firestoreService';
import type {
  Community,
  NotificationItem,
  Post,
  ProjectItem,
  RouteName,
  UserProfile,
} from '../types/models';
import { Avatar, EmptyState, SafeImage, SkeletonCard } from '../components/SharedUI';
import { PostComposer } from '../components/PostComposer';
import { PostCard } from '../components/PostCard';
import { formatRelativeTime } from '../lib/formatters';

export function DashboardPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user, profile } = useAuth();
  const { language, t } = useLanguage();

  const [posts, setPosts] = useState<Post[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [suggestedUsers, setSuggestedUsers] = useState<UserProfile[]>([]);
  const [recentNotifs, setRecentNotifs] = useState<NotificationItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [pList, cList, projList, uList] = await Promise.all([
        fetchPosts({ sort: 'newest', maxCount: 15 }),
        fetchCommunities(6),
        fetchProjects('popular', 6),
        fetchPublicProfiles(10),
      ]);
      setPosts(pList);
      setCommunities(cList);
      setProjects(projList);
      setSuggestedUsers(uList.filter((u) => u.uid !== user?.uid).slice(0, 5));

      if (user?.uid) {
        const sIds = await fetchSavedPostIds(user.uid);
        setSavedIds(new Set(sIds));
        try {
          const nSnap = await getDocs(
            query(
              collection(db, 'notifications'),
              where('recipientId', '==', user.uid),
              orderBy('createdAt', 'desc'),
              limit(4),
            ),
          );
          setRecentNotifs(
            nSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as NotificationItem),
          );
        } catch {
          setRecentNotifs([]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSeed = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      await seedStarterContent(profile);
      await loadAll();
    } finally {
      setSeeding(false);
    }
  };

  const trendingPosts = [...posts]
    .sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0))
    .slice(0, 3);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.dashboard.welcome}
            {profile ? `, ${profile.displayName.split(' ')[0]}` : ''}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t.tagline}
          </p>
        </div>

        {profile && communities.length === 0 && !loading && (
          <button
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {seeding ? t.common.loading : t.common.seedDemo}
          </button>
        )}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Feed Column */}
        <div className="lg:col-span-8 space-y-5">
          <PostComposer
            communities={communities}
            projects={projects}
            onCreated={loadAll}
          />

          {loading ? (
            <div className="space-y-4">
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : posts.length === 0 ? (
            <EmptyState
              title={t.feed.emptyTitle}
              description={t.feed.emptyDesc}
              action={
                profile ? (
                  <button
                    onClick={handleSeed}
                    disabled={seeding}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {seeding ? t.common.loading : t.common.seedDemo}
                  </button>
                ) : undefined
              }
            />
          ) : (
            <div className="space-y-4">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  initiallySaved={savedIds.has(post.id)}
                  navigate={navigate}
                  onChanged={loadAll}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Discovery Rail */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Notification Summary */}
          {user && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-slate-400" />
                  {t.dashboard.notificationSummary}
                </h2>
                <button
                  onClick={() => navigate('notifications')}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  {t.common.viewAll}
                </button>
              </div>
              {recentNotifs.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.dashboard.noNotifications}
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentNotifs.map((n) => (
                    <li key={n.id} className="py-2.5 text-xs">
                      <p className="text-slate-800 dark:text-slate-200 line-clamp-2">{n.text}</p>
                      <p className="mt-0.5 text-slate-400 tabular-nums">
                        {formatRelativeTime(n.createdAt, language)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Recommended Communities */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-400" />
                {t.dashboard.recommendedCommunities}
              </h2>
              <button
                onClick={() => navigate('communities')}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.common.viewAll}
              </button>
            </div>
            {communities.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.common.emptyDefault}</p>
            ) : (
              <div className="space-y-3">
                {communities.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => navigate('community-detail', c.id)}
                    className="w-full flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1.5 -mx-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <SafeImage
                      src={c.coverUrl}
                      alt={c.name}
                      className="w-11 h-11 rounded-lg object-cover shrink-0 bg-slate-100 dark:bg-slate-800"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {c.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {c.category} · {c.membersCount} {t.common.members}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Popular Projects */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-slate-400" />
                {t.dashboard.popularProjects}
              </h2>
              <button
                onClick={() => navigate('projects')}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t.common.viewAll}
              </button>
            </div>
            {projects.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.common.emptyDefault}</p>
            ) : (
              <div className="space-y-3">
                {projects.slice(0, 3).map((proj) => (
                  <button
                    key={proj.id}
                    onClick={() => navigate('project-detail', proj.id)}
                    className="w-full text-left p-2 -mx-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {proj.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                      {proj.category} · {proj.likesCount} {t.feed.like.toLowerCase()}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Suggested Users */}
          {suggestedUsers.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                {t.dashboard.suggestedUsers}
              </h2>
              <div className="space-y-2.5">
                {suggestedUsers.map((u) => (
                  <button
                    key={u.uid}
                    onClick={() => navigate('profile', u.uid)}
                    className="w-full flex items-center gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 p-1.5 -mx-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {u.displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        @{u.username}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Trending Posts */}
          {trendingPosts.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white mb-3">
                {t.dashboard.trendingPosts}
              </h2>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {trendingPosts.map((tp) => (
                  <li key={tp.id} className="py-2.5">
                    <button
                      onClick={() => navigate('feed')}
                      className="text-left w-full cursor-pointer group"
                    >
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200 line-clamp-2 group-hover:text-blue-600">
                        {tp.content}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-400 tabular-nums">
                        {tp.authorName} · {tp.likesCount} · {tp.commentsCount}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
