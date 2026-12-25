import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  adminFetchAllProfiles,
  adminToggleSuspend,
  deleteCommunity,
  deletePost,
  fetchAllReports,
  fetchCommunities,
  fetchPosts,
  fetchProjects,
  updateReportStatus,
} from '../services/firestoreService';
import type {
  Community,
  Post,
  ProjectItem,
  ReportItem,
  RouteName,
  UserProfile,
} from '../types/models';
import { Avatar, EmptyState, SkeletonCard } from '../components/SharedUI';

export function AdminPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { isAdmin } = useAuth();
  const { t } = useLanguage();

  const [tab, setTab] = useState<'overview' | 'users' | 'reports' | 'content'>('overview');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [u, p, c, pr, r] = await Promise.all([
        adminFetchAllProfiles(),
        fetchPosts({ maxCount: 50 }),
        fetchCommunities(50),
        fetchProjects('newest', 50),
        fetchAllReports(),
      ]);
      setUsers(u);
      setPosts(p);
      setCommunities(c);
      setProjects(pr);
      setReports(r);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!isAdmin) {
    return (
      <EmptyState
        icon={<Shield className="w-5 h-5" />}
        title={t.admin.unauthorized}
        action={
          <button
            onClick={() => navigate('dashboard')}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            {t.common.back}
          </button>
        }
      />
    );
  }

  const activeUsersCount = users.filter((u) => !u.isSuspended).length;
  const openReportsCount = reports.filter((r) => r.status === 'open').length;

  const chartData = [
    { name: t.admin.totalUsers, value: users.length },
    { name: t.admin.totalPosts, value: posts.length },
    { name: t.admin.totalCommunities, value: communities.length },
    { name: t.admin.totalProjects, value: projects.length },
    { name: t.admin.openReports, value: openReportsCount },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {t.admin.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.admin.subtitle}
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: t.admin.totalUsers, value: users.length },
          { label: t.admin.activeUsers, value: activeUsersCount },
          { label: t.admin.totalPosts, value: posts.length },
          { label: t.admin.totalCommunities, value: communities.length },
          { label: t.admin.totalProjects, value: projects.length },
          { label: t.admin.openReports, value: openReportsCount },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-4"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{stat.label}</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 dark:text-white tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        {(['overview', 'users', 'reports', 'content'] as const).map((k) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px whitespace-nowrap shrink-0 cursor-pointer ${
              tab === k
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-600 dark:text-slate-400'
            }`}
          >
            {k === 'overview'
              ? t.admin.tabOverview
              : k === 'users'
                ? t.admin.tabUsers
                : k === 'reports'
                  ? t.admin.tabReports
                  : t.admin.tabContent}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonCard />
      ) : tab === 'overview' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6">
          <h2 className="font-display text-base font-semibold mb-4">{t.admin.chartTitle}</h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94A3B8' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94A3B8' }} />
                <Tooltip />
                <Bar dataKey="value" fill="#2563EB" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : tab === 'users' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-medium">{t.auth.fullName}</th>
                <th className="py-3 px-4 font-medium">{t.auth.username}</th>
                <th className="py-3 px-4 font-medium text-right">Status</th>
                <th className="py-3 px-4 font-medium text-right">{t.common.filter}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <button
                      onClick={() => navigate('profile', u.uid)}
                      className="flex items-center gap-2.5 cursor-pointer"
                    >
                      <Avatar src={u.avatarUrl} name={u.displayName} size="xs" />
                      <span className="font-medium text-slate-900 dark:text-white">{u.displayName}</span>
                    </button>
                  </td>
                  <td className="py-3 px-4 text-slate-500">@{u.username}</td>
                  <td className="py-3 px-4 text-right text-xs">
                    {u.isSuspended ? (
                      <span className="text-red-600 dark:text-red-400">Suspended</span>
                    ) : (
                      <span className="text-emerald-600 dark:text-emerald-400">Active</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={async () => {
                        await adminToggleSuspend(u.uid, !u.isSuspended);
                        await loadAll();
                      }}
                      className="px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      {u.isSuspended ? t.admin.unsuspend : t.admin.suspend}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === 'reports' ? (
        reports.length === 0 ? (
          <EmptyState title={t.admin.noReports} />
        ) : (
          <div className="space-y-3">
            {reports.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    {r.targetType} · {r.status} · {r.reporterName || r.reporterId.slice(0, 8)}
                  </p>
                  <p className="font-semibold text-sm text-slate-900 dark:text-white mt-0.5">
                    {r.reason}
                  </p>
                  {r.details && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{r.details}</p>
                  )}
                </div>
                {r.status === 'open' && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        await updateReportStatus(r.id, 'resolved');
                        await loadAll();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-medium cursor-pointer"
                    >
                      {t.admin.resolve}
                    </button>
                    <button
                      onClick={async () => {
                        await updateReportStatus(r.id, 'dismissed');
                        await loadAll();
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      {t.admin.dismiss}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold">{t.admin.totalPosts} ({posts.length})</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {posts.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-1 flex-1">{p.content}</p>
                  <button
                    onClick={async () => {
                      await deletePost(p.id, p.authorId, p.communityId);
                      await loadAll();
                    }}
                    className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 space-y-3">
            <h3 className="font-display text-sm font-semibold">{t.admin.totalCommunities} ({communities.length})</h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {communities.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate flex-1">{c.name}</p>
                  <button
                    onClick={async () => {
                      await deleteCommunity(c.id);
                      await loadAll();
                    }}
                    className="p-1 text-red-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
