export type StoryStatus = 'ongoing' | 'completed' | 'hiatus';

export type StoryLength = 'short' | 'medium' | 'long';

export type CollabType = 'solo' | 'coop';

export type TabId = 'home' | 'teams' | 'local' | 'drafts' | 'admin' | 'reader';

export type AgeRating = 'all' | '13+' | '16+' | '18+';

export type ContentTag = 'ai_story' | 'ai_translated' | 'google_translated';

export type UserRole = 'admin' | 'moderator' | 'translator' | 'reader';

export interface AuthUser {
  username: string;
  role: UserRole;
}

export interface ParagraphNote {
  id: string;
  storyId: number;
  chapterIndex: number;
  paragraphIndex: number;
  content: string;
  createdAt: string;
}

export type ReadProgressMap = Record<number, number[]>;

export type ReaderTheme = 'dark' | 'sepia' | 'light';

export type ScheduledActionType = 'publish_story' | 'delete_story';

export interface ScheduledTask {
  id: string;
  action: ScheduledActionType;
  scheduledAt: string;
  executed: boolean;
  executedAt?: string;
  storyPayload?: Omit<Story, 'id'>;
  targetStoryId?: number;
  targetStoryTitle?: string;
}

export type Genre =
  | 'Action'
  | 'Adventure'
  | 'Fantasy'
  | 'Isekai'
  | 'Romantic'
  | 'Music'
  | 'Dark';

export interface TranslationTeam {
  id: string;
  name: string;
  short: string;
  founded: string;
  desc: string;
}

export interface Chapter {
  title: string;
  teamId: string;
  content: string;
}

export interface BackupLink {
  id: string;
  provider: string;
  url: string;
  label?: string;
}

export interface Story {
  id: number;
  title: string;
  genre: Genre | string;
  length: StoryLength;
  status: StoryStatus;
  collabType: CollabType;
  teamIds: string[];
  desc: string;
  chapters: Chapter[];
  backupLinks?: BackupLink[];
  isDraft?: boolean;
  ageRating?: AgeRating;
  contentTags?: ContentTag[];
  author?: string;
  ebookUrl?: string;
  license?: string;
}

export interface StatusInfo {
  text: string;
  className: string;
}

export interface FilterState {
  keyword: string;
  genre: string;
  status: string;
  length: string;
  teamId: string;
  age: string;
  contentTag: string;
}

/** Per-browser state that follows the visitor across SSR requests via a cookie session. */
export interface SessionData {
  currentUser: AuthUser | null;
  savedIds: number[];
  readProgress: ReadProgressMap;
  notes: ParagraphNote[];
  readerFontSize: number;
  readerTheme: ReaderTheme;
}

/** Everything the server needs to render a page, and the client needs to hydrate. */
export interface AppData {
  translationTeams: TranslationTeam[];
  stories: Story[];
  scheduledTasks: ScheduledTask[];
  session: SessionData;
}

/** Ephemeral UI state derived from the URL; not persisted in the database. */
export interface ViewUi {
  tab: TabId;
  activeStoryId: number | null;
  activeChapterIndex: number;
  /** Filters parsed from the URL query string and rendered by SSR. */
  filters: FilterState;
}

export interface Database {
  teams: TranslationTeam[];
  stories: Story[];
  scheduledTasks: ScheduledTask[];
  sessions: Record<string, SessionData>;
}

export function createDefaultSession(): SessionData {
  return {
    currentUser: null,
    savedIds: [],
    readProgress: {},
    notes: [],
    readerFontSize: 17,
    readerTheme: 'dark',
  };
}
