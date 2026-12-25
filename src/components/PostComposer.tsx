import React, { useRef, useState } from 'react';
import { ImagePlus, Send, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { compressImageFile } from '../lib/imageUtils';
import { splitCsvTags } from '../lib/formatters';
import { createPost } from '../services/firestoreService';
import type { Community, ProjectItem } from '../types/models';
import { Avatar } from './SharedUI';

export function PostComposer({
  communities = [],
  projects = [],
  fixedCommunity,
  onCreated,
}: {
  communities?: Community[];
  projects?: ProjectItem[];
  fixedCommunity?: { id: string; name: string };
  onCreated: () => void;
}) {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const fileRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [communityId, setCommunityId] = useState(fixedCommunity?.id || '');
  const [projectRefId, setProjectRefId] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'followers'>('public');
  const [images, setImages] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!profile) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const compressed = await compressImageFile(file, 900, 160000);
      setImages((prev) => [...prev, compressed].slice(0, 4));
    } catch {
      setError(t.common.errorGeneric);
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setError('');
    setSubmitting(true);
    try {
      const chosenCommunity =
        fixedCommunity ||
        communities.find((c) => c.id === communityId);
      const chosenProject = projects.find((p) => p.id === projectRefId);

      await createPost({
        author: profile,
        content: content.trim(),
        imageUrls: images,
        communityId: chosenCommunity?.id || '',
        communityName: chosenCommunity?.name || '',
        projectRefId: chosenProject?.id || '',
        projectRefTitle: chosenProject?.title || '',
        tags: splitCsvTags(tagsInput, 6),
        visibility: chosenCommunity ? 'community' : visibility,
      });

      setContent('');
      setTagsInput('');
      setImages([]);
      setProjectRefId('');
      if (!fixedCommunity) setCommunityId('');
      onCreated();
    } catch {
      setError(t.common.errorGeneric);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 space-y-3.5"
    >
      <div className="flex items-start gap-3">
        <Avatar src={profile.avatarUrl} name={profile.displayName} size="md" />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={fixedCommunity ? t.communities.postInCommunity : t.feed.composerPlaceholder}
          rows={3}
          maxLength={3000}
          className="flex-1 resize-none bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none leading-relaxed"
        />
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pl-13">
          {images.map((src, idx) => (
            <div key={idx} className="relative rounded-lg overflow-hidden aspect-video bg-slate-100 dark:bg-slate-800">
              <img src={src} alt="Upload preview" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                className="absolute top-1.5 right-1.5 p-1 rounded-full bg-slate-950/70 text-white hover:bg-slate-950 cursor-pointer"
                aria-label="Remove image"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-2 pl-0 sm:pl-13">
        <input
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder={t.feed.tagsPlaceholder}
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        {!fixedCommunity && (
          <select
            value={communityId}
            onChange={(e) => setCommunityId(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
          >
            <option value="">{t.feed.noCommunity}</option>
            {communities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        {projects.length > 0 && (
          <select
            value={projectRefId}
            onChange={(e) => setProjectRefId(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
          >
            <option value="">{t.feed.noProject}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
        {!fixedCommunity && !communityId && (
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
          >
            <option value="public">{t.feed.visibilityPublic}</option>
            <option value="followers">{t.feed.visibilityFollowers}</option>
          </select>
        )}
      </div>

      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            disabled={images.length >= 4}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            <span>{t.common.uploadImage}</span>
          </button>
        </div>

        <button
          type="submit"
          disabled={submitting || !content.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{submitting ? t.common.saving : t.common.publish}</span>
        </button>
      </div>
    </form>
  );
}
