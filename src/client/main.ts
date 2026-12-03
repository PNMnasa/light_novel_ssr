import '../styles/base.css';
import '../styles/layout.css';
import '../styles/components.css';
import '../styles/modals.css';
import '../styles/reader.css';

import {
  applyServerData,
  initialFilters,
  isStaticMode,
  resolveUiFromLocation,
  state,
  viewData,
} from './state.ts';
import {
  applyReaderTheme,
  changeChapter,
  changeFontSize,
  changeReaderTheme,
  closeReader,
  openNoteComposer,
  cancelNoteComposer,
  deleteParagraphNote,
  openStory,
  renderCurrentChapter,
  saveParagraphNote,
  selectChapter,
  toggleCurrentChapterRead,
} from './ui/reader.ts';
import {
  applyFiltersToInputs,
  filterByTeam,
  filterStories,
  readFilters,
  renderAuthUI,
  renderStories,
  resetFilters,
  setAdminRenderer,
  switchTab,
  syncFiltersToQuery,
  syncTeamInputs,
  toggleSave,
} from './ui/render.ts';
import {
  deleteDraft,
  publishDraft,
  updateStoryTeamsInModal,
} from './ui/publish.ts';
import {
  handleAddChapters,
  handleCreateStory,
  handleCreateTeam,
  handleLogin,
  handleLogout,
  handleSaveStoryDraft,
  openAddChapterModal,
  openAuthModal,
  closeModal,
  openModal,
} from './ui/modals.ts';
import {
  adminDeleteChapter,
  adminDeleteScheduledTask,
  adminDeleteStory,
  adminDeleteTeam,
  adminExecuteScheduledTaskNow,
  adminResetDefaultData,
  adminUpdateStoryStatus,
  handleEditStory,
  handleScheduleDeleteStory,
  openEditStoryModal,
  renderAdminDashboard,
} from './ui/admin.ts';
import {
  handleAddBackupLink,
  handleDeleteBackupLink,
  handleDownloadHtml,
  handleDownloadTxt,
  openDownloadModal,
  refreshDownloadModalIfOpen,
} from './ui/downloadModal.ts';
import {
  processTasksRequest,
} from './api.ts';
import type { ReaderTheme, StoryStatus } from '../shared/types.ts';
import { getById } from './utils/dom.ts';

function bindStaticEvents(): void {
  // Navigation tabs
  getById('tab-home').addEventListener('click', () => switchTab('home'));
  getById('tab-teams').addEventListener('click', () => switchTab('teams'));
  getById('tab-local').addEventListener('click', () => switchTab('local'));
  getById('tab-drafts').addEventListener('click', () => switchTab('drafts'));
  getById('tab-admin').addEventListener('click', () => switchTab('admin'));

  // Header actions
  getById('btn-open-create-story').addEventListener('click', () =>
    openModal('create-story-modal'),
  );
  getById('btn-open-add-chapter').addEventListener('click', openAddChapterModal);
  getById('btn-open-auth').addEventListener('click', () =>
    openAuthModal('Đăng nhập'),
  );
  getById('btn-logout').addEventListener('click', () => {
    void handleLogout().then(refreshDownloadModalIfOpen);
  });
  getById('btn-open-create-team').addEventListener('click', () =>
    openModal('create-team-modal'),
  );

  // Every filter is reflected in the URL query string.
  const searchInput = getById<HTMLInputElement>('search');
  let searchTimer: number | undefined;
  const applyFilters = (): void => {
    filterStories();
    syncFiltersToQuery(readFilters(), true);
  };
  searchInput.addEventListener('input', () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(applyFilters, 200);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      window.clearTimeout(searchTimer);
      applyFilters();
    }
  });
  const onFilterChange = (): void => {
    window.clearTimeout(searchTimer);
    applyFilters();
  };
  for (const id of [
    'genre',
    'status-filter',
    'length',
    'team-filter',
    'age-filter',
    'content-tag-filter',
  ]) {
    getById(id).addEventListener('change', onFilterChange);
  }
  getById('btn-reset-filters').addEventListener('click', () => {
    window.clearTimeout(searchTimer);
    resetFilters();
    syncFiltersToQuery(readFilters(), true);
  });

  // Story / team grids
  getById('story-grid').addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-action]',
    );
    if (!target) return;
    const action = target.dataset['action'];
    const teamId = target.dataset['teamId'];
    const storyId = target.dataset['storyId'];
    if (action === 'filter-team' && teamId) {
      filterByTeam(teamId);
    } else if (action === 'open-story' && storyId) {
      openStory(Number(storyId));
    } else if (action === 'toggle-save' && storyId) {
      toggleSave(Number(storyId));
    } else if (action === 'open-download' && storyId) {
      openDownloadModal(Number(storyId));
    } else if (action === 'publish-draft' && storyId) {
      void publishDraft(Number(storyId));
    } else if (action === 'delete-draft' && storyId) {
      void deleteDraft(Number(storyId));
    }
  });

  getById('teams-grid').addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-action="filter-team"]',
    );
    const teamId = target?.dataset['teamId'];
    if (teamId) filterByTeam(teamId);
  });

  // Modal close buttons & backdrop
  document
    .querySelectorAll<HTMLElement>('[data-close-modal]')
    .forEach((btn) => {
      btn.addEventListener('click', () => {
        const modalId = btn.dataset['closeModal'];
        if (modalId) closeModal(modalId);
      });
    });
  document.querySelectorAll<HTMLElement>('.modal').forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal.id);
    });
  });

  // Static forms
  getById<HTMLFormElement>('create-team-form').addEventListener(
    'submit',
    handleCreateTeam,
  );
  getById<HTMLFormElement>('create-story-form').addEventListener(
    'submit',
    handleCreateStory,
  );
  getById('btn-save-draft').addEventListener('click', handleSaveStoryDraft);
  getById<HTMLSelectElement>('target-story-select').addEventListener(
    'change',
    updateStoryTeamsInModal,
  );
  getById<HTMLFormElement>('add-chapter-form').addEventListener(
    'submit',
    handleAddChapters,
  );
  getById<HTMLFormElement>('edit-story-form').addEventListener(
    'submit',
    handleEditStory,
  );
  getById<HTMLFormElement>('auth-form').addEventListener('submit', handleLogin);
  getById<HTMLFormElement>('schedule-delete-form').addEventListener(
    'submit',
    handleScheduleDeleteStory,
  );

  // Admin delegated actions
  getById('admin-section').addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-action]',
    );
    if (!target) return;
    const action = target.dataset['action'];
    const storyId = target.dataset['storyId'];
    const teamId = target.dataset['teamId'];
    const taskId = target.dataset['taskId'];
    const chapterIdx = target.dataset['chapterIdx'];
    if (action === 'admin-edit-story' && storyId) {
      openEditStoryModal(Number(storyId));
    } else if (action === 'admin-delete-story' && storyId) {
      adminDeleteStory(Number(storyId));
    } else if (action === 'admin-delete-team' && teamId) {
      adminDeleteTeam(teamId);
    } else if (action === 'admin-run-task' && taskId) {
      adminExecuteScheduledTaskNow(taskId);
    } else if (action === 'admin-delete-task' && taskId) {
      adminDeleteScheduledTask(taskId);
    } else if (action === 'admin-delete-chapter') {
      adminDeleteChapter(Number(storyId), Number(chapterIdx));
    }
  });
  getById('admin-section').addEventListener('change', (e) => {
    const target = e.target as HTMLSelectElement;
    const storyId = target.dataset['storyId'];
    if (target.dataset['action'] === 'admin-status' && storyId) {
      adminUpdateStoryStatus(Number(storyId), target.value as StoryStatus);
    }
  });
  getById('btn-admin-reset-data').addEventListener(
    'click',
    adminResetDefaultData,
  );

  // Download modal: delegated because its body is re-rendered.
  getById('download-modal').addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-action], button, a',
    );
    if (!target) return;
    const linkId = target.dataset['linkId'];
    if (target.id === 'btn-download-txt') handleDownloadTxt();
    else if (target.id === 'btn-download-html') handleDownloadHtml();
    else if (target.dataset['action'] === 'delete-backup-link' && linkId) {
      handleDeleteBackupLink(linkId);
    }
  });
  getById('download-modal').addEventListener('submit', (e) => {
    if ((e.target as HTMLFormElement).id === 'add-backup-link-form') {
      handleAddBackupLink(e as SubmitEvent);
    }
  });

  // Reader controls: delegated because the reader body is re-rendered.
  const readerSection = getById('reader-section');
  readerSection.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>(
      '[data-action], button',
    );
    if (!target) return;

    const action = target.dataset['action'];
    const paraIdx = target.dataset['paraIdx'];
    const noteId = target.dataset['noteId'];
    if (action === 'open-note-composer' && paraIdx) {
      openNoteComposer(Number(paraIdx));
      return;
    }
    if (action === 'cancel-note') {
      cancelNoteComposer();
      return;
    }
    if (action === 'save-note' && paraIdx) {
      saveParagraphNote(Number(paraIdx));
      return;
    }
    if (action === 'delete-note' && noteId) {
      deleteParagraphNote(noteId);
      return;
    }

    switch (target.id) {
      case 'btn-reader-back':
        closeReader();
        break;
      case 'btn-reader-download':
        if (state.activeStory) openDownloadModal(state.activeStory.id);
        break;
      case 'btn-font-dec':
        changeFontSize(-1);
        break;
      case 'btn-font-inc':
        changeFontSize(1);
        break;
      case 'btn-toggle-read':
        toggleCurrentChapterRead();
        break;
      case 'prev-chap-btn':
      case 'prev-chap-btn-bottom':
        changeChapter(-1);
        break;
      case 'next-chap-btn':
      case 'next-chap-btn-bottom':
        changeChapter(1);
        break;
    }
  });
  readerSection.addEventListener('change', (e) => {
    const target = e.target as HTMLSelectElement;
    if (target.id === 'reader-theme-select') {
      changeReaderTheme(target.value as ReaderTheme);
    } else if (target.id === 'chapter-select' || target.id === 'translation-variant-select') {
      selectChapter(Number(target.value));
    }
  });

  // Back/forward: reload in SSR mode, or sync client state in static mode.
  window.addEventListener('popstate', () => {
    if (!isStaticMode) {
      window.location.reload();
      return;
    }
    const ui = resolveUiFromLocation(viewData());
    applyFiltersToInputs(ui.filters);
    if (ui.tab === 'reader' && ui.activeStoryId !== null) {
      openStory(ui.activeStoryId, ui.activeChapterIndex, false);
    } else {
      switchTab(ui.tab, false);
    }
  });
}

function startScheduler(): void {
  void (async () => {
    const result = await processTasksRequest();
    if (result.executed > 0 && result.data) {
      applyServerData(result.data);
      if (state.currentTab === 'admin') renderAdminDashboard();
      renderStories();
    }
  })();

  window.setInterval(() => {
    void (async () => {
      const result = await processTasksRequest();
      if (result.executed > 0 && result.data) {
        applyServerData(result.data);
        if (state.currentTab === 'admin') renderAdminDashboard();
        renderStories();
        if (state.activeStory) renderCurrentChapter(false);
      }
    })();
  }, 5000);
}

function hydrateFilters(): void {
  getById<HTMLInputElement>('search').value = initialFilters.keyword;
  getById<HTMLSelectElement>('genre').value = initialFilters.genre;
  getById<HTMLSelectElement>('status-filter').value = initialFilters.status;
  getById<HTMLSelectElement>('length').value = initialFilters.length;
  getById<HTMLSelectElement>('team-filter').value = initialFilters.teamId;
  getById<HTMLSelectElement>('age-filter').value = initialFilters.age;
  getById<HTMLSelectElement>('content-tag-filter').value =
    initialFilters.contentTag;
}

function init(): void {
  setAdminRenderer(renderAdminDashboard);
  hydrateFilters();
  bindStaticEvents();
  renderAuthUI();
  syncTeamInputs();

  if (state.activeStory) {
    applyReaderTheme();
    renderCurrentChapter(true);
  } else if (state.currentTab === 'admin') {
    renderAdminDashboard();
  } else if (
    state.currentTab === 'home' ||
    state.currentTab === 'local' ||
    state.currentTab === 'drafts'
  ) {
    filterStories();
  }

  startScheduler();
}

init();
