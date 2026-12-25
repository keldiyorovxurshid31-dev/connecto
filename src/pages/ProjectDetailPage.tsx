import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Code2,
  ExternalLink,
  Flag,
  Heart,
  Pencil,
  Trash2,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatRelativeTime, splitCsvTags } from '../lib/formatters';
import { sanitizeExternalUrl } from '../lib/validation';
import {
  addProjectComment,
  deleteProject,
  fetchProject,
  fetchProjectComments,
  submitReport,
  toggleProjectLike,
  updateProject,
} from '../services/firestoreService';
import type { CommentItem, ProjectItem, RouteName } from '../types/models';
import { Avatar, EmptyState, Modal, ReportModal, SafeImage, SkeletonCard } from '../components/SharedUI';

export function ProjectDetailPage({
  projectId,
  navigate,
}: {
  projectId?: string;
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user, profile, isAdmin } = useAuth();
  const { language, t } = useLanguage();

  const [project, setProject] = useState<ProjectItem | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [liked, setLiked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    category: '',
    technologies: '',
    demoUrl: '',
    repoUrl: '',
  });

  const load = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [p, c] = await Promise.all([
        fetchProject(projectId),
        fetchProjectComments(projectId),
      ]);
      setProject(p);
      setComments(c);
      if (p) {
        setEditForm({
          title: p.title,
          description: p.description,
          category: p.category,
          technologies: (p.technologies || []).join(', '),
          demoUrl: p.demoUrl || '',
          repoUrl: p.repoUrl || '',
        });
      }
      if (user?.uid && p) {
        const snap = await getDoc(doc(db, 'projects', p.id, 'likes', user.uid));
        setLiked(snap.exists());
      }
    } finally {
      setLoading(false);
    }
  }, [projectId, user?.uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleLike = async () => {
    if (!profile || !project) {
      navigate('login');
      return;
    }
    const prev = liked;
    setLiked(!prev);
    setProject((p) => (p ? { ...p, likesCount: Math.max(0, p.likesCount + (prev ? -1 : 1)) } : p));
    await toggleProjectLike(project, profile, prev);
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !project || !commentText.trim()) return;
    const created = await addProjectComment(project, profile, commentText.trim());
    setComments((prev) => [...prev, created]);
    setCommentText('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    await updateProject(project.id, {
      title: editForm.title,
      description: editForm.description,
      category: editForm.category,
      technologies: splitCsvTags(editForm.technologies, 10),
      demoUrl: editForm.demoUrl,
      repoUrl: editForm.repoUrl,
    });
    setEditOpen(false);
    await load();
  };

  const handleDelete = async () => {
    if (!project) return;
    await deleteProject(project.id, project.authorId);
    navigate('projects');
  };

  if (loading) return <SkeletonCard />;
  if (!project) return <EmptyState title={t.projects.emptyTitle} />;

  const isOwner = user?.uid === project.authorId;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <button
        onClick={() => navigate('projects')}
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        {t.common.back}
      </button>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden">
        {(project.screenshotUrls?.length || 0) > 0 && (
          <div className="grid gap-2 bg-slate-100 dark:bg-slate-900 p-2 sm:p-4">
            <div className="aspect-[16/9] rounded-xl overflow-hidden">
              <SafeImage
                src={project.screenshotUrls![0]}
                alt={project.title}
                className="w-full h-full object-cover"
              />
            </div>
            {project.screenshotUrls!.length > 1 && (
              <div className="grid grid-cols-3 gap-2">
                {project.screenshotUrls!.slice(1).map((url, idx) => (
                  <div key={idx} className="aspect-video rounded-lg overflow-hidden">
                    <SafeImage src={url} alt={`Preview ${idx + 2}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {project.category} · {formatRelativeTime(project.createdAt, language)}
              </p>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                {project.title}
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleLike}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-medium border cursor-pointer ${
                  liked
                    ? 'border-red-300 bg-red-50 text-red-600 dark:bg-red-950/30 dark:border-red-900 dark:text-red-400'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
                <span className="tabular-nums">{project.likesCount}</span>
              </button>
              {isOwner && (
                <button
                  onClick={() => setEditOpen(true)}
                  className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              )}
              {(isOwner || isAdmin) && (
                <button
                  onClick={handleDelete}
                  className="p-2 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              {!isOwner && profile && (
                <button
                  onClick={() => setReportOpen(true)}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 hover:text-amber-600 cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <button
            onClick={() => navigate('profile', project.authorId)}
            className="inline-flex items-center gap-2.5 text-left cursor-pointer"
          >
            <Avatar src={project.authorAvatar} name={project.authorName} size="sm" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">{project.authorName}</p>
              <p className="text-xs text-slate-500">@{project.authorUsername}</p>
            </div>
          </button>

          <p className="text-[15px] leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
            {project.description}
          </p>

          {(project.technologies?.length || 0) > 0 && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              <strong className="text-slate-900 dark:text-white font-medium">{t.projects.technologies}:</strong>{' '}
              {project.technologies!.join(' · ')}
            </p>
          )}

          <div className="flex flex-wrap gap-3 pt-2">
            {project.demoUrl && sanitizeExternalUrl(project.demoUrl) && (
              <a
                href={sanitizeExternalUrl(project.demoUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
              >
                <ExternalLink className="w-4 h-4" />
                {t.projects.viewDemo}
              </a>
            )}
            {project.repoUrl && sanitizeExternalUrl(project.repoUrl) && (
              <a
                href={sanitizeExternalUrl(project.repoUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Code2 className="w-4 h-4" />
                {t.projects.viewRepo}
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Comments */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          {t.feed.commentsTitle} ({comments.length})
        </h2>
        {profile && (
          <form onSubmit={handleComment} className="flex items-center gap-2">
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={t.feed.commentPlaceholder}
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {t.common.send}
            </button>
          </form>
        )}
        {comments.length === 0 ? (
          <p className="text-sm text-slate-500">{t.feed.noComments}</p>
        ) : (
          <div className="space-y-3">
            {comments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5">
                <Avatar src={c.authorAvatar} name={c.authorName} size="sm" />
                <div className="flex-1 rounded-lg bg-slate-50 dark:bg-slate-900/70 px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">{c.authorName}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">{formatRelativeTime(c.createdAt, language)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{c.content}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      <Modal open={editOpen} onClose={() => setEditOpen(false)} title={t.projects.editProject}>
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <input required value={editForm.title} onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          <textarea required rows={4} value={editForm.description} onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          <input value={editForm.technologies} onChange={(e) => setEditForm((f) => ({ ...f, technologies: e.target.value }))} placeholder={t.projects.technologies} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          <input value={editForm.demoUrl} onChange={(e) => setEditForm((f) => ({ ...f, demoUrl: e.target.value }))} placeholder={t.projects.demoUrl} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          <input value={editForm.repoUrl} onChange={(e) => setEditForm((f) => ({ ...f, repoUrl: e.target.value }))} placeholder={t.projects.repoUrl} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditOpen(false)} className="px-4 py-2 text-sm text-slate-600 cursor-pointer">{t.common.cancel}</button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold cursor-pointer">{t.common.save}</button>
          </div>
        </form>
      </Modal>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="project"
        targetId={project.id}
        onSubmit={async (reason, details) => {
          if (!profile) return;
          await submitReport({ reporter: profile, targetType: 'project', targetId: project.id, reason, details });
        }}
      />
    </div>
  );
}
