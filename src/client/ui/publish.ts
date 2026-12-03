import { getRoleInfo } from '../../shared/constants.ts';
import { parseBatchChapters } from '../../shared/chapters.ts';
import { isSafeHttpUrl } from '../../shared/html.ts';
import {
  renderChapterTeamOptions,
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
import { persist } from '../api.ts';
import { state, viewData } from '../state.ts';
import { getById } from '../utils/dom.ts';
import { closeModal, openModal } from './coreModals.ts';
import {
  filterStories,
  renderTeams,
  switchTab,
  syncTeamInputs,
} from './render.ts';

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
  const chapters = parseBatchChapters(
    getById<HTMLTextAreaElement>('new-story-chapters').value,
    primaryTeamId,
    1,
  );
  const scheduleValue = getById<HTMLInputElement>('new-story-schedule').value;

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
    const story = state.stories.find((s) => s.id === storyId);
    if (!story) return;

    if (!story.teamIds.includes(teamId)) story.teamIds.push(teamId);
    if (newStatus !== 'keep') story.status = newStatus as StoryStatus;

    const addedChapters = parseBatchChapters(
      getById<HTMLTextAreaElement>('batch-chapters-input').value,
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

export function publishDraft(storyId: number): void {
  void (async () => {
    const story = state.stories.find((s) => s.id === storyId);
    if (!story) return;
    story.isDraft = false;
    if (!(await persist())) return;
    switchTab('home');
    alert(`Đã xuất bản truyện "${story.title}" lên trang chủ!`);
  })();
}

export function deleteDraft(storyId: number): void {
  void (async () => {
    const story = state.stories.find((s) => s.id === storyId);
    if (!story) return;
    if (!confirm(`Xóa bản nháp "${story.title}"?`)) return;
    state.stories = state.stories.filter((s) => s.id !== storyId);
    await persist();
    filterStories();
  })();
}

export function updateStoryTeamsInModal(): void {
  const storyId = Number(
    getById<HTMLSelectElement>('target-story-select').value,
  );
  const story = state.stories.find((s) => s.id === storyId);
  const teamSelect = getById<HTMLSelectElement>('chapter-team-select');
  if (!story) return;
  teamSelect.innerHTML = renderChapterTeamOptions(viewData(), story);
}

export function fillEditStoryTeams(story: Story): string {
  return renderTeamCheckboxes(viewData(), 'editStoryTeams', story.teamIds);
}

export function syncPublishTeamInputs(): void {
  const container = getById('story-teams-checkboxes');
  container.innerHTML = renderTeamCheckboxes(viewData(), 'storyTeams');
}
