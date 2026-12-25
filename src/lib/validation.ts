import { z } from 'zod';

export function isValidId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

export function sanitizeExternalUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function isSafeMediaSrc(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  if (url.startsWith('data:image/jpeg;base64,') || url.startsWith('data:image/webp;base64,') || url.startsWith('data:image/png;base64,')) {
    return true;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const profileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-zA-Z0-9._-]+$/),
  displayName: z.string().trim().min(1).max(80),
  bio: z.string().trim().max(500).optional(),
  location: z.string().trim().max(100).optional(),
  website: z.string().trim().max(300).optional(),
  interests: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  skills: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
});

export const postSchema = z.object({
  content: z.string().trim().min(1).max(3000),
  tags: z.array(z.string().trim().min(1).max(30)).max(6).optional(),
  visibility: z.enum(['public', 'community', 'followers']).default('public'),
});

export const commentSchema = z.object({
  content: z.string().trim().min(1).max(1000),
});

export const communitySchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().min(1).max(1000),
  category: z.string().trim().min(1).max(50),
  visibility: z.enum(['public', 'private']).default('public'),
});

export const projectSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(1).max(4000),
  category: z.string().trim().min(1).max(50),
  technologies: z.array(z.string().trim().min(1).max(32)).max(10).optional(),
  demoUrl: z.string().trim().max(400).optional(),
  repoUrl: z.string().trim().max(400).optional(),
});

export const messageSchema = z.object({
  content: z.string().trim().max(2000),
});

export const reportSchema = z.object({
  reason: z.string().trim().min(1).max(120),
  details: z.string().trim().max(1000).optional(),
});

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 60) || 'community'
  );
}

export function makeDeterministicId(a: string, b: string): string {
  return [a, b].sort().join('_');
}
