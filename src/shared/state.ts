import type { AppData, FilterState, TranslationTeam } from './types.ts';

export function getTeamName(teams: TranslationTeam[], teamId: string): string {
  const team = teams.find((t) => t.id === teamId);
  return team ? team.name : 'Ẩn danh';
}

export function getTeamNames(
  teams: TranslationTeam[],
  teamIds: string[],
): string {
  return teamIds.map((id) => getTeamName(teams, id)).join(' • ');
}

export function isChapterRead(
  data: AppData,
  storyId: number,
  chapterIndex: number,
): boolean {
  const list = data.session.readProgress[storyId];
  return Array.isArray(list) && list.includes(chapterIndex);
}

export function getReadCount(data: AppData, storyId: number): number {
  const list = data.session.readProgress[storyId];
  return Array.isArray(list) ? list.length : 0;
}

export const EMPTY_FILTERS: FilterState = {
  keyword: '',
  genre: 'all',
  status: 'all',
  length: 'all',
  teamId: 'all',
  age: 'all',
  contentTag: 'all',
};

/** Pure story filtering shared by SSR (URL query) and the client (instant filtering). */
export function filterStories(
  data: AppData,
  tab: string,
  filters: FilterState,
): ReturnType<typeof pickStories> {
  return pickStories(data, tab, filters);
}

function pickStories(data: AppData, tab: string, filters: FilterState) {
  const keyword = filters.keyword.trim().toLowerCase();
  return data.stories.filter((story) => {
    const isDraft = Boolean(story.isDraft);
    const matchTab =
      tab === 'drafts'
        ? isDraft
        : !isDraft &&
          (tab === 'home' || data.session.savedIds.includes(story.id));
    const matchKeyword = story.title.toLowerCase().includes(keyword);
    const matchGenre = filters.genre === 'all' || story.genre === filters.genre;
    const matchStatus = filters.status === 'all' || story.status === filters.status;
    const matchLength = filters.length === 'all' || story.length === filters.length;
    const matchTeam =
      filters.teamId === 'all' || story.teamIds.includes(filters.teamId);
    const matchAge =
      filters.age === 'all' || (story.ageRating ?? 'all') === filters.age;
    const matchContentTag =
      filters.contentTag === 'all' ||
      (story.contentTags ?? []).includes(
        filters.contentTag as NonNullable<typeof story.contentTags>[number],
      );
    return (
      matchTab &&
      matchKeyword &&
      matchGenre &&
      matchStatus &&
      matchLength &&
      matchTeam &&
      matchAge &&
      matchContentTag
    );
  });
}
