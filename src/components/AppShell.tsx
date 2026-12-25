import React, { useState } from 'react';
import {
  Bell,
  Bookmark,
  Compass,
  FolderKanban,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  Shield,
  Sun,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import type { Language, RouteName, RouteState } from '../types/models';
import { Avatar } from './SharedUI';

export function AppShell({
  route,
  navigate,
  children,
}: {
  route: RouteState;
  navigate: (name: RouteName, param?: string) => void;
  children: React.ReactNode;
}) {
  const { user, profile, isAdmin, unreadNotifications, unreadMessages, logout, updatePreferences } =
    useAuth();
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');

  const handleLangChange = async (lang: Language) => {
    setLanguage(lang);
    if (user) {
      await updatePreferences({ language: lang }).catch(() => {});
    }
  };

  const handleThemeToggle = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleTheme();
    if (user) {
      await updatePreferences({ theme: next }).catch(() => {});
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    navigate('explore', q || undefined);
    setMobileMenuOpen(false);
  };

  const navItems: { name: RouteName; label: string; icon: React.ReactNode; badge?: number }[] = [
    { name: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { name: 'feed', label: t.nav.feed, icon: <Home className="w-4 h-4" /> },
    { name: 'explore', label: t.nav.explore, icon: <Compass className="w-4 h-4" /> },
    { name: 'communities', label: t.nav.communities, icon: <Users className="w-4 h-4" /> },
    { name: 'projects', label: t.nav.projects, icon: <FolderKanban className="w-4 h-4" /> },
    {
      name: 'messages',
      label: t.nav.messages,
      icon: <MessageSquare className="w-4 h-4" />,
      badge: unreadMessages,
    },
    {
      name: 'notifications',
      label: t.nav.notifications,
      icon: <Bell className="w-4 h-4" />,
      badge: unreadNotifications,
    },
    { name: 'saved', label: t.nav.saved, icon: <Bookmark className="w-4 h-4" /> },
    { name: 'profile', label: t.nav.profile, icon: <User className="w-4 h-4" /> },
    { name: 'settings', label: t.nav.settings, icon: <Settings className="w-4 h-4" /> },
    { name: 'help', label: t.nav.help, icon: <HelpCircle className="w-4 h-4" /> },
  ];

  if (isAdmin) {
    navItems.push({
      name: 'admin',
      label: t.nav.admin,
      icon: <Shield className="w-4 h-4" />,
    });
  }

  const isNavActive = (name: RouteName) => {
    if (name === 'communities' && route.name === 'community-detail') return true;
    if (name === 'projects' && route.name === 'project-detail') return true;
    if (name === 'profile' && route.name === 'profile' && (!route.param || route.param === user?.uid))
      return true;
    return route.name === name;
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101622] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => navigate('dashboard')}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            CONNECTO
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {navItems.map((item) => {
            const active = isNavActive(item.name);
            return (
              <button
                key={item.name}
                onClick={() => navigate(item.name, item.name === 'profile' ? user?.uid : undefined)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-600/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          {profile && (
            <button
              onClick={() => navigate('profile', profile.uid)}
              className="w-full flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
            >
              <Avatar src={profile.avatarUrl} name={profile.displayName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {profile.displayName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  @{profile.username}
                </p>
              </div>
            </button>
          )}
          <button
            onClick={async () => {
              await logout();
              navigate('landing');
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.nav.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/50 backdrop-blur-[2px]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-white dark:bg-[#101622] border-r border-slate-200 dark:border-slate-800 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                CONNECTO
              </span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
              {navItems.map((item) => (
                <button
                  key={item.name}
                  onClick={() => {
                    navigate(item.name, item.name === 'profile' ? user?.uid : undefined);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    isNavActive(item.name)
                      ? 'bg-blue-600/10 text-blue-700 dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="font-mono text-xs font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                onClick={() => navigate('privacy')}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
              >
                {t.nav.privacy}
              </button>
              <button
                onClick={() => navigate('terms')}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
              >
                {t.nav.terms}
              </button>
            </div>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={async () => {
                  await logout();
                  navigate('landing');
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
              >
                <LogOut className="w-4 h-4" />
                {t.nav.signOut}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Workspace Toolbar Header */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/90 dark:bg-[#101622]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1 max-w-md">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <form onSubmit={handleSearchSubmit} className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t.common.search}
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-0.5">
              {(['uz', 'ru', 'en'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  onClick={() => handleLangChange(lang)}
                  className={`px-2 py-1 text-xs font-medium rounded-md uppercase transition-colors cursor-pointer whitespace-nowrap ${
                    language === lang
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>

            <button
              onClick={handleThemeToggle}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
              title={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => navigate('notifications')}
              className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={t.nav.notifications}
            >
              <Bell className="w-4 h-4" />
              {unreadNotifications > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            {profile ? (
              <button
                onClick={() => navigate('profile', profile.uid)}
                className="cursor-pointer rounded-full focus-visible:ring-2 focus-visible:ring-blue-500"
                aria-label={profile.displayName}
              >
                <Avatar src={profile.avatarUrl} name={profile.displayName} size="sm" />
              </button>
            ) : (
              <button
                onClick={() => navigate('login')}
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.nav.signIn}
              </button>
            )}
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>

        {/* Quiet Footer (Desktop) */}
        <footer className="hidden lg:flex items-center justify-between px-8 py-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <span>© 2026 CONNECTO · {t.landing.footerNote}</span>
          <div className="flex items-center gap-5">
            <button onClick={() => navigate('help')} className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer">
              {t.nav.help}
            </button>
            <button onClick={() => navigate('privacy')} className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer">
              {t.nav.privacy}
            </button>
            <button onClick={() => navigate('terms')} className="hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer">
              {t.nav.terms}
            </button>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation (Compact <= 10% viewport height) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 dark:bg-[#101622]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-1">
        {(
          [
            { name: 'dashboard', icon: <LayoutDashboard className="w-5 h-5" />, label: t.nav.dashboard },
            { name: 'feed', icon: <Home className="w-5 h-5" />, label: t.nav.feed },
            { name: 'communities', icon: <Users className="w-5 h-5" />, label: t.nav.communities },
            { name: 'messages', icon: <MessageSquare className="w-5 h-5" />, label: t.nav.messages, badge: unreadMessages },
            { name: 'projects', icon: <FolderKanban className="w-5 h-5" />, label: t.nav.projects },
          ] as { name: RouteName; icon: React.ReactNode; label: string; badge?: number }[]
        ).map((item) => {
          const active = isNavActive(item.name);
          return (
            <button
              key={item.name}
              onClick={() => navigate(item.name)}
              className={`relative flex flex-col items-center justify-center flex-1 h-full gap-0.5 text-[10px] font-medium transition-colors ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.icon}
              <span className="truncate max-w-[64px]">{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute top-1.5 right-3 min-w-[14px] h-3.5 px-1 rounded-full bg-blue-600 text-white text-[9px] font-mono flex items-center justify-center tabular-nums">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
