import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Flag,
  FolderKanban,
  Heart,
  MessageCircle,
  Pencil,
  Reply,
  Share2,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { formatRelativeTime, splitCsvTags } from '../lib/formatters';
import {
  addPostComment,
  checkPostLiked,
  deletePost,
  deletePostComment,
  fetchPostComments,
  incrementPostShare,
  submitReport,
  togglePostLike,
  toggleSavePost,
  updatePost,
} from '../services/firestoreService';
import type { CommentItem, Post, RouteName } from '../types/models';
import { Avatar, ReportModal, SafeImage } from './SharedUI';

export function PostCard({
  post,
  initiallySaved = false,
  canModerate = false,
  navigate,
  onChanged,
  onSavedChange,
}: {
  post: Post;
  initiallySaved?: boolean;
  canModerate?: boolean;
  navigate: (name: RouteName, param?: string) => void;
  onChanged?: () => void;
  onSavedChange?: (postId: string, saved: boolean) => void;
}) {
  const { user, profile, isAdmin } = useAuth();
  const { language, t } = useLanguage();

  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 0);
  const [commentsCount, setCommentsCount] = useState(post.commentsCount || 0);
  const [sharesCount, setSharesCount] = useState(post.sharesCount || 0);
  const [saved, setSaved] = useState(initiallySaved);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyTo, setReplyTo] = useState<CommentItem | null>(null);

  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editTags, setEditTags] = useState((post.tags || []).join(', '));

  const [reportOpen, setReportOpen] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    setSaved(initiallySaved);
  }, [initiallySaved]);

  useEffect(() => {
    if (!user?.uid) return;
    let active = true;
    void checkPostLiked(post.id, user.uid).then((v) => {
      if (active) setLiked(v);
    });
    return () => {
      active = false;
    };
  }, [post.id, user?.uid]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2200);
  };

  const handleLike = async () => {
    if (!profile) {
      navigate('login');
      return;
    }
    const prev = liked;
    setLiked(!prev);
    setLikesCount((c) => Math.max(0, c + (prev ? -1 : 1)));
    try {
      await togglePostLike(post, profile, prev);
    } catch {
      setLiked(prev);
      setLikesCount((c) => Math.max(0, c + (prev ? 1 : -1)));
    }
  };

  const handleSave = async () => {
    if (!user?.uid) {
      navigate('login');
      return;
    }
    const prev = saved;
    setSaved(!prev);
    try {
      const next = await toggleSavePost(user.uid, post.id, prev);
      onSavedChange?.(post.id, next);
    } catch {
      setSaved(prev);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}${window.location.pathname}#feed`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(t.common.linkCopied);
    } catch {
      showToast(t.common.linkCopied);
    }
    setSharesCount((c) => c + 1);
    await incrementPostShare(post.id);
  };

  const handleToggleComments = async () => {
    const next = !showComments;
    setShowComments(next);
    if (next && comments.length === 0) {
      setLoadingComments(true);
      try {
        const list = await fetchPostComments(post.id);
        setComments(list);
      } finally {
        setLoadingComments(false);
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      navigate('login');
      return;
    }
    if (!commentText.trim()) return;
    const text = commentText.trim();
    setCommentText('');
    try {
      const created = await addPostComment({
        post,
        author: profile,
        content: text,
        parentId: replyTo?.id,
        parentAuthorId: replyTo?.authorId,
      });
      setComments((prev) => [...prev, created]);
      setCommentsCount((c) => c + 1);
      setReplyTo(null);
    } catch {
      showToast(t.common.errorGeneric);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    await deletePostComment(post.id, commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    setCommentsCount((c) => Math.max(0, c - 1));
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) return;
    await updatePost(post.id, editContent.trim(), splitCsvTags(editTags, 6));
    setEditing(false);
    onChanged?.();
  };

  const handleDelete = async () => {
    await deletePost(post.id, post.authorId, post.communityId);
    onChanged?.();
  };

  const isOwner = user?.uid === post.authorId;
  const canDelete = isOwner || isAdmin || canModerate;

  const topComments = comments.filter((c) => !c.parentId);
  const repliesByParent = comments.reduce<Record<string, CommentItem[]>>((acc, c) => {
    if (c.parentId) {
      acc[c.parentId] = acc[c.parentId] || [];
      acc[c.parentId].push(c);
    }
    return acc;
  }, {});

  return (
    <article className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <button
          onClick={() => navigate('profile', post.authorId)}
          className="flex items-center gap-3 text-left min-w-0 cursor-pointer"
        >
          <Avatar src={post.authorAvatar} name={post.authorName} size="md" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate hover:underline">
              {post.authorName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              @{post.authorUsername}
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums">{formatRelativeTime(post.createdAt, language)}</span>
              {post.communityName && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      if (post.communityId) navigate('community-detail', post.communityId);
                    }}
                    className="text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {post.communityName}
                  </span>
                </>
              )}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          {isOwner && (
            <button
              onClick={() => setEditing((v) => !v)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title={t.common.edit}
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}
          {canDelete && (
            <button
              onClick={handleDelete}
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              title={t.common.delete}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          {!isOwner && profile && (
            <button
              onClick={() => setReportOpen(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
              title={t.common.report}
            >
              <Flag className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="mt-3.5">
        {editing ? (
          <div className="space-y-2.5">
            <textarea
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              rows={3}
              maxLength={3000}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <input
              value={editTags}
              onChange={(e) => setEditTags(e.target.value)}
              placeholder={t.feed.tagsPlaceholder}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleSaveEdit}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium cursor-pointer"
              >
                {t.common.save}
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[15px] leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
            {post.content}
          </p>
        )}

        {/* Images */}
        {post.imageUrls && post.imageUrls.length > 0 && (
          <div
            className={`mt-3.5 grid gap-2 ${
              post.imageUrls.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
            }`}
          >
            {post.imageUrls.map((url, idx) => (
              <div
                key={idx}
                className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[16/10] bg-slate-100 dark:bg-slate-900"
              >
                <SafeImage
                  src={url}
                  alt={`Post attachment ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        )}

        {/* Linked Project */}
        {post.projectRefId && post.projectRefTitle && (
          <button
            onClick={() => navigate('project-detail', post.projectRefId)}
            className="mt-3.5 w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-blue-400 dark:hover:border-blue-700 transition-colors text-left cursor-pointer"
          >
            <span className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100">
              <FolderKanban className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              {post.projectRefTitle}
            </span>
            <span className="text-xs text-blue-600 dark:text-blue-400">{t.nav.projects} →</span>
          </button>
        )}

        {/* Unboxed Tags Metadata */}
        {post.tags && post.tags.length > 0 && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {post.tags.map((tag) => `#${tag}`).join(' · ')}
          </p>
        )}
      </div>

      {/* Actions Row */}
      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs font-medium">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={handleLike}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              liked
                ? 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-current' : ''}`} />
            <span className="tabular-nums">{likesCount}</span>
          </button>

          <button
            onClick={handleToggleComments}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="tabular-nums">{commentsCount}</span>
          </button>

          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span className="tabular-nums">{sharesCount}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {toast && <span className="text-xs text-blue-600 dark:text-blue-400">{toast}</span>}
          <button
            onClick={handleSave}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
              saved
                ? 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/30'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title={saved ? t.feed.savedPost : t.feed.savePost}
          >
            <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Comments Drawer */}
      {showComments && (
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          {loadingComments ? (
            <p className="text-xs text-slate-500">{t.common.loading}</p>
          ) : topComments.length === 0 ? (
            <p className="text-xs text-slate-500">{t.feed.noComments}</p>
          ) : (
            <div className="space-y-3">
              {topComments.map((c) => (
                <div key={c.id} className="space-y-2">
                  <div className="flex items-start gap-2.5">
                    <Avatar src={c.authorAvatar} name={c.authorName} size="xs" />
                    <div className="flex-1 min-w-0 rounded-lg bg-slate-50 dark:bg-slate-900/70 px-3 py-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {c.authorName}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatRelativeTime(c.createdAt, language)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300 break-words">
                        {c.content}
                      </p>
                      <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-500">
                        <button
                          onClick={() => setReplyTo(c)}
                          className="inline-flex items-center gap-1 hover:text-blue-600 cursor-pointer"
                        >
                          <Reply className="w-3 h-3" />
                          {t.feed.reply}
                        </button>
                        {(user?.uid === c.authorId || isAdmin) && (
                          <button
                            onClick={() => handleDeleteComment(c.id)}
                            className="hover:text-red-600 cursor-pointer"
                          >
                            {t.common.delete}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  {(repliesByParent[c.id] || []).map((r) => (
                    <div key={r.id} className="flex items-start gap-2.5 pl-8">
                      <Avatar src={r.authorAvatar} name={r.authorName} size="xs" />
                      <div className="flex-1 min-w-0 rounded-lg bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {r.authorName}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {formatRelativeTime(r.createdAt, language)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm text-slate-700 dark:text-slate-300 break-words">
                          {r.content}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {profile && (
            <form onSubmit={handleAddComment} className="space-y-1.5">
              {replyTo && (
                <div className="flex items-center justify-between text-[11px] text-blue-600 dark:text-blue-400">
                  <span>
                    {t.feed.reply} → {replyTo.authorName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTo(null)}
                    className="hover:underline cursor-pointer"
                  >
                    {t.common.cancel}
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder={replyTo ? t.feed.replyPlaceholder : t.feed.commentPlaceholder}
                  maxLength={1000}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.common.send}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="post"
        targetId={post.id}
        onSubmit={async (reason, details) => {
          if (!profile) return;
          await submitReport({
            reporter: profile,
            targetType: 'post',
            targetId: post.id,
            reason,
            details,
          });
          showToast(t.reportModal.success);
        }}
      />
    </article>
  );
}
