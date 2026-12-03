import { getRoleInfo } from '../../shared/constants.ts';
import { defaultStories, defaultTeams } from '../../shared/defaults.ts';
import {
  renderAdminStats,
  renderAdminStoriesRows,
  renderAdminTeamsRows,
  renderEditChapterList as renderEditChapterListHtml,
  renderScheduleRows,
  renderTargetStoryOptions,
} from '../../shared/views.ts';
import type {
  ContentTag,
  ScheduledTask,
  StoryStatus,
} from '../../shared/types.ts';
import { applyServerData, state, viewData } from '../state.ts';
import {
  persist,
  resetDataRequest,
  runTaskRequest,
} from '../api.ts';
import { getById } from '../utils/dom.ts';
import { closeModal, openModal } from './coreModals.ts';
import { fillEditStoryTeams } from './publish.ts';
import {
  filterStories,
  renderTeams,
  syncTeamInputs,
} from './render.ts';

export function renderScheduledTasks(): void {
  getById<HTMLSelectElement>('schedule-delete-story-select').innerHTML =
    renderTargetStoryOptions(viewData());
  getById('admin-schedule-tbody').innerHTML = renderScheduleRows(viewData());
}

export function renderAdminDashboard(): void {
  getById('admin-stats').innerHTML = renderAdminStats(viewData());
  getById('admin-stories-tbody').innerHTML = renderAdminStoriesRows(viewData());
  getById('admin-teams-tbody').innerHTML = renderAdminTeamsRows(viewData());
  renderScheduledTasks();
}

export function handleScheduleDeleteStory(e: SubmitEvent): void {
  e.preventDefault();
  void (async () => {
    const form = e.currentTarget as HTMLFormElement;
    const storyId = Number(
      getById<HTMLSelectElement>('schedule-delete-story-select').value,
    );
    const scheduledAt = getById<HTMLInputElement>('schedule-delete-time').value;
    const story = state.stories.find((s) => s.id === storyId);
    if (!story || !scheduledAt) return;
    if (Number.isNaN(new Date(scheduledAt).getTime())) {
      alert('Thời gian hẹn xóa không hợp lệ!');
      return;
    }
    const task: ScheduledTask = {
      id: 'sch' + Date.now(),
      action: 'delete_story',
      scheduledAt,
      executed: false,
      targetStoryId: story.id,
      targetStoryTitle: story.title,
    };
    state.scheduledTasks.unshift(task);
    if (!(await persist())) return;
    form.reset();
    renderAdminDashboard();
    alert(
      `Đã lên lịch xóa truyện "${story.title}" vào lúc ${new Date(scheduledAt).toLocaleString('vi-VN')}!`,
    );
  })();
}

export function adminExecuteScheduledTaskNow(taskId: string): void {
  void (async () => {
    try {
      applyServerData(await runTaskRequest(taskId));
      renderAdminDashboard();
      filterStories();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Không thể thực thi tác vụ.');
    }
  })();
}

export function adminDeleteScheduledTask(taskId: string): void {
  state.scheduledTasks = state.scheduledTasks.filter((t) => t.id !== taskId);
  void persist();
  renderScheduledTasks();
}

export function adminUpdateStoryStatus(
  storyId: number,
  status: StoryStatus,
): void {
  const story = state.stories.find((s) => s.id === storyId);
  if (!story) return;
  story.status = status;
  void persist();
  renderAdminDashboard();
  filterStories();
}

export function adminDeleteStory(storyId: number): void {
  const story = state.stories.find((s) => s.id === storyId);
  if (!story) return;
  if (!confirm(`Bạn có chắc muốn xóa truyện "${story.title}"?`)) return;
  state.stories = state.stories.filter((s) => s.id !== storyId);
  state.savedIds = state.savedIds.filter((id) => id !== storyId);
  void persist();
  renderAdminDashboard();
  filterStories();
}

export function adminDeleteTeam(teamId: string): void {
  const team = state.translationTeams.find((t) => t.id === teamId);
  if (!team) return;
  if (!confirm(`Bạn có chắc muốn xóa nhóm dịch "${team.name}"?`)) return;
  state.translationTeams = state.translationTeams.filter(
    (t) => t.id !== teamId,
  );
  state.stories.forEach((story) => {
    story.teamIds = story.teamIds.filter((id) => id !== teamId);
  });
  void persist();
  syncTeamInputs();
  renderTeams();
  renderAdminDashboard();
  filterStories();
}

function renderEditChapterList(storyId: number): void {
  getById('edit-story-chapters-list').innerHTML = renderEditChapterListHtml(
    viewData(),
    storyId,
  );
}

export function openEditStoryModal(storyId: number): void {
  const story = state.stories.find((s) => s.id === storyId);
  if (!story) return;

  getById<HTMLInputElement>('edit-story-id').value = String(story.id);
  getById<HTMLInputElement>('edit-story-title').value = story.title;
  getById<HTMLInputElement>('edit-story-author').value = story.author ?? '';
  getById<HTMLInputElement>('edit-story-ebook-url').value = story.ebookUrl ?? '';
  getById<HTMLSelectElement>('edit-story-license').value =
    story.license ?? 'Chưa có bản quyền (Fan Translation)';
  getById<HTMLSelectElement>('edit-story-genre').value = story.genre;
  getById<HTMLSelectElement>('edit-story-status').value = story.status;
  getById<HTMLSelectElement>('edit-story-length').value = story.length;
  getById<HTMLSelectElement>('edit-story-collab').value = story.collabType;
  getById<HTMLSelectElement>('edit-story-age').value = story.ageRating ?? 'all';
  getById<HTMLTextAreaElement>('edit-story-desc').value = story.desc;

  document
    .querySelectorAll<HTMLInputElement>('input[name="editStoryContentTags"]')
    .forEach((cb) => {
      cb.checked = (story.contentTags ?? []).includes(cb.value as ContentTag);
    });

  getById('edit-story-teams-checkboxes').innerHTML =
    fillEditStoryTeams(story);
  renderEditChapterList(story.id);
  openModal('edit-story-modal');
}

export function adminDeleteChapter(storyId: number, chapterIdx: number): void {
  const story = state.stories.find((s) => s.id === storyId);
  if (!story || !story.chapters[chapterIdx]) return;
  if (
    !confirm(`Xóa "${story.chapters[chapterIdx].title}" khỏi "${story.title}"?`)
  ) {
    return;
  }
  story.chapters.splice(chapterIdx, 1);
  void persist();
  renderEditChapterList(storyId);
  renderAdminDashboard();
  filterStories();
}

export function handleEditStory(e: SubmitEvent): void {
  e.preventDefault();
  void (async () => {
    const storyId = Number(getById<HTMLInputElement>('edit-story-id').value);
    const story = state.stories.find((s) => s.id === storyId);
    if (!story) return;

    const checkedBoxes = document.querySelectorAll<HTMLInputElement>(
      'input[name="editStoryTeams"]:checked',
    );
    const selectedTeamIds = Array.from(checkedBoxes).map((cb) => cb.value);
    if (selectedTeamIds.length === 0) {
      alert('Vui lòng chọn ít nhất 1 nhóm dịch!');
      return;
    }

    const ebookUrl = getById<HTMLInputElement>('edit-story-ebook-url')
      .value.trim();
    if (
      ebookUrl &&
      !/^https?:\/\//i.test(ebookUrl)
    ) {
      alert(
        'Link bản điện tử không hợp lệ! Vui lòng bắt đầu bằng http:// hoặc https://',
      );
      return;
    }

    story.title = getById<HTMLInputElement>('edit-story-title').value.trim();
    story.author =
      getById<HTMLInputElement>('edit-story-author').value.trim() ||
      'Đang cập nhật';
    if (ebookUrl) story.ebookUrl = ebookUrl;
    else delete story.ebookUrl;
    story.license = getById<HTMLSelectElement>('edit-story-license').value;
    story.genre = getById<HTMLSelectElement>('edit-story-genre').value;
    story.status = getById<HTMLSelectElement>('edit-story-status')
      .value as StoryStatus;
    story.length = getById<HTMLSelectElement>('edit-story-length')
      .value as NonNullable<typeof story.length>;
    story.collabType = getById<HTMLSelectElement>('edit-story-collab')
      .value as NonNullable<typeof story.collabType>;
    story.ageRating = getById<HTMLSelectElement>('edit-story-age')
      .value as NonNullable<typeof story.ageRating>;
    story.contentTags = Array.from(
      document.querySelectorAll<HTMLInputElement>(
        'input[name="editStoryContentTags"]:checked',
      ),
    ).map((cb) => cb.value as ContentTag);
    story.desc =
      getById<HTMLTextAreaElement>('edit-story-desc').value.trim() ||
      'Đang cập nhật mô tả...';
    story.teamIds = selectedTeamIds;

    if (!(await persist())) return;
    closeModal('edit-story-modal');
    renderAdminDashboard();
    filterStories();
    alert(`Đã cập nhật truyện "${story.title}"!`);
  })();
}

export function adminResetDefaultData(): void {
  void (async () => {
    if (!getRoleInfo(state.currentUser?.role).canResetData) {
      alert('Chỉ tài khoản Admin mới có quyền khôi phục dữ liệu mẫu!');
      return;
    }
    if (
      !confirm(
        'Khôi phục toàn bộ truyện và nhóm dịch về dữ liệu mẫu ban đầu? Các thay đổi hiện tại sẽ bị ghi đè.',
      )
    ) {
      return;
    }
    try {
      applyServerData(await resetDataRequest());
      // Keep the client's local copies in sync with the freshly seeded defaults.
      state.translationTeams = structuredClone(defaultTeams);
      state.stories = structuredClone(defaultStories);
      state.scheduledTasks = [];
      state.savedIds = [];
      syncTeamInputs();
      renderTeams();
      renderAdminDashboard();
      filterStories();
      alert('Đã khôi phục dữ liệu mẫu thành công!');
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Khôi phục thất bại.');
    }
  })();
}
