import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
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
import { formatRelativeTime } from '../lib/formatters';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/firestoreService';
import type { NotificationItem, RouteName } from '../types/models';
import { Avatar, EmptyState } from '../components/SharedUI';

export function NotificationsPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, 'notifications'),
      where('recipientId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as NotificationItem));
      },
      () => {
        // fallback query without orderBy
        const fallback = query(
          collection(db, 'notifications'),
          where('recipientId', '==', user.uid),
          limit(60),
        );
        return onSnapshot(fallback, (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as NotificationItem)
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
          setItems(list);
        });
      },
    );
    return unsub;
  }, [user?.uid]);

  const handleOpen = async (n: NotificationItem) => {
    if (!n.isRead) {
      await markNotificationRead(n.id);
    }
    if (n.entityType === 'profile' && n.entityId) navigate('profile', n.entityId);
    else if (n.entityType === 'community' && n.entityId) navigate('community-detail', n.entityId);
    else if (n.entityType === 'project' && n.entityId) navigate('project-detail', n.entityId);
    else if (n.entityType === 'conversation' && n.entityId) navigate('messages', n.entityId);
    else navigate('feed');
  };

  const visible = unreadOnly ? items.filter((i) => !i.isRead) : items;

  return (
    <div className="max-w-3xl mx-auto space-y-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          {t.notifications.title}
        </h1>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setUnreadOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
              unreadOnly
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t.notifications.unreadOnly}
          </button>
          {user && items.some((i) => !i.isRead) && (
            <button
              onClick={() => markAllNotificationsRead(user.uid)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              {t.notifications.markAllRead}
            </button>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="w-5 h-5" />}
          title={t.notifications.emptyTitle}
          description={t.notifications.emptyDesc}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {visible.map((n) => (
            <button
              key={n.id}
              onClick={() => handleOpen(n)}
              className={`w-full p-4 flex items-start gap-3 text-left transition-colors cursor-pointer ${
                n.isRead
                  ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  : 'bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/30'
              }`}
            >
              <Avatar src={n.actorAvatar} name={n.actorName} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-900 dark:text-slate-100">
                  {n.text}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {t.notifications.types[n.type]} · {formatRelativeTime(n.createdAt, language)}
                  {!n.isRead && (
                    <span className="ml-2 font-medium text-blue-600 dark:text-blue-400">
                      • {t.messages.unread}
                    </span>
                  )}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
