import type { Timestamp } from 'firebase/firestore';
import type { Language } from '../types/models';
import { getTranslations } from '../i18n/translations';

export function formatRelativeTime(
  ts: Timestamp | null | undefined,
  lang: Language,
): string {
  const t = getTranslations(lang);
  if (!ts || typeof ts.toMillis !== 'function') return t.common.justNow;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts.toMillis()) / 1000));
  if (diffSec < 60) return t.common.justNow;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ${t.common.minAgo}`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ${t.common.hourAgo}`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 14) return `${diffDay} ${t.common.dayAgo}`;
  return new Date(ts.toMillis()).toLocaleDateString(
    lang === 'uz' ? 'uz-UZ' : lang === 'ru' ? 'ru-RU' : 'en-US',
    { month: 'short', day: 'numeric', year: 'numeric' },
  );
}

export function getInitials(name?: string): string {
  if (!name) return 'C';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function splitCsvTags(input: string, max = 10): string[] {
  return Array.from(
    new Set(
      input
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.length <= 32),
    ),
  ).slice(0, max);
}
