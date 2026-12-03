import { buildAppPath } from '../../shared/routing.ts';
import {
  renderChapterSelectOptions as renderChapterSelectOptionsHtml,
  renderParagraphs as renderParagraphsHtml,
  renderReaderBody,
  renderTranslationVariants as renderTranslationVariantsHtml,
} from '../../shared/views.ts';
import { groupChapters } from '../../shared/chapters.ts';
import type { Chapter, ParagraphNote, ReaderTheme } from '../../shared/types.ts';
import { getById } from '../utils/dom.ts';
import { persistSoon } from '../api.ts';
import {
  applyServerData,
  getBasePath,
  getTeamName,
  state,
  viewData,
} from '../state.ts';
import { switchTab } from './render.ts';

export function isChapterRead(storyId: number, chapterIndex: number): boolean {
  const list = state.readProgress[storyId];
  return Array.isArray(list) && list.includes(chapterIndex);
}

export function getReadCount(storyId: number): number {
  const list = state.readProgress[storyId];
  return Array.isArray(list) ? list.length : 0;
}

export function markChapterRead(storyId: number, chapterIndex: number): void {
  const list = state.readProgress[storyId] ?? [];
  if (!list.includes(chapterIndex)) {
    state.readProgress[storyId] = [...list, chapterIndex];
    persistSoon();
  }
}

export function toggleCurrentChapterRead(): void {
  const story = state.activeStory;
  if (!story) return;
  const list = state.readProgress[story.id] ?? [];
  state.readProgress[story.id] = list.includes(state.activeChapterIndex)
    ? list.filter((idx) => idx !== state.activeChapterIndex)
    : [...list, state.activeChapterIndex];
  persistSoon();
  renderChapterSelectOptions();
  renderReadStatusUI();
}

function renderChapterSelectOptions(): void {
  const story = state.activeStory;
  if (!story) return;
  const select = getById<HTMLSelectElement>('chapter-select');
  select.innerHTML = renderChapterSelectOptionsHtml(
    viewData(),
    story,
    state.activeChapterIndex,
  );
  select.value = String(state.activeChapterIndex);
}

function renderTranslationVariants(): void {
  const story = state.activeStory;
  if (!story) return;
  const result = renderTranslationVariantsHtml(
    viewData(),
    story,
    state.activeChapterIndex,
  );
  const bar = getById('translation-variant-bar');
  const select = getById<HTMLSelectElement>('translation-variant-select');
  bar.classList.toggle('hidden', !result.visible);
  select.innerHTML = result.html;
  if (result.visible) select.value = String(state.activeChapterIndex);
}

function renderReadStatusUI(): void {
  const story = state.activeStory;
  if (!story) return;
  getById('reader-progress-pill').innerText =
    `Đã đọc: ${getReadCount(story.id)}/${story.chapters.length} chương`;

  const isRead = isChapterRead(story.id, state.activeChapterIndex);
  const badge = getById('chapter-read-badge');
  badge.className = isRead ? 'badge-read' : 'badge-unread';
  badge.innerText = isRead ? '✓ Đã đọc' : 'Chưa đọc';
  getById('btn-toggle-read').innerText = isRead
    ? 'Đánh dấu chưa đọc'
    : 'Đánh dấu đã đọc';
}

export function renderParagraphs(): void {
  const story = state.activeStory;
  if (!story) return;
  const chapter: Chapter | undefined = story.chapters[state.activeChapterIndex];
  if (!chapter) return;
  const container = getById('reader-paragraphs');
  container.style.fontSize = `${state.readerFontSize}px`;
  container.innerHTML = renderParagraphsHtml(
    viewData(),
    story,
    state.activeChapterIndex,
    state.activeNoteParagraphIndex,
  );
  if (state.activeNoteParagraphIndex !== null) {
    const input = document.getElementById(
      'note-composer-input',
    ) as HTMLTextAreaElement | null;
    input?.focus();
  }
}

export function applyReaderTheme(): void {
  const surface = getById('reader-surface');
  surface.classList.remove('theme-sepia', 'theme-light');
  if (state.readerTheme === 'sepia') surface.classList.add('theme-sepia');
  if (state.readerTheme === 'light') surface.classList.add('theme-light');
  getById<HTMLSelectElement>('reader-theme-select').value = state.readerTheme;
}

export function changeReaderTheme(theme: ReaderTheme): void {
  state.readerTheme = theme;
  applyReaderTheme();
  persistSoon();
}

export function changeFontSize(delta: number): void {
  state.readerFontSize = Math.min(
    24,
    Math.max(14, state.readerFontSize + delta),
  );
  getById('reader-paragraphs').style.fontSize = `${state.readerFontSize}px`;
  persistSoon();
}

function renderReaderSection(): void {
  const story = state.activeStory;
  if (!story) return;
  getById('reader-section').innerHTML = renderReaderBody(
    viewData(),
    story,
    state.activeChapterIndex,
    state.activeNoteParagraphIndex,
  );
}

export function renderCurrentChapter(autoMarkRead = true): void {
  const story = state.activeStory;
  if (!story) return;
  const chapter = story.chapters[state.activeChapterIndex];
  if (!chapter) return;

  if (autoMarkRead) markChapterRead(story.id, state.activeChapterIndex);

  const groups = groupChapters(story);
  renderChapterSelectOptions();
  renderTranslationVariants();
  renderReadStatusUI();

  getById('chapter-heading').innerText =
    `${chapter.title} — Nhóm dịch: ${getTeamName(chapter.teamId)}`;
  renderParagraphs();

  const currentGroupIdx = Math.max(
    0,
    groups.findIndex((g) =>
      g.variants.some((v) => v.rawIndex === state.activeChapterIndex),
    ),
  );
  const isFirst = currentGroupIdx <= 0;
  const isLast = currentGroupIdx === groups.length - 1;
  for (const id of ['prev-chap-btn', 'prev-chap-btn-bottom']) {
    getById<HTMLButtonElement>(id).disabled = isFirst;
  }
  for (const id of ['next-chap-btn', 'next-chap-btn-bottom']) {
    getById<HTMLButtonElement>(id).disabled = isLast;
  }
}

export function openStory(id: number, chapterIndex = 0, pushHistory = true): void {
  const story = state.stories.find((s) => s.id === id);
  if (!story) return;

  state.activeStory = story;
  state.activeChapterIndex =
    chapterIndex >= 0 && chapterIndex < story.chapters.length ? chapterIndex : 0;
  state.activeNoteParagraphIndex = null;

  getById('filter-bar').classList.add('hidden');
  getById('stories-section').classList.add('hidden');
  getById('teams-section').classList.add('hidden');
  getById('admin-section').classList.add('hidden');
  getById('reader-section').classList.remove('hidden');

  if (pushHistory) {
    history.pushState(
      { tab: 'reader', id },
      '',
      buildAppPath(`/doc/${id}?ch=${state.activeChapterIndex}`, getBasePath()),
    );
  }
  renderReaderSection();
  applyReaderTheme();
  renderCurrentChapter(true);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function closeReader(): void {
  switchTab(state.currentTab);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function changeChapter(step: number): void {
  const story = state.activeStory;
  if (!story) return;
  const groups = groupChapters(story);
  const currentGroupIdx = groups.findIndex((g) =>
    g.variants.some((v) => v.rawIndex === state.activeChapterIndex),
  );
  const nextGroupIdx = currentGroupIdx + step;
  const nextGroup = groups[nextGroupIdx];
  const firstVariant = nextGroup?.variants[0];
  if (firstVariant) {
    state.activeChapterIndex = firstVariant.rawIndex;
    state.activeNoteParagraphIndex = null;
    history.replaceState(
      { tab: 'reader', id: story.id },
      '',
      buildAppPath(`/doc/${story.id}?ch=${state.activeChapterIndex}`, getBasePath()),
    );
    renderCurrentChapter(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

export function selectChapter(idx: number): void {
  state.activeChapterIndex = idx;
  state.activeNoteParagraphIndex = null;
  const story = state.activeStory;
  if (story) {
    history.replaceState(
      { tab: 'reader', id: story.id },
      '',
      buildAppPath(`/doc/${story.id}?ch=${idx}`, getBasePath()),
    );
  }
  renderCurrentChapter(true);
}

export function openNoteComposer(paraIdx: number): void {
  if (!state.activeStory) return;
  state.activeNoteParagraphIndex =
    state.activeNoteParagraphIndex === paraIdx ? null : paraIdx;
  renderParagraphs();
}

export function cancelNoteComposer(): void {
  if (!state.activeStory) return;
  state.activeNoteParagraphIndex = null;
  renderParagraphs();
}

export function saveParagraphNote(paraIdx: number): void {
  const story = state.activeStory;
  if (!story) return;
  const input = document.getElementById(
    'note-composer-input',
  ) as HTMLTextAreaElement | null;
  const content = input?.value.trim() ?? '';
  if (!content) {
    alert('Vui lòng nhập nội dung ghi chú!');
    return;
  }
  const newNote: ParagraphNote = {
    id: 'n' + Date.now(),
    storyId: story.id,
    chapterIndex: state.activeChapterIndex,
    paragraphIndex: paraIdx,
    content,
    createdAt: new Date().toLocaleString('vi-VN'),
  };
  state.notes.push(newNote);
  state.activeNoteParagraphIndex = null;
  persistSoon();
  renderParagraphs();
}

export function deleteParagraphNote(noteId: string): void {
  if (!state.activeStory) return;
  state.notes = state.notes.filter((n) => n.id !== noteId);
  persistSoon();
  renderParagraphs();
}

/** Called after async server data arrives while the reader is open. */
export function syncReaderAfterServerUpdate(data: ReturnType<typeof viewData>): void {
  applyServerData(data);
  if (state.activeStory) {
    renderReaderSection();
    renderCurrentChapter(false);
  }
}
