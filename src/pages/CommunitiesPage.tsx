import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ImagePlus, Plus, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { compressImageFile } from '../lib/imageUtils';
import { createCommunity, fetchCommunities } from '../services/firestoreService';
import type { Community, RouteName } from '../types/models';
import { EmptyState, Modal, SafeImage, SkeletonCard } from '../components/SharedUI';

export function CommunitiesPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { profile } = useAuth();
  const { t } = useLanguage();

  const [communities, setCommunities] = useState<Community[]>([]);
  const [selectedCat, setSelectedCat] = useState('');
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(t.categories[0]);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');
  const [coverUrl, setCoverUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchCommunities(50);
      setCommunities(list);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCoverPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 1000, 170000);
      setCoverUrl(compressed);
    } finally {
      e.target.value = '';
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      navigate('login');
      return;
    }
    setSaving(true);
    try {
      const id = await createCommunity({
        owner: profile,
        name,
        description,
        category,
        visibility,
        coverUrl,
      });
      setCreateOpen(false);
      setName('');
      setDescription('');
      setCoverUrl('');
      navigate('community-detail', id);
    } finally {
      setSaving(false);
    }
  };

  const filtered = selectedCat
    ? communities.filter((c) => c.category === selectedCat)
    : communities;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.communities.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.communities.subtitle}
          </p>
        </div>
        <button
          onClick={() => (profile ? setCreateOpen(true) : navigate('login'))}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {t.communities.createBtn}
        </button>
      </div>

      {/* Category Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedCat('')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            !selectedCat
              ? 'bg-slate-900 text-white dark:bg-blue-600'
              : 'bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          {t.common.all}
        </button>
        {t.categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCat(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              selectedCat === cat
                ? 'bg-slate-900 text-white dark:bg-blue-600'
                : 'bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title={t.communities.emptyTitle}
          description={t.communities.emptyDesc}
          action={
            <button
              onClick={() => (profile ? setCreateOpen(true) : navigate('login'))}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              {t.communities.createBtn}
            </button>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate('community-detail', c.id)}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex flex-col"
            >
              <div className="aspect-[16/9] bg-slate-100 dark:bg-slate-900 overflow-hidden">
                <SafeImage
                  src={c.coverUrl}
                  alt={c.name}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  fallbackTitle={c.name}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {c.category} · {c.visibility === 'public' ? t.common.public : t.common.private}
                </p>
                <h2 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
                  {c.name}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 flex-1">
                  {c.description}
                </p>
                <p className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {c.membersCount} {t.common.members} · {c.postsCount} {t.common.posts}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t.communities.createBtn}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.communities.name}
            </label>
            <input
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.communities.description}
            </label>
            <textarea
              required
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.communities.category}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                {t.categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                {t.communities.visibility}
              </label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'public' | 'private')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
              >
                <option value="public">{t.common.public}</option>
                <option value="private">{t.common.private}</option>
              </select>
            </div>
          </div>
          <div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleCoverPick} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              <ImagePlus className="w-4 h-4" />
              {t.communities.cover}
            </button>
            {coverUrl && (
              <div className="mt-2 rounded-lg overflow-hidden aspect-[16/7] bg-slate-100 dark:bg-slate-800">
                <img src={coverUrl} alt="Preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? t.common.saving : t.common.create}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
