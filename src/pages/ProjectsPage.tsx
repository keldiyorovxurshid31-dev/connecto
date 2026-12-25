import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FolderKanban, Heart, ImagePlus, MessageCircle, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { compressImageFile } from '../lib/imageUtils';
import { splitCsvTags } from '../lib/formatters';
import { createProject, fetchProjects } from '../services/firestoreService';
import type { ProjectItem, RouteName } from '../types/models';
import { Avatar, EmptyState, Modal, SafeImage, SkeletonCard } from '../components/SharedUI';

export function ProjectsPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { profile } = useAuth();
  const { t } = useLanguage();

  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sort, setSort] = useState<'newest' | 'popular'>('newest');
  const [queryText, setQueryText] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(t.categories[0]);
  const [technologies, setTechnologies] = useState('');
  const [demoUrl, setDemoUrl] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [screenshots, setScreenshots] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchProjects(sort, 50);
      setProjects(list);
    } finally {
      setLoading(false);
    }
  }, [sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 960, 170000);
      setScreenshots((prev) => [...prev, dataUrl].slice(0, 4));
    } finally {
      e.target.value = '';
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      navigate('login');
      return;
    }
    setSaving(true);
    try {
      const id = await createProject({
        author: profile,
        title,
        description,
        category,
        technologies: splitCsvTags(technologies, 10),
        screenshotUrls: screenshots,
        demoUrl,
        repoUrl,
      });
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setTechnologies('');
      setDemoUrl('');
      setRepoUrl('');
      setScreenshots([]);
      navigate('project-detail', id);
    } finally {
      setSaving(false);
    }
  };

  const filtered = projects.filter((p) => {
    if (categoryFilter && p.category !== categoryFilter) return false;
    if (queryText.trim()) {
      const q = queryText.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.technologies || []).some((tech) => tech.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            {t.projects.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.projects.subtitle}
          </p>
        </div>
        <button
          onClick={() => (profile ? setModalOpen(true) : navigate('login'))}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {t.projects.createBtn}
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t.common.search}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] text-sm"
          />
        </div>
        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-1 self-start">
          {(['newest', 'popular'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setSort(m)}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                sort === m
                  ? 'bg-slate-900 text-white dark:bg-blue-600'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {m === 'newest' ? t.common.newest : t.common.popular}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setCategoryFilter('')}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
            !categoryFilter
              ? 'bg-slate-900 text-white dark:bg-blue-600'
              : 'bg-white dark:bg-[#131926] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          {t.common.all}
        </button>
        {t.categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              categoryFilter === cat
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
          icon={<FolderKanban className="w-5 h-5" />}
          title={t.projects.emptyTitle}
          description={t.projects.emptyDesc}
          action={
            <button
              onClick={() => (profile ? setModalOpen(true) : navigate('login'))}
              className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
            >
              {t.projects.createBtn}
            </button>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((proj) => (
            <button
              key={proj.id}
              onClick={() => navigate('project-detail', proj.id)}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer flex flex-col"
            >
              <div className="aspect-[16/10] bg-slate-100 dark:bg-slate-900 overflow-hidden">
                <SafeImage
                  src={proj.screenshotUrls?.[0]}
                  alt={proj.title}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                  fallbackTitle={proj.title}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {proj.category}
                  {(proj.technologies?.length || 0) > 0 && ` · ${proj.technologies!.slice(0, 2).join(', ')}`}
                </p>
                <h2 className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white line-clamp-1">
                  {proj.title}
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 line-clamp-2 flex-1">
                  {proj.description}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-2 min-w-0">
                    <Avatar src={proj.authorAvatar} name={proj.authorName} size="xs" />
                    <span className="truncate">{proj.authorName}</span>
                  </span>
                  <span className="flex items-center gap-3 tabular-nums shrink-0">
                    <span className="inline-flex items-center gap-1"><Heart className="w-3.5 h-3.5" />{proj.likesCount}</span>
                    <span className="inline-flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" />{proj.commentsCount}</span>
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Publish Project Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.projects.createBtn}>
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">{t.projects.projectTitle}</label>
            <input required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">{t.projects.description}</label>
            <textarea required rows={3} maxLength={4000} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">{t.projects.category}</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm">
                {t.categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">{t.projects.technologies}</label>
              <input value={technologies} onChange={(e) => setTechnologies(e.target.value)} placeholder="React, TypeScript" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.projects.demoUrl}</label>
              <input value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} placeholder="https://" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">{t.projects.repoUrl}</label>
              <input value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handlePickImage} />
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              {t.projects.screenshots} ({screenshots.length}/4)
            </button>
            {screenshots.length > 0 && (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {screenshots.map((s, idx) => (
                  <div key={idx} className="relative aspect-video rounded-md overflow-hidden">
                    <img src={s} alt="Screenshot" className="w-full h-full object-cover" />
                    <button type="button" onClick={() => setScreenshots((prev) => prev.filter((_, i) => i !== idx))} className="absolute top-1 right-1 p-0.5 rounded-full bg-slate-950/80 text-white">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">{t.common.cancel}</button>
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
              {saving ? t.common.saving : t.common.publish}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
