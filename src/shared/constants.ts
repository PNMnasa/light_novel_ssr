import type {
  AgeRating,
  AuthUser,
  ContentTag,
  StatusInfo,
  StoryStatus,
  UserRole,
} from './types.ts';

export const GENRES = [
  'Action',
  'Adventure',
  'Fantasy',
  'Isekai',
  'Romantic',
  'Music',
  'Dark',
] as const;

export const CLOUD_PROVIDERS = [
  'Google Drive',
  'Mega',
  'MediaFire',
  'OneDrive',
  'Fshare',
  'Khác',
] as const;

export const LICENSE_OPTIONS = [
  'Chưa có bản quyền (Fan Translation)',
  'Bản quyền chính thức (Licensed)',
  'Tác phẩm gốc (Original)',
  'Creative Commons (CC)',
  'Khác',
] as const;

export const STATUS_MAP: Record<StoryStatus, StatusInfo> = {
  ongoing: { text: 'Đang tiến hành', className: 'status-ongoing' },
  completed: { text: 'Hoàn thành', className: 'status-completed' },
  hiatus: { text: 'Tạm ngưng', className: 'status-hiatus' },
};

export const AGE_RATING_LABELS: Record<AgeRating, string> = {
  all: 'Mọi lứa tuổi',
  '13+': '13+',
  '16+': '16+',
  '18+': '18+',
};

export const CONTENT_TAG_LABELS: Record<ContentTag, string> = {
  ai_story: 'Truyện AI',
  ai_translated: 'Dịch bởi AI',
  google_translated: 'Google Dịch',
};

export function getAgeRatingLabel(rating?: AgeRating): string {
  return AGE_RATING_LABELS[rating ?? 'all'] ?? AGE_RATING_LABELS.all;
}

export function getContentTagLabel(tag: ContentTag): string {
  return CONTENT_TAG_LABELS[tag] ?? tag;
}

export function getStatusInfo(status: StoryStatus): StatusInfo {
  return STATUS_MAP[status] ?? STATUS_MAP.ongoing;
}

export interface RoleInfo {
  label: string;
  badgeClass: string;
  canPublish: boolean;
  canModerate: boolean;
  canResetData: boolean;
}

export const ROLE_CONFIG: Record<UserRole, RoleInfo> = {
  admin: {
    label: 'Admin',
    badgeClass: 'badge-admin',
    canPublish: true,
    canModerate: true,
    canResetData: true,
  },
  moderator: {
    label: 'Kiểm duyệt',
    badgeClass: 'badge-moderator',
    canPublish: true,
    canModerate: true,
    canResetData: false,
  },
  translator: {
    label: 'Dịch giả',
    badgeClass: 'badge-translator',
    canPublish: true,
    canModerate: false,
    canResetData: false,
  },
  reader: {
    label: 'Độc giả',
    badgeClass: 'badge-reader',
    canPublish: false,
    canModerate: false,
    canResetData: false,
  },
};

export function getRoleInfo(role?: UserRole): RoleInfo {
  return (role && ROLE_CONFIG[role]) || ROLE_CONFIG.reader;
}

export const SAMPLE_ACCOUNTS: Record<
  string,
  { password: string; role: AuthUser['role']; label: string }
> = {
  admin: { password: 'admin123', role: 'admin', label: 'Admin' },
  mod: { password: 'mod123', role: 'moderator', label: 'Kiểm duyệt' },
  translator: { password: 'trans123', role: 'translator', label: 'Dịch giả' },
};
