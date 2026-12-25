import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  Check,
  CheckCheck,
  Flag,
  ImagePlus,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { compressImageFile } from '../lib/imageUtils';
import { formatRelativeTime } from '../lib/formatters';
import {
  fetchPublicProfiles,
  getOrCreateConversation,
  markConversationRead,
  sendDirectMessage,
  submitReport,
  toggleBlock,
} from '../services/firestoreService';
import type { Conversation, MessageItem, RouteName, UserProfile } from '../types/models';
import { Avatar, EmptyState, Modal, ReportModal, SafeImage } from '../components/SharedUI';

export function MessagesPage({
  initialConvId,
  navigate,
}: {
  initialConvId?: string;
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user, profile } = useAuth();
  const { language, t } = useLanguage();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConvId || null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [text, setText] = useState('');
  const [attachment, setAttachment] = useState('');
  const [sending, setSending] = useState(false);

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [people, setPeople] = useState<UserProfile[]>([]);
  const [reportOpen, setReportOpen] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialConvId) setActiveId(initialConvId);
  }, [initialConvId]);

  // Live conversations listener
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', user.uid),
      limit(50),
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as Conversation)
        .sort((a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0));
      setConversations(list);
      if (!activeId && list.length > 0 && !initialConvId) {
        setActiveId(list[0].id);
      }
    });
    return unsub;
  }, [activeId, initialConvId, user?.uid]);

  // Live messages listener for active conversation
  useEffect(() => {
    if (!user?.uid || !activeId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'conversations', activeId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsub = onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as MessageItem));
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    });
    return unsub;
  }, [activeId, user?.uid]);

  const activeConv = conversations.find((c) => c.id === activeId) || null;
  const otherUid = activeConv?.participantIds.find((id) => id !== user?.uid) || '';
  const otherName = activeConv?.participantNames?.[otherUid] || 'Member';
  const otherAvatar = activeConv?.participantAvatars?.[otherUid] || '';

  useEffect(() => {
    if (!activeConv || !user?.uid) return;
    if (activeConv.unreadBy?.includes(user.uid)) {
      void markConversationRead(activeConv.id, user.uid, activeConv.unreadBy);
    }
  }, [activeConv, user?.uid]);

  const handleOpenNewChat = async () => {
    setNewChatOpen(true);
    const list = await fetchPublicProfiles(40);
    setPeople(list.filter((p) => p.uid !== user?.uid));
  };

  const handleStartChat = async (target: UserProfile) => {
    if (!profile) return;
    const convId = await getOrCreateConversation(profile, target);
    setNewChatOpen(false);
    setActiveId(convId);
  };

  const handleAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 800, 150000);
      setAttachment(compressed);
    } finally {
      e.target.value = '';
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !activeConv || !otherUid) return;
    if (!text.trim() && !attachment) return;
    setSending(true);
    const body = text.trim();
    const img = attachment;
    setText('');
    setAttachment('');
    try {
      await sendDirectMessage({
        conversationId: activeConv.id,
        sender: profile,
        recipientId: otherUid,
        content: body,
        imageUrl: img,
      });
    } finally {
      setSending(false);
    }
  };

  if (!user || !profile) {
    return (
      <EmptyState
        title={t.auth.loginTitle}
        action={
          <button onClick={() => navigate('login')} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold cursor-pointer">
            {t.nav.signIn}
          </button>
        }
      />
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="flex items-center justify-between mb-4">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {t.messages.title}
        </h1>
        <button
          onClick={handleOpenNewChat}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
        >
          {t.messages.newChat}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden grid md:grid-cols-12 min-h-[540px] h-[calc(100vh-210px)]">
        {/* Conversation List */}
        <div className={`md:col-span-4 border-r border-slate-200 dark:border-slate-800 flex flex-col ${activeConv ? 'hidden md:flex' : 'flex'}`}>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {conversations.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                <MessageSquare className="w-6 h-6 mx-auto mb-2 opacity-40" />
                <p>{t.messages.emptyConvs}</p>
                <p className="mt-1">{t.messages.startPrompt}</p>
              </div>
            ) : (
              conversations.map((c) => {
                const peerId = c.participantIds.find((id) => id !== user.uid) || '';
                const name = c.participantNames?.[peerId] || 'Member';
                const avatar = c.participantAvatars?.[peerId] || '';
                const unread = c.unreadBy?.includes(user.uid);
                return (
                  <button
                    key={c.id}
                    onClick={() => setActiveId(c.id)}
                    className={`w-full p-4 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                      activeId === c.id
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <Avatar src={avatar} name={name} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`text-sm truncate ${unread ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-800 dark:text-slate-200'}`}>
                          {name}
                        </p>
                        <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                          {formatRelativeTime(c.lastMessageAt || c.updatedAt, language)}
                        </span>
                      </div>
                      <p className={`text-xs truncate mt-0.5 ${unread ? 'text-blue-600 dark:text-blue-400 font-medium' : 'text-slate-500 dark:text-slate-400'}`}>
                        {c.lastMessage || '...'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active Thread */}
        <div className={`md:col-span-8 flex flex-col ${!activeConv ? 'hidden md:flex' : 'flex'}`}>
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              {t.messages.selectConv}
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => setActiveId(null)}
                    className="md:hidden text-xs text-blue-600 font-medium"
                  >
                    ← {t.common.back}
                  </button>
                  <button
                    onClick={() => navigate('profile', otherUid)}
                    className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
                  >
                    <Avatar src={otherAvatar} name={otherName} size="sm" />
                    <span className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {otherName}
                    </span>
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={async () => {
                      await toggleBlock(user.uid, otherUid, false);
                    }}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer"
                    title={t.profile.block}
                  >
                    <Ban className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setReportOpen(true)}
                    className="p-2 rounded-lg text-slate-400 hover:text-amber-600 cursor-pointer"
                    title={t.common.report}
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Messages List */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/50 dark:bg-[#0B0F17]/50">
                {messages.map((m) => {
                  const mine = m.senderId === user.uid;
                  const readByPeer = m.readBy?.includes(otherUid);
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                          mine
                            ? 'bg-blue-600 text-white rounded-br-sm'
                            : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                        }`}
                      >
                        {m.imageUrl && (
                          <div className="mb-2 rounded-lg overflow-hidden max-w-[260px]">
                            <SafeImage src={m.imageUrl} alt="Attachment" className="w-full object-cover" />
                          </div>
                        )}
                        {m.content && <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                      </div>
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-slate-400 tabular-nums">
                        <span>{formatRelativeTime(m.createdAt, language)}</span>
                        {mine &&
                          (readByPeer ? (
                            <CheckCheck className="w-3 h-3 text-blue-500" />
                          ) : (
                            <Check className="w-3 h-3" />
                          ))}
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* Attachment Preview */}
              {attachment && (
                <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                  <div className="relative w-16 h-12 rounded-md overflow-hidden">
                    <img src={attachment} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      onClick={() => setAttachment('')}
                      className="absolute top-0.5 right-0.5 p-0.5 rounded-full bg-slate-950/80 text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}

              {/* Input */}
              <form
                onSubmit={handleSend}
                className="p-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
              >
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleAttach} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title={t.messages.attachment}
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t.messages.typePlaceholder}
                  maxLength={2000}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <button
                  type="submit"
                  disabled={sending || (!text.trim() && !attachment)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.common.send}</span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* New Chat Modal */}
      <Modal open={newChatOpen} onClose={() => setNewChatOpen(false)} title={t.messages.newChat}>
        {people.length === 0 ? (
          <p className="text-sm text-slate-500">{t.common.emptyDefault}</p>
        ) : (
          <div className="space-y-1 max-h-80 overflow-y-auto">
            {people.map((u) => (
              <button
                key={u.uid}
                onClick={() => handleStartChat(u)}
                className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
              >
                <Avatar src={u.avatarUrl} name={u.displayName} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{u.displayName}</p>
                  <p className="text-xs text-slate-500 truncate">@{u.username}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </Modal>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="message"
        targetId={activeConv?.id || 'conv'}
        onSubmit={async (reason, details) => {
          if (!profile || !activeConv) return;
          await submitReport({
            reporter: profile,
            targetType: 'message',
            targetId: activeConv.id,
            reason,
            details,
          });
        }}
      />
    </div>
  );
}
