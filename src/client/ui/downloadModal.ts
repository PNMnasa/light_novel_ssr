import { getRoleInfo } from '../../shared/constants.ts';
import { isSafeHttpUrl } from '../../shared/html.ts';
import {
  renderBackupLinks,
  renderDownloadContent,
} from '../../shared/views.ts';
import type { BackupLink, Story } from '../../shared/types.ts';
import { state, viewData } from '../state.ts';
import { persist } from '../api.ts';
import { getById } from '../utils/dom.ts';
import { openModal } from './modals.ts';
import {
  downloadStoryAsHtml,
  downloadStoryAsTxt,
} from '../utils/download.ts';

let downloadModalStoryId: number | null = null;

function getTargetStory(): Story | undefined {
  if (downloadModalStoryId === null) return undefined;
  return state.stories.find((s) => s.id === downloadModalStoryId);
}

export function renderDownloadModal(): void {
  if (downloadModalStoryId === null) return;
  getById('download-modal-body').innerHTML = renderDownloadContent(
    viewData(),
    downloadModalStoryId,
  );
}

export function renderBackupLinkList(): void {
  if (downloadModalStoryId === null) return;
  getById('backup-links-list').innerHTML = renderBackupLinks(
    viewData(),
    downloadModalStoryId,
  );
}

export function openDownloadModal(storyId: number): void {
  const story = state.stories.find((s) => s.id === storyId);
  if (!story) return;
  downloadModalStoryId = storyId;
  renderDownloadModal();
  openModal('download-modal');
}

export function handleDownloadTxt(): void {
  const story = getTargetStory();
  if (story) downloadStoryAsTxt(story);
}

export function handleDownloadHtml(): void {
  const story = getTargetStory();
  if (story) downloadStoryAsHtml(story);
}

export function handleAddBackupLink(e: SubmitEvent): void {
  e.preventDefault();
  void (async () => {
    if (!getRoleInfo(state.currentUser?.role).canPublish) return;
    const story = getTargetStory();
    if (!story) return;
    const form = e.currentTarget as HTMLFormElement;
    const provider = getById<HTMLSelectElement>('backup-provider-select').value;
    const url = getById<HTMLInputElement>('backup-url-input').value.trim();
    const label = getById<HTMLInputElement>('backup-label-input').value.trim();
    if (!isSafeHttpUrl(url)) {
      alert('Vui lòng nhập đường dẫn hợp lệ bắt đầu bằng http:// hoặc https://');
      return;
    }
    const newLink: BackupLink = {
      id: 'bl' + Date.now(),
      provider,
      url,
      ...(label ? { label } : {}),
    };
    story.backupLinks = [...(story.backupLinks ?? []), newLink];
    if (!(await persist())) return;
    form.reset();
    renderBackupLinkList();
  })();
}

export function handleDeleteBackupLink(linkId: string): void {
  if (!getRoleInfo(state.currentUser?.role).canPublish) return;
  const story = getTargetStory();
  if (!story || !story.backupLinks) return;
  story.backupLinks = story.backupLinks.filter((l) => l.id !== linkId);
  void persist();
  renderBackupLinkList();
}

/** Used by the delegated change handler to refresh the modal after login/logout. */
export function refreshDownloadModalIfOpen(): void {
  if (document.getElementById('download-modal')?.classList.contains('open')) {
    renderDownloadModal();
  }
}
