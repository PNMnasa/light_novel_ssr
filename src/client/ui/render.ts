import { getRoleInfo } from '../../shared/constants.ts';
import { buildAppPath } from '../../shared/routing.ts';
import {
  renderStoryCard,
  renderStoryGrid,
  renderTeamFilterOptions,
  renderTeamsGrid,
  renderUserInfo,
} from '../../shared/views.ts';
import {
  EMPTY_FILTERS,
  filterStories as filterStoriesPure,
} from '../../shared/state.ts';
import type { FilterState, Story, TabId } from '../../shared/types.ts';
import { persist } from '../api.ts';
import { findById, getById } from '../utils/dom.ts';
import { getBasePath, state, viewData } from '../state.ts';

export function syncTeamInputs(): void {
  const filterSelect = getById<HTMLSelectElement>('team-filter');
  const currentVal = filterSelect.value || 'all';
  filterSelect.innerHTML = renderTeamFilterOptions(viewData(), currentVal);
  filterSelect.value = currentVal;
}

export function renderStories(list?: Story[]): void {
  const grid = getById('story-grid');
  getById('saved-count').innerText = String(state.savedIds.length);
  const draftsCount = findById('drafts-count');
  if (draftsCount) {
    draftsCount.innerText = String(state.stories.filter((s) => s.isDraft).length);
  }

  if (list) {
    grid.innerHTML =
      list.length === 0
        ? '<p class="empty-message">Không tìm thấy truyện phù hợp.</p>'
        : list.map((story) => renderStoryCard(viewData(), story)).join('');
    return;
  }
  grid.innerHTML = renderStoryGrid(viewData(), state.currentTab);
}

export function renderTeams(): void {
  getById('teams-grid').innerHTML = renderTeamsGrid(viewData());
}

export function readFilters(): FilterState {
  return {
    keyword: getById<HTMLInputElement>('search').value,
    genre: getById<HTMLSelectElement>('genre').value,
    status: getById<HTMLSelectElement>('status-filter').value,
    length: getById<HTMLSelectElement>('length').value,
    teamId: getById<HTMLSelectElement>('team-filter').value,
    age: getById<HTMLSelectElement>('age-filter').value,
    contentTag: getById<HTMLSelectElement>('content-tag-filter').value,
  };
}

/** Write all active filters into the URL query string. */
export function applyFilterParams(url: URL, filters: FilterState): void {
  const params: Array<[string, string, string]> = [
    ['q', filters.keyword.trim(), EMPTY_FILTERS.keyword],
    ['genre', filters.genre, EMPTY_FILTERS.genre],
    ['status', filters.status, EMPTY_FILTERS.status],
    ['length', filters.length, EMPTY_FILTERS.length],
    ['team', filters.teamId, EMPTY_FILTERS.teamId],
    ['age', filters.age, EMPTY_FILTERS.age],
    ['tag', filters.contentTag, EMPTY_FILTERS.contentTag],
  ];
  for (const [key, value, defaultValue] of params) {
    if (value && value !== defaultValue) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
}

export function syncFiltersToQuery(filters: FilterState, push = false): void {
  const url = new URL(window.location.href);
  applyFilterParams(url, filters);
  if (url.href === window.location.href) return;
  if (push) history.pushState({ ...history.state, filters }, '', url);
  else history.replaceState(history.state, '', url);
}

export function filterStories(): void {
  renderStories(
    filterStoriesPure(viewData(), state.currentTab, readFilters()),
  );
}

export function applyFiltersToInputs(filters: FilterState): void {
  getById<HTMLInputElement>('search').value = filters.keyword;
  getById<HTMLSelectElement>('genre').value = filters.genre;
  getById<HTMLSelectElement>('status-filter').value = filters.status;
  getById<HTMLSelectElement>('length').value = filters.length;
  getById<HTMLSelectElement>('team-filter').value = filters.teamId;
  getById<HTMLSelectElement>('age-filter').value = filters.age;
  getById<HTMLSelectElement>('content-tag-filter').value =
    filters.contentTag;
}

export function resetFilters(): void {
  applyFiltersToInputs(EMPTY_FILTERS);
  filterStories();
}

export function renderAuthUI(): void {
  const user = state.currentUser;
  const roleInfo = getRoleInfo(user?.role);
  const loggedIn = user !== null;
  const loginBtn = getById('btn-open-auth');
  const userInfoItem = getById('user-info-item');
  const logoutBtn = findById('btn-logout');

  if (user) {
    loginBtn.classList.add('hidden');
    userInfoItem.classList.remove('hidden');
    logoutBtn?.classList.remove('hidden');
    userInfoItem.innerHTML = renderUserInfo(viewData());
  } else {
    loginBtn.classList.remove('hidden');
    userInfoItem.classList.add('hidden');
    logoutBtn?.classList.add('hidden');
    userInfoItem.innerHTML = '';
  }

  findById('tab-drafts')?.classList.toggle('hidden', !roleInfo.canPublish);
  findById('tab-admin')?.classList.toggle('hidden', !roleInfo.canModerate);
  findById('btn-open-create-story')?.classList.toggle(
    'hidden',
    !(loggedIn && roleInfo.canPublish),
  );
  findById('btn-open-add-chapter')?.classList.toggle(
    'hidden',
    !(loggedIn && roleInfo.canPublish),
  );
  findById('btn-open-create-team')?.classList.toggle(
    'hidden',
    !(loggedIn && roleInfo.canPublish),
  );
  findById('btn-admin-reset-data')?.classList.toggle(
    'hidden',
    !(loggedIn && roleInfo.canResetData),
  );
}

function updateUrlForTab(tab: TabId): void {
  const url = new URL(window.location.href);
  url.pathname = buildAppPath(tab === 'home' ? '/' : `/${tab}`, getBasePath());
  const filters = readFilters();
  applyFilterParams(url, filters);
  history.pushState({ tab, filters }, '', url);
}

/** Hook installed by the optional admin module so the core bundle stays small. */
let adminRenderer: (() => void) | null = null;
export function setAdminRenderer(renderer: () => void): void {
  adminRenderer = renderer;
}

export function switchTab(tab: TabId, pushHistory = true): void {
  if (tab === 'admin' && !getRoleInfo(state.currentUser?.role).canModerate) {
    alert(
      'Bạn cần đăng nhập với quyền Admin hoặc Kiểm duyệt để truy cập mục này!',
    );
    return;
  }
  if (tab === 'drafts' && !getRoleInfo(state.currentUser?.role).canPublish) {
    alert('Bạn cần đăng nhập với quyền Dịch giả trở lên để xem bản nháp!');
    return;
  }

  state.currentTab = tab;
  document
    .querySelectorAll('#nav li')
    .forEach((li) => li.classList.remove('active'));

  const filterBar = getById('filter-bar');
  const storiesSection = getById('stories-section');
  const teamsSection = getById('teams-section');
  const adminSection = findById('admin-section');
  const readerSection = getById('reader-section');

  filterBar.classList.add('hidden');
  storiesSection.classList.add('hidden');
  teamsSection.classList.add('hidden');
  adminSection?.classList.add('hidden');
  readerSection.classList.add('hidden');
  state.activeStory = null;
  state.activeNoteParagraphIndex = null;

  if (pushHistory) updateUrlForTab(tab);

  if (tab === 'teams') {
    getById('tab-teams').classList.add('active');
    teamsSection.classList.remove('hidden');
    renderTeams();
    return;
  }
  if (tab === 'admin') {
    findById('tab-admin')?.classList.add('active');
    adminSection?.classList.remove('hidden');
    adminRenderer?.();
    return;
  }

  filterBar.classList.remove('hidden');
  storiesSection.classList.remove('hidden');

  if (tab === 'home') {
    getById('tab-home').classList.add('active');
    getById('list-title').innerText = 'Danh sách truyện';
  } else if (tab === 'drafts') {
    findById('tab-drafts')?.classList.add('active');
    getById('list-title').innerText = 'Bản nháp đã lưu';
  } else {
    getById('tab-local').classList.add('active');
    getById('list-title').innerText = 'Tủ truyện đã lưu (Local)';
  }
  filterStories();
}

export function filterByTeam(teamId: string): void {
  switchTab('home');
  resetFilters();
  getById<HTMLSelectElement>('team-filter').value = teamId;
  filterStories();
  syncFiltersToQuery(readFilters(), true);
}

export function toggleSave(id: number): void {
  state.savedIds = state.savedIds.includes(id)
    ? state.savedIds.filter((i) => i !== id)
    : [...state.savedIds, id];
  void persist();
  renderStories(
    filterStoriesPure(viewData(), state.currentTab, readFilters()),
  );
  getById('saved-count').innerText = String(state.savedIds.length);
}
