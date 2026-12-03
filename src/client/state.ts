import { getRoleInfo } from '../shared/constants.ts';
import { parseUi } from '../shared/routing.ts';
import { EMPTY_FILTERS } from '../shared/state.ts';
import type {
  AppData,
  AuthUser,
  FilterState,
  ParagraphNote,
  ReadProgressMap,
  ReaderTheme,
  ScheduledTask,
  Story,
  TabId,
  TranslationTeam,
  ViewUi,
} from '../shared/types.ts';
import { getLocalAppData } from './localStore.ts';

export interface ClientState {
  translationTeams: TranslationTeam[];
  stories: Story[];
  scheduledTasks: ScheduledTask[];
  currentUser: AuthUser | null;
  savedIds: number[];
  readProgress: ReadProgressMap;
  notes: ParagraphNote[];
  readerFontSize: number;
  readerTheme: ReaderTheme;
  currentTab: TabId;
  activeStory: Story | null;
  activeChapterIndex: number;
  activeNoteParagraphIndex: number | null;
}

interface SsrPayload {
  data: AppData;
  ui: ViewUi;
}

function readSsrPayload(): SsrPayload | null {
  const element = document.getElementById('__SSR_DATA__');
  if (!element?.textContent) return null;
  return JSON.parse(element.textContent) as SsrPayload;
}

export function getBasePath(): string {
  return isStaticMode ? import.meta.env.BASE_URL || '/' : '/';
}

export function resolveUiFromLocation(data: AppData): ViewUi {
  const ui = parseUi(
    window.location.pathname,
    new URLSearchParams(window.location.search),
    getBasePath(),
  );
  const role = getRoleInfo(data.session.currentUser?.role);
  if (ui.tab === 'admin' && !role.canModerate) ui.tab = 'home';
  if (ui.tab === 'drafts' && !role.canPublish) ui.tab = 'home';
  if (
    ui.tab === 'reader' &&
    !data.stories.some((s) => s.id === ui.activeStoryId)
  ) {
    ui.tab = 'home';
    ui.activeStoryId = null;
  }
  return ui;
}

const ssrPayload = readSsrPayload();
export const isStaticMode = ssrPayload === null;

const data: AppData = ssrPayload ? ssrPayload.data : getLocalAppData();
const ui: ViewUi = ssrPayload ? ssrPayload.ui : resolveUiFromLocation(data);

/** Filters parsed from the URL query by the server and embedded in SSR data. */
export const initialFilters: FilterState = ui.filters ?? { ...EMPTY_FILTERS };

export const state: ClientState = {
  translationTeams: data.translationTeams,
  stories: data.stories,
  scheduledTasks: data.scheduledTasks,
  currentUser: data.session.currentUser,
  savedIds: data.session.savedIds,
  readProgress: data.session.readProgress,
  notes: data.session.notes,
  readerFontSize: data.session.readerFontSize,
  readerTheme: data.session.readerTheme,
  currentTab: ui.tab === 'reader' ? 'home' : ui.tab,
  activeStory:
    ui.tab === 'reader'
      ? data.stories.find((s) => s.id === ui.activeStoryId) ?? null
      : null,
  activeChapterIndex: ui.activeChapterIndex,
  activeNoteParagraphIndex: null,
};

/** Project the flat client state back into the AppData shape shared views expect. */
export function viewData(): AppData {
  return {
    translationTeams: state.translationTeams,
    stories: state.stories,
    scheduledTasks: state.scheduledTasks,
    session: {
      currentUser: state.currentUser,
      savedIds: state.savedIds,
      readProgress: state.readProgress,
      notes: state.notes,
      readerFontSize: state.readerFontSize,
      readerTheme: state.readerTheme,
    },
  };
}

/** Replace server-owned data after a successful API round trip. */
export function applyServerData(data: AppData): void {
  const activeId = state.activeStory?.id;
  state.translationTeams = data.translationTeams;
  state.stories = data.stories;
  state.scheduledTasks = data.scheduledTasks;
  state.currentUser = data.session.currentUser;
  state.savedIds = data.session.savedIds;
  state.readProgress = data.session.readProgress;
  state.notes = data.session.notes;
  state.readerFontSize = data.session.readerFontSize;
  state.readerTheme = data.session.readerTheme;
  state.activeStory = activeId
    ? data.stories.find((s) => s.id === activeId) ?? null
    : null;
}

export function getTeamName(teamId: string): string {
  const team = state.translationTeams.find((t) => t.id === teamId);
  return team ? team.name : 'Ẩn danh';
}
