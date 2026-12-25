import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { submitReport } from '../services/firestoreService';

export function HelpPage() {
  const { profile } = useAuth();
  const { t } = useLanguage();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const faqs = [
    { q: t.help.faq1Q, a: t.help.faq1A },
    { q: t.help.faq2Q, a: t.help.faq2A },
    { q: t.help.faq3Q, a: t.help.faq3A },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !subject.trim()) return;
    await submitReport({
      reporter: profile,
      targetType: 'support',
      targetId: 'support_desk',
      reason: subject.trim(),
      details: message.trim(),
    });
    setSubject('');
    setMessage('');
    setSent(true);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          {t.help.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.help.subtitle}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] divide-y divide-slate-100 dark:divide-slate-800">
        {faqs.map((item, idx) => (
          <div key={idx} className="p-5">
            <button
              onClick={() => setOpenIdx(openIdx === idx ? null : idx)}
              className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
            >
              <span className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                {item.q}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  openIdx === idx ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openIdx === idx && (
              <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.a}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          {t.help.contactTitle}
        </h2>
        {sent ? (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-sm text-emerald-700 dark:text-emerald-300">
            {t.help.sentSuccess}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={t.help.subject}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={t.help.message}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!profile}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
            >
              {t.common.send}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function PrivacyPage() {
  const { t } = useLanguage();
  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-fade-in">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
        {t.legal.privacyTitle}
      </h1>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6 sm:p-8 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {t.legal.privacyBody.map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>
    </div>
  );
}

export function TermsPage() {
  const { t } = useLanguage();
  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-fade-in">
      <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
        {t.legal.termsTitle}
      </h1>
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6 sm:p-8 space-y-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
        {t.legal.termsBody.map((para, idx) => (
          <p key={idx}>{para}</p>
        ))}
      </div>
    </div>
  );
}
