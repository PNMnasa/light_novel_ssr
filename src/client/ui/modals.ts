import {
  getRoleInfo,
  LICENSE_OPTIONS,
} from '../../shared/constants.ts';
import { parseBatchChapters } from '../../shared/chapters.ts';
import { escapeHtml, isSafeHttpUrl } from '../../shared/html.ts';
import {
  renderTargetStoryOptions,
  renderTeamCheckboxes,
} from '../../shared/views.ts';
import type {
  AgeRating,
  CollabType,
  ContentTag,
  ScheduledTask,
  Story,
  StoryLength,
  StoryStatus,
} from '../../shared/types.ts';
import {
  applyServerData,
  state,
  viewData,
} from '../state.ts';
import {
  loginRequest,
  logoutRequest,
  persist,
} from '../api.ts';
import { getById } from '../utils/dom.ts';
import {
  filterStories,
  renderAuthUI,
  renderTeams,
  switchTab,
  syncTeamInputs,
} from './render.ts';
import { updateStoryTeamsInModal } from './publish.ts';

export function openModal(id: string): void {
  getById(id).classList.add('open');
}

export function closeModal(id: string): void {
  getById(id).classList.remove('open');
}

export function openAuthModal(title: string): void {
  getById('auth-title').innerText = title;
  openModal('auth-modal');
}

export async function handleLogin(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const form = e.currentTarget as HTMLFormElement;
  const username = getById<HTMLInputElement>('auth-username').value.trim();
  const password = getById<HTMLInputElement>('auth-password').value;
  if (!username || !password) return;

  try {
    applyServerData(await loginRequest(username, password));
    renderAuthUI();
    form.reset();
    closeModal('auth-modal');
  } catch (error) {
    alert(error instanceof Error ? error.message : 'Đăng nhập thất bại.');
  }
}

export async function handleLogout(): Promise<void> {
  try {
    applyServerData(await logoutRequest());
    renderAuthUI();
    if (state.currentTab === 'admin' || state.currentTab === 'drafts') {
      switchTab('home');
    } else {
      filterStories();
    }
  } catch (error) {
    alert(error instanceof Error ? error.message : 'Đăng xuất thất bại.');
  }
}

export function openAddChapterModal(): void {
  getById<HTMLSelectElement>('target-story-select').innerHTML =
    renderTargetStoryOptions(viewData());
  updateStoryTeamsInModal();
  openModal('add-chapter-modal');
}

export async function handleCreateTeam(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  if (!getRoleInfo(state.currentUser?.role).canPublish) return;
  const form = e.currentTarget as HTMLFormElement;
  const name = getById<HTMLInputElement>('new-team-name').value.trim();
  const short = getById<HTMLInputElement>('new-team-short')
    .value.trim()
    .toUpperCase();
  const founded = getById<HTMLInputElement>('new-team-year').value.trim();
  const desc =
    getById<HTMLTextAreaElement>('new-team-desc').value.trim() ||
    'Nhóm dịch thành viên mới.';

  state.translationTeams.push({
    id: 't' + Date.now(),
    name,
    short,
    founded,
    desc,
  });

  await persist();
  syncTeamInputs();
  renderTeams();
  form.reset();
  closeModal('create-team-modal');
  alert(`Đã tạo nhóm dịch "${name}" thành công!`);
}

async function submitCreateStory(
  form: HTMLFormElement,
  isDraft: boolean,
): Promise<void> {
  if (!getRoleInfo(state.currentUser?.role).canPublish) return;
  const checkedBoxes = document.querySelectorAll<HTMLInputElement>(
    'input[name="storyTeams"]:checked',
  );
  const selectedTeamIds = Array.from(checkedBoxes).map((cb) => cb.value);
  const primaryTeamId = selectedTeamIds[0];
  if (!primaryTeamId) {
    alert('Vui lòng chọn ít nhất 1 nhóm dịch!');
    return;
  }

  const title = getById<HTMLInputElement>('new-story-title').value.trim();
  const author =
    getById<HTMLInputElement>('new-story-author').value.trim() ||
    'Đang cập nhật';
  const ebookUrl = getById<HTMLInputElement>('new-story-ebook-url').value.trim();
  const license = getById<HTMLSelectElement>('new-story-license').value;
  if (ebookUrl && !isSafeHttpUrl(ebookUrl)) {
    alert(
      'Link bản điện tử không hợp lệ! Vui lòng bắt đầu bằng http:// hoặc https://',
    );
    return;
  }

  const genre = getById<HTMLSelectElement>('new-story-genre').value;
  const status = getById<HTMLSelectElement>('new-story-status')
    .value as StoryStatus;
  const length = getById<HTMLSelectElement>('new-story-length')
    .value as StoryLength;
  const collabType = getById<HTMLSelectElement>('new-story-collab')
    .value as CollabType;
  const ageRating = getById<HTMLSelectElement>('new-story-age')
    .value as AgeRating;
  const contentTags = Array.from(
    document.querySelectorAll<HTMLInputElement>(
      'input[name="storyContentTags"]:checked',
    ),
  ).map((cb) => cb.value as ContentTag);
  const desc =
    getById<HTMLTextAreaElement>('new-story-desc').value.trim() ||
    'Đang cập nhật mô tả...';
  const rawChapters = getById<HTMLTextAreaElement>('new-story-chapters').value;
  const scheduleValue = getById<HTMLInputElement>('new-story-schedule').value;
  const chapters = parseBatchChapters(rawChapters, primaryTeamId, 1);

  const storyPayload: Omit<Story, 'id'> = {
    title,
    author,
    ...(ebookUrl ? { ebookUrl } : {}),
    license,
    genre,
    length,
    status,
    collabType,
    teamIds: selectedTeamIds,
    ageRating,
    contentTags,
    isDraft,
    desc,
    chapters,
  };

  if (!isDraft && scheduleValue) {
    const scheduledMs = new Date(scheduleValue).getTime();
    if (Number.isNaN(scheduledMs)) {
      alert('Thời gian hẹn đăng không hợp lệ!');
      return;
    }
    if (scheduledMs > Date.now()) {
      const task: ScheduledTask = {
        id: 'sch' + Date.now(),
        action: 'publish_story',
        scheduledAt: scheduleValue,
        executed: false,
        storyPayload,
        targetStoryTitle: title,
      };
      state.scheduledTasks.unshift(task);
      if (!(await persist())) return;
      form.reset();
      closeModal('create-story-modal');
      alert(
        `Đã lên lịch đăng truyện "${title}" vào lúc ${new Date(scheduleValue).toLocaleString('vi-VN')}!`,
      );
      return;
    }
  }

  state.stories.unshift({ id: Date.now(), ...storyPayload });
  if (!(await persist())) return;
  form.reset();
  closeModal('create-story-modal');

  if (isDraft) {
    switchTab('drafts');
    alert(`Đã lưu bản nháp "${title}"!`);
  } else {
    switchTab('home');
    alert(`Đã đăng truyện "${title}" với ${chapters.length} chương!`);
  }
}

export function handleCreateStory(e: SubmitEvent): void {
  e.preventDefault();
  void submitCreateStory(e.currentTarget as HTMLFormElement, false);
}

export function handleSaveStoryDraft(): void {
  const form = getById<HTMLFormElement>('create-story-form');
  if (!form.reportValidity()) return;
  void submitCreateStory(form, true);
}

export function handleAddChapters(e: SubmitEvent): void {
  e.preventDefault();
  void (async () => {
    if (!getRoleInfo(state.currentUser?.role).canPublish) return;
    const form = e.currentTarget as HTMLFormElement;
    const storyId = Number(
      getById<HTMLSelectElement>('target-story-select').value,
    );
    const teamId = getById<HTMLSelectElement>('chapter-team-select').value;
    const newStatus = getById<HTMLSelectElement>('update-story-status').value;
    const rawText = getById<HTMLTextAreaElement>('batch-chapters-input').value;
    const story = state.stories.find((s) => s.id === storyId);
    if (!story) return;

    if (!story.teamIds.includes(teamId)) story.teamIds.push(teamId);
    if (newStatus !== 'keep') story.status = newStatus as StoryStatus;

    const addedChapters = parseBatchChapters(
      rawText,
      teamId,
      story.chapters.length + 1,
    );
    story.chapters.push(...addedChapters);
    if (!(await persist())) return;

    form.reset();
    closeModal('add-chapter-modal');
    filterStories();
    alert(
      `Đã đăng thành công ${addedChapters.length} chương mới vào bộ "${story.title}"!`,
    );
  })();
}

/** Hydrate the edit modal for admin use. */
export function fillEditStoryTeams(story: Story): string {
  return renderTeamCheckboxes(viewData(), 'editStoryTeams', story.teamIds);
}

export function licenseSelectOptions(): string {
  return LICENSE_OPTIONS.map(
    (l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`,
  ).join('');
}
