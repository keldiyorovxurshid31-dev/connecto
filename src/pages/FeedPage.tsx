import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  fetchCommunities,
  fetchPosts,
  fetchProjects,
  fetchSavedPostIds,
} from '../services/firestoreService';
import type { Community, Post, ProjectItem, RouteName } from '../types/models';
import { EmptyState, SkeletonCard } from '../components/SharedUI';
import { PostComposer } from '../components/PostComposer';
import { PostCard } from '../components/PostCard';

export function FeedPage({ navigate }: { navigate: (name: RouteName, param?: string) => void }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [sort, setSort] = useState<'newest' | 'popular'>('newest');
  const [limitCount, setLimitCount] = useState(15);
  const [posts, setPosts] = useState<Post[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const [pList, cList, prList] = await Promise.all([
        fetchPosts({ sort, maxCount: limitCount }),
        fetchCommunities(20),
        fetchProjects('newest', 15),
      ]);
      setPosts(pList);
      setCommunities(cList);
      setProjects(prList);
      if (user?.uid) {
        const ids = await fetchSavedPostIds(user.uid);
        setSavedIds(new Set(ids));
      }
    } finally {
      setLoading(false);
    }
  }, [limitCount, sort, user?.uid]);

  useEffect(() => {
    void loadFeed();
  }, [loadFeed]);

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {t.feed.title}
        </h1>
        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-1">
          {(['newest', 'popular'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setSort(mode)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                sort === mode
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {mode === 'newest' ? t.common.newest : t.common.popular}
            </button>
          ))}
        </div>
      </div>

      <PostComposer communities={communities} projects={projects} onCreated={loadFeed} />

      {loading ? (
        <div className="space-y-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : posts.length === 0 ? (
        <EmptyState title={t.feed.emptyTitle} description={t.feed.emptyDesc} />
      ) : (
        <>
          <div className="space-y-4">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                initiallySaved={savedIds.has(post.id)}
                navigate={navigate}
                onChanged={loadFeed}
              />
            ))}
          </div>
          {posts.length >= limitCount && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setLimitCount((c) => c + 15)}
                className="px-5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131926] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t.common.loadMore}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
