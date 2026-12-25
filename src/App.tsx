import { useCallback, useEffect, useState } from 'react';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { OnboardingModal } from './components/OnboardingModal';
import { LandingPage } from './pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { FeedPage } from './pages/FeedPage';
import { ExplorePage } from './pages/ExplorePage';
import { ProfilePage } from './pages/ProfilePage';
import { CommunitiesPage } from './pages/CommunitiesPage';
import { CommunityDetailPage } from './pages/CommunityDetailPage';
import { MessagesPage } from './pages/MessagesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { SavedPage } from './pages/SavedPage';
import { SettingsPage } from './pages/SettingsPage';
import { AdminPage } from './pages/AdminPage';
import { HelpPage, PrivacyPage, TermsPage } from './pages/HelpAndLegalPages';
import type { RouteName, RouteState } from './types/models';

const PROTECTED_ROUTES: RouteName[] = [
  'dashboard',
  'messages',
  'notifications',
  'saved',
  'settings',
  'admin',
];

function parseHash(): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { name: 'landing' };
  const [head, ...rest] = raw.split('/');
  const param = rest.length ? decodeURIComponent(rest.join('/')) : undefined;
  const valid: RouteName[] = [
    'landing',
    'login',
    'register',
    'forgot-password',
    'dashboard',
    'feed',
    'explore',
    'profile',
    'communities',
    'community-detail',
    'messages',
    'notifications',
    'projects',
    'project-detail',
    'saved',
    'settings',
    'help',
    'admin',
    'privacy',
    'terms',
  ];
  if (valid.includes(head as RouteName)) {
    return { name: head as RouteName, param };
  }
  return { name: 'landing' };
}

function RouterApp() {
  const { user, authReady } = useAuth();
  const { t } = useLanguage();
  const [route, setRoute] = useState<RouteState>(() => parseHash());

  const navigate = useCallback((name: RouteName, param?: string) => {
    const hash = param ? `#/${name}/${encodeURIComponent(param)}` : `#/${name}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setRoute({ name, param });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onHash = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (user && (route.name === 'landing' || route.name === 'login' || route.name === 'register')) {
      if (!window.location.hash || window.location.hash === '#/landing' || window.location.hash === '#/login' || window.location.hash === '#/register') {
        navigate('dashboard');
      }
    }
  }, [authReady, navigate, route.name, user]);

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0B0F17]">
        <div className="text-center space-y-2">
          <p className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            CONNECTO
          </p>
          <p className="text-xs text-slate-500">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  // Standalone unauthenticated pages
  if (route.name === 'landing' && !user) {
    return <LandingPage navigate={navigate} />;
  }
  if (route.name === 'login') {
    return <LoginPage navigate={navigate} />;
  }
  if (route.name === 'register') {
    return <RegisterPage navigate={navigate} />;
  }
  if (route.name === 'forgot-password') {
    return <ForgotPasswordPage navigate={navigate} />;
  }

  // Guard protected routes
  if (!user && PROTECTED_ROUTES.includes(route.name)) {
    return <LoginPage navigate={navigate} />;
  }

  const renderPage = () => {
    switch (route.name) {
      case 'dashboard':
      case 'landing':
        return <DashboardPage navigate={navigate} />;
      case 'feed':
        return <FeedPage navigate={navigate} />;
      case 'explore':
        return <ExplorePage initialQuery={route.param} navigate={navigate} />;
      case 'profile':
        return <ProfilePage targetUid={route.param} navigate={navigate} />;
      case 'communities':
        return <CommunitiesPage navigate={navigate} />;
      case 'community-detail':
        return <CommunityDetailPage communityId={route.param} navigate={navigate} />;
      case 'messages':
        return <MessagesPage initialConvId={route.param} navigate={navigate} />;
      case 'notifications':
        return <NotificationsPage navigate={navigate} />;
      case 'projects':
        return <ProjectsPage navigate={navigate} />;
      case 'project-detail':
        return <ProjectDetailPage projectId={route.param} navigate={navigate} />;
      case 'saved':
        return <SavedPage navigate={navigate} />;
      case 'settings':
        return <SettingsPage navigate={navigate} />;
      case 'admin':
        return <AdminPage navigate={navigate} />;
      case 'help':
        return <HelpPage />;
      case 'privacy':
        return <PrivacyPage />;
      case 'terms':
        return <TermsPage />;
      default:
        return <DashboardPage navigate={navigate} />;
    }
  };

  return (
    <AppShell route={route} navigate={navigate}>
      {renderPage()}
      <OnboardingModal />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <LanguageProvider>
          <AuthProvider>
            <RouterApp />
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
