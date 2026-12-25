import { useCallback, useEffect, useState } from 'react';
import { Bookmark } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { fetchPostsByIds, fetchSavedPostIds } from '../services/firestoreService';
import type { Post, RouteName } from '../types/models';
import { EmptyState, SkeletonCard } from '../components/SharedUI';
import { PostCard } from '../components/PostCard';

export function SavedPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.uid) return;
    setLoading(true);
    try {
      const ids = await fetchSavedPostIds(user.uid);
      const list = await fetchPostsByIds(ids);
      setPosts(list);
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">
      <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
        {t.saved.title}
      </h1>

      {loading ? (
        <SkeletonCard />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={<Bookmark className="w-5 h-5" />}
          title={t.saved.emptyTitle}
          description={t.saved.emptyDesc}
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              initiallySaved
              navigate={navigate}
              onChanged={load}
              onSavedChange={(id, saved) => {
                if (!saved) setPosts((prev) => prev.filter((p) => p.id !== id));
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
