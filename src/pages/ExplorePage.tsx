import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  fetchCommunities,
  fetchPosts,
  fetchProjects,
  fetchPublicProfiles,
} from '../services/firestoreService';
import type { Community, Post, ProjectItem, RouteName, UserProfile } from '../types/models';
import { Avatar, EmptyState, SafeImage, SkeletonCard } from '../components/SharedUI';
import { PostCard } from '../components/PostCard';

export function ExplorePage({
  initialQuery,
  navigate,
}: {
  initialQuery?: string;
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user, privateData, updatePreferences } = useAuth();
  const { t } = useLanguage();

  const [queryText, setQueryText] = useState(initialQuery || '');
  const [tab, setTab] = useState<'all' | 'users' | 'communities' | 'posts' | 'projects'>('all');
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);

  useEffect(() => {
    setQueryText(initialQuery || '');
  }, [initialQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      fetchPublicProfiles(50),
      fetchCommunities(40),
      fetchPosts({ sort: 'newest', maxCount: 40 }),
      fetchProjects('newest', 40),
    ]).then(([u, c, p, pr]) => {
      if (!active) return;
      setUsers(u);
      setCommunities(c);
      setPosts(p);
      setProjects(pr);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const recentSearches = privateData?.recentSearches || [];

  const handleSaveRecent = async (term: string) => {
    const clean = term.trim();
    if (!clean || !user) return;
    const next = [clean, ...recentSearches.filter((r) => r !== clean)].slice(0, 8);
    await updatePreferences({ recentSearches: next }).catch(() => {});
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSaveRecent(queryText);
  };

  const q = queryText.trim().toLowerCase();

  const matchedUsers = useMemo(
    () =>
      !q
        ? users.slice(0, 6)
        : users.filter(
            (u) =>
              u.displayName.toLowerCase().includes(q) ||
              u.username.toLowerCase().includes(q) ||
              (u.bio || '').toLowerCase().includes(q) ||
              (u.skills || []).some((s) => s.toLowerCase().includes(q)),
          ),
    [q, users],
  );

  const matchedCommunities = useMemo(
    () =>
      !q
        ? communities.slice(0, 6)
        : communities.filter(
            (c) =>
              c.name.toLowerCase().includes(q) ||
              c.description.toLowerCase().includes(q) ||
              c.category.toLowerCase().includes(q),
          ),
    [q, communities],
  );

  const matchedPosts = useMemo(
    () =>
      !q
        ? posts.slice(0, 6)
        : posts.filter(
            (p) =>
              p.content.toLowerCase().includes(q) ||
              p.authorName.toLowerCase().includes(q) ||
              (p.tags || []).some((tg) => tg.toLowerCase().includes(q)),
          ),
    [q, posts],
  );

  const matchedProjects = useMemo(
    () =>
      !q
        ? projects.slice(0, 6)
        : projects.filter(
            (p) =>
              p.title.toLowerCase().includes(q) ||
              p.description.toLowerCase().includes(q) ||
              p.category.toLowerCase().includes(q) ||
              (p.technologies || []).some((tc) => tc.toLowerCase().includes(q)),
          ),
    [q, projects],
  );

  const trendingTopics = useMemo(() => {
    const counts: Record<string, number> = {};
    posts.forEach((p) => {
      (p.tags || []).forEach((tg) => {
        counts[tg] = (counts[tg] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [posts]);

  const noResults =
    !loading &&
    matchedUsers.length === 0 &&
    matchedCommunities.length === 0 &&
    matchedPosts.length === 0 &&
    matchedProjects.length === 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
        {t.explore.title}
      </h1>

      <form onSubmit={handleSearchSubmit} className="relative max-w-2xl">
        <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder={t.explore.placeholder}
          className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
        />
      </form>

      {/* Recent & Trending */}
      <div className="flex flex-wrap items-center gap-4 text-xs">
        {recentSearches.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-slate-500">
              <Clock className="w-3.5 h-3.5" />
              {t.explore.recentSearches}:
            </span>
            {recentSearches.map((r) => (
              <button
                key={r}
                onClick={() => setQueryText(r)}
                className="text-slate-700 dark:text-slate-300 hover:text-blue-600 cursor-pointer underline-offset-2 hover:underline"
              >
                {r}
              </button>
            ))}
            <button
              onClick={() => updatePreferences({ recentSearches: [] })}
              className="text-slate-400 hover:text-red-500 cursor-pointer ml-1"
            >
              ({t.explore.clearRecent})
            </button>
          </div>
        )}
        {trendingTopics.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500">{t.explore.trendingTopics}:</span>
            {trendingTopics.map((tag) => (
              <button
                key={tag}
                onClick={() => setQueryText(tag)}
                className="font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(['all', 'users', 'communities', 'posts', 'projects'] as const).map((k) => {
          const labels = {
            all: t.explore.tabAll,
            users: t.explore.tabUsers,
            communities: t.explore.tabCommunities,
            posts: t.explore.tabPosts,
            projects: t.explore.tabProjects,
          };
          return (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
                tab === k
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400'
              }`}
            >
              {labels[k]}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : noResults ? (
        <EmptyState title={t.explore.noResults} />
      ) : (
        <div className="space-y-8">
          {(tab === 'all' || tab === 'users') && matchedUsers.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {t.explore.tabUsers}
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {matchedUsers.map((u) => (
                  <button
                    key={u.uid}
                    onClick={() => navigate('profile', u.uid)}
                    className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] text-left hover:border-slate-300 dark:hover:border-slate-700 cursor-pointer"
                  >
                    <Avatar src={u.avatarUrl} name={u.displayName} size="md" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">{u.displayName}</p>
                      <p className="text-xs text-slate-500 truncate">@{u.username}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'communities') && matchedCommunities.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {t.explore.tabCommunities}
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {matchedCommunities.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => navigate('community-detail', c.id)}
                    className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-4 flex items-center gap-3 hover:border-slate-300 cursor-pointer"
                  >
                    <SafeImage src={c.coverUrl} alt={c.name} className="w-12 h-12 rounded-lg object-cover shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">{c.name}</p>
                      <p className="text-xs text-slate-500 truncate">{c.category} · {c.membersCount} {t.common.members}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'projects') && matchedProjects.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {t.explore.tabProjects}
              </h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {matchedProjects.map((pr) => (
                  <button
                    key={pr.id}
                    onClick={() => navigate('project-detail', pr.id)}
                    className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden hover:border-slate-300 cursor-pointer"
                  >
                    <SafeImage src={pr.screenshotUrls?.[0]} alt={pr.title} className="w-full aspect-[16/9] object-cover" fallbackTitle={pr.title} />
                    <div className="p-4">
                      <p className="text-xs text-slate-500">{pr.category}</p>
                      <p className="font-semibold text-sm text-slate-900 dark:text-white truncate mt-0.5">{pr.title}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'posts') && matchedPosts.length > 0 && (
            <section className="space-y-3 max-w-3xl">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {t.explore.tabPosts}
              </h2>
              <div className="space-y-4">
                {matchedPosts.map((p) => (
                  <PostCard key={p.id} post={p} navigate={navigate} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
