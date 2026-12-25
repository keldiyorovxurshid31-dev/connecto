import { ArrowRight, Globe, Moon, Sun } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { useTheme } from '../contexts/ThemeContext';
import { GENERATED_ASSETS, type Language, type RouteName } from '../types/models';
import { SafeImage } from '../components/SharedUI';

export function LandingPage({
  navigate,
}: {
  navigate: (name: RouteName, param?: string) => void;
}) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#0B0F17]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1200px] mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          <button
            onClick={() => navigate('landing')}
            className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            CONNECTO
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a
              href="#features"
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              {t.nav.features}
            </a>
            <button
              onClick={() => navigate('communities')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.communities}
            </button>
            <button
              onClick={() => navigate('projects')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.projects}
            </button>
            <button
              onClick={() => navigate('help')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.help}
            </button>
          </nav>

          <button
            onClick={() => navigate('login')}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium hover:bg-slate-800 dark:hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.nav.signIn}
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 lg:pt-16 lg:pb-24">
          <div className="flex items-center justify-between flex-wrap gap-4 mb-10">
            <p className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400">
              {t.landing.heroEyebrow} · {t.tagline}
            </p>
            <div className="flex items-center gap-2">
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-0.5">
                <Globe className="w-3.5 h-3.5 text-slate-400 mx-2" />
                {(['uz', 'ru', 'en'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => setLanguage(lang)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md uppercase transition-colors cursor-pointer ${
                      language === lang
                        ? 'bg-slate-900 text-white dark:bg-blue-600 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label={theme === 'dark' ? t.common.lightMode : t.common.darkMode}
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <h1
                className="font-display font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08]"
                style={{ fontSize: 'clamp(2.2rem, 4vw, 3.5rem)', textWrap: 'balance' }}
              >
                {t.landing.heroTitle}
              </h1>
              <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl">
                {t.landing.heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => navigate('register')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t.landing.ctaStart}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => navigate('projects')}
                  className="px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131926] text-slate-900 dark:text-slate-100 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.landing.ctaExplore}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="w-full rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-900 aspect-[16/10] lg:aspect-auto lg:h-full">
                <SafeImage
                  src={GENERATED_ASSETS.heroWorkspace}
                  alt="CONNECTO community workspace"
                  className="w-full h-full object-cover"
                  fallbackTitle="CONNECTO"
                />
              </div>
            </div>
          </div>

          {/* Proof Row */}
          <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 grid sm:grid-cols-3 gap-6 text-sm">
            <div>
              <p className="font-display font-semibold text-slate-900 dark:text-white">
                {t.landing.proofMembers}
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                Firestore · Auth · Roles
              </p>
            </div>
            <div>
              <p className="font-display font-semibold text-slate-900 dark:text-white">
                {t.landing.proofLang}
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                O&apos;zbek · Русский · English
              </p>
            </div>
            <div>
              <p className="font-display font-semibold text-slate-900 dark:text-white">
                {t.landing.proofRealtime}
              </p>
              <p className="mt-1 text-slate-600 dark:text-slate-400">
                1:1 Chat · Alerts · Feed
              </p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Section */}
        <section id="features" className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101622] py-16 lg:py-20">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-10">
              {t.landing.sectionFeaturesTitle}
            </h2>
            <div className="grid md:grid-cols-2 gap-px bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {[
                { title: t.landing.feat1Title, desc: t.landing.feat1Desc },
                { title: t.landing.feat2Title, desc: t.landing.feat2Desc },
                { title: t.landing.feat3Title, desc: t.landing.feat3Desc },
                { title: t.landing.feat4Title, desc: t.landing.feat4Desc },
              ].map((item) => (
                <div key={item.title} className="bg-white dark:bg-[#131926] p-8">
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Visual Showcase Section */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
          <div className="flex items-end justify-between mb-8 gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.landing.showcaseTitle}
            </h2>
            <button
              onClick={() => navigate('projects')}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.common.viewAll}
            </button>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <button
              onClick={() => navigate('communities')}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                <SafeImage
                  src={GENERATED_ASSETS.engineeringCover}
                  alt="Engineering community"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.nav.communities} · {t.common.public}
                </p>
                <h3 className="mt-1 font-display font-semibold text-slate-900 dark:text-white">
                  Tashkent Builders
                </h3>
              </div>
            </button>

            <button
              onClick={() => navigate('projects')}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                <SafeImage
                  src={GENERATED_ASSETS.projectFintech}
                  alt="PayLedger Analytics"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.nav.projects} · Fintech
                </p>
                <h3 className="mt-1 font-display font-semibold text-slate-900 dark:text-white">
                  PayLedger Analytics
                </h3>
              </div>
            </button>

            <button
              onClick={() => navigate('projects')}
              className="group text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="aspect-[16/10] overflow-hidden bg-slate-100 dark:bg-slate-800">
                <SafeImage
                  src={GENERATED_ASSETS.projectMobile}
                  alt="Connecto Mobile Concept"
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                />
              </div>
              <div className="p-5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.nav.projects} · Mobile
                </p>
                <h3 className="mt-1 font-display font-semibold text-slate-900 dark:text-white">
                  Connecto Mobile Concept
                </h3>
              </div>
            </button>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101622] py-16">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              {t.landing.readyTitle}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
              {t.landing.readySub}
            </p>
            <button
              onClick={() => navigate('register')}
              className="mt-7 inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <span>{t.landing.ctaStart}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <p>
            © 2026 CONNECTO · {t.tagline} · {t.landing.footerNote}
          </p>
          <div className="flex items-center gap-5">
            <button onClick={() => navigate('help')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              {t.nav.help}
            </button>
            <button onClick={() => navigate('privacy')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              {t.nav.privacy}
            </button>
            <button onClick={() => navigate('terms')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              {t.nav.terms}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
