import { EMPTY_FILTERS } from './state.ts';
import type { FilterState, TabId, ViewUi } from './types.ts';

export function parseFilters(searchParams: URLSearchParams): FilterState {
  return {
    keyword: searchParams.get('q') ?? EMPTY_FILTERS.keyword,
    genre: searchParams.get('genre') ?? EMPTY_FILTERS.genre,
    status: searchParams.get('status') ?? EMPTY_FILTERS.status,
    length: searchParams.get('length') ?? EMPTY_FILTERS.length,
    teamId: searchParams.get('team') ?? EMPTY_FILTERS.teamId,
    age: searchParams.get('age') ?? EMPTY_FILTERS.age,
    contentTag: searchParams.get('tag') ?? EMPTY_FILTERS.contentTag,
  };
}

export function normalizeBasePath(basePath = '/'): string {
  if (!basePath || basePath === './') return '/';
  const withLeading = basePath.startsWith('/') ? basePath : `/${basePath}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

export function stripBasePath(pathname: string, basePath = '/'): string {
  const base = normalizeBasePath(basePath);
  if (base !== '/' && pathname.startsWith(base)) {
    return `/${pathname.slice(base.length)}`;
  }
  const baseNoTrail = base.slice(0, -1);
  if (baseNoTrail && pathname === baseNoTrail) {
    return '/';
  }
  return pathname || '/';
}

export function buildAppPath(routePath: string, basePath = '/'): string {
  const base = normalizeBasePath(basePath);
  const cleanRoute = routePath.replace(/^\/+/, '');
  return cleanRoute ? `${base}${cleanRoute}` : base;
}

export function parseUi(
  pathname: string,
  searchParams: URLSearchParams,
  basePath = '/',
): ViewUi {
  const relativePath = stripBasePath(pathname, basePath);
  const docMatch = relativePath.match(/^\/doc\/(\d+)\/?$/);
  if (docMatch) {
    return {
      tab: 'reader',
      activeStoryId: Number(docMatch[1]),
      activeChapterIndex: Math.max(0, Number(searchParams.get('ch') ?? 0) || 0),
      filters: { ...EMPTY_FILTERS },
    };
  }
  const rawTab = relativePath.replace(/^\/+|\/+$/g, '');
  const allowed: TabId[] = ['home', 'teams', 'local', 'drafts', 'admin'];
  const tab: TabId = allowed.includes(rawTab as TabId)
    ? (rawTab as TabId)
    : 'home';
  return {
    tab,
    activeStoryId: null,
    activeChapterIndex: 0,
    filters: parseFilters(searchParams),
  };
}
