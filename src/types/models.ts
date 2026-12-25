import type { Timestamp } from 'firebase/firestore';

export type Language = 'uz' | 'ru' | 'en';
export type ThemeMode = 'light' | 'dark';

export type CommunityRole = 'owner' | 'admin' | 'moderator' | 'member';
export type NotificationType =
  | 'follow'
  | 'like'
  | 'comment'
  | 'reply'
  | 'invite'
  | 'message'
  | 'community';

export interface UserProfile {
  uid: string;
  username: string;
  displayName: string;
  bio?: string;
  location?: string;
  website?: string;
  avatarUrl?: string;
  coverUrl?: string;
  interests?: string[];
  skills?: string[];
  isPrivate: boolean;
  showOnlineStatus: boolean;
  isSuspended: boolean;
  followersCount?: number;
  followingCount?: number;
  postsCount?: number;
  projectsCount?: number;
  onboarded: boolean;
  lastActiveAt?: Timestamp | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PrivateUserData {
  uid: string;
  email: string;
  language: Language;
  theme: ThemeMode;
  notifyFollow?: boolean;
  notifyLike?: boolean;
  notifyComment?: boolean;
  notifyMessage?: boolean;
  notifyCommunity?: boolean;
  recentSearches?: string[];
  updatedAt?: Timestamp | null;
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  content: string;
  imageUrls?: string[];
  communityId?: string;
  communityName?: string;
  projectRefId?: string;
  projectRefTitle?: string;
  tags?: string[];
  visibility: 'public' | 'community' | 'followers';
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommentItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  content: string;
  parentId?: string;
  createdAt?: Timestamp | null;
}

export interface Community {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  visibility: 'public' | 'private';
  coverUrl?: string;
  ownerId: string;
  ownerName: string;
  membersCount: number;
  postsCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CommunityMember {
  userId: string;
  displayName: string;
  username: string;
  avatarUrl?: string;
  role: CommunityRole;
  joinedAt?: Timestamp | null;
}

export interface Conversation {
  id: string;
  participantIds: string[];
  participantNames?: Record<string, string>;
  participantAvatars?: Record<string, string>;
  lastMessage: string;
  lastSenderId: string;
  lastMessageAt?: Timestamp | null;
  unreadBy?: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface MessageItem {
  id: string;
  senderId: string;
  content: string;
  imageUrl?: string;
  readBy: string[];
  createdAt?: Timestamp | null;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorName: string;
  actorAvatar?: string;
  type: NotificationType;
  entityId?: string;
  entityType?: string;
  text: string;
  isRead: boolean;
  createdAt?: Timestamp | null;
}

export interface ProjectItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatar?: string;
  title: string;
  description: string;
  category: string;
  technologies?: string[];
  screenshotUrls?: string[];
  demoUrl?: string;
  repoUrl?: string;
  likesCount: number;
  commentsCount: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterName?: string;
  targetType: 'post' | 'project' | 'user' | 'community' | 'message' | 'support';
  targetId: string;
  reason: string;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type RouteName =
  | 'landing'
  | 'login'
  | 'register'
  | 'forgot-password'
  | 'dashboard'
  | 'feed'
  | 'explore'
  | 'profile'
  | 'communities'
  | 'community-detail'
  | 'messages'
  | 'notifications'
  | 'projects'
  | 'project-detail'
  | 'saved'
  | 'settings'
  | 'help'
  | 'admin'
  | 'privacy'
  | 'terms';

export interface RouteState {
  name: RouteName;
  param?: string;
}

export const GENERATED_ASSETS = {
  heroWorkspace: '/src/assets/images/hero_community_workspace_1798190284617.jpg',
  designCover: '/src/assets/images/community_design_cover_1798190285653.jpg',
  engineeringCover: '/src/assets/images/community_engineering_cover_1798190283932.jpg',
  projectFintech: '/src/assets/images/project_fintech_preview_1798190283805.jpg',
  projectMobile: '/src/assets/images/project_mobile_preview_1798190283931.jpg',
};
