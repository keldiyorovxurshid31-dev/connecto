import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { updateUserProfile } from '../services/firestoreService';
import { splitCsvTags } from '../lib/formatters';
import { Modal } from './SharedUI';
import type { Language } from '../types/models';

export function OnboardingModal() {
  const { user, profile, refreshProfile, updatePreferences } = useAuth();
  const { language, setLanguage, t } = useLanguage();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [location, setLocation] = useState(profile?.location || '');
  const [interests, setInterests] = useState((profile?.interests || []).join(', '));
  const [skills, setSkills] = useState((profile?.skills || []).join(', '));
  const [saving, setSaving] = useState(false);

  if (!user || !profile || profile.onboarded) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateUserProfile(user.uid, {
        displayName: displayName.trim() || profile.displayName,
        username:
          username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') || profile.username,
        bio: bio.trim(),
        location: location.trim(),
        interests: splitCsvTags(interests, 10),
        skills: splitCsvTags(skills, 10),
        onboarded: true,
      });
      await updatePreferences({ language });
      await refreshProfile();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={() => {}} title={t.auth.onboardingTitle}>
      <p className="text-sm text-slate-600 dark:text-slate-400 mb-5">{t.auth.onboardingSub}</p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-2">
          {(['uz', 'ru', 'en'] as Language[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLanguage(lang)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium uppercase border cursor-pointer ${
                language === lang
                  ? 'border-blue-600 bg-blue-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.auth.fullName}
            </label>
            <input
              required
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              {t.auth.username}
            </label>
            <input
              required
              maxLength={40}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            {t.profile.bio} ({t.common.optional})
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            {t.profile.location} ({t.common.optional})
          </label>
          <input
            maxLength={100}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            {t.auth.interestsHint}
          </label>
          <input
            value={interests}
            onChange={(e) => setInterests(e.target.value)}
            placeholder="Design, AI, Startups"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            {t.auth.skillsHint}
          </label>
          <input
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="TypeScript, Product, Figma"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? t.common.saving : t.auth.completeSetup}
        </button>
      </form>
    </Modal>
  );
}
