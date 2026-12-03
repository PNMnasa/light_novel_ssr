import {
  CLOUD_PROVIDERS,
  GENRES,
  getAgeRatingLabel,
  getContentTagLabel,
  getRoleInfo,
  getStatusInfo,
  LICENSE_OPTIONS,
} from './constants.ts';
import { groupChapters, splitParagraphs } from './chapters.ts';
import {
  escapeHtml,
  escapeJsonForScript,
  formatDateTime,
  isSafeHttpUrl,
} from './html.ts';
import {
  filterStories,
  getReadCount,
  getTeamName,
  getTeamNames,
  isChapterRead,
} from './state.ts';
import type {
  AppData,
  Chapter,
  FilterState,
  Story,
  TabId,
  ViewUi,
} from './types.ts';

export interface AssetTags {
  styles: string;
  scripts: string;
}

/* ------------------------------------------------------------------ */
/* Cards & grids                                                       */
/* ------------------------------------------------------------------ */

export function renderStoryCard(data: AppData, story: Story): string {
  const isSaved = data.session.savedIds.includes(story.id);
  const statusInfo = getStatusInfo(story.status);
  const teamLinks = story.teamIds
    .map(
      (id) =>
        `<span class="team-link" data-action="filter-team" data-team-id="${escapeHtml(id)}">${escapeHtml(getTeamName(data.translationTeams, id))}</span>`,
    )
    .join(', ');

  const collabBadge =
    story.teamIds.length > 1
      ? `<span class="tag tag-coop">${story.collabType === 'coop' ? 'Hợp tác dịch' : 'Đa bản dịch độc lập'}</span>`
      : '';

  const ageLabel = getAgeRatingLabel(story.ageRating);
  const ageClass = story.ageRating === '18+' ? 'tag-age-18' : 'tag-age';
  const contentTagsHtml = (story.contentTags ?? [])
    .map(
      (t) =>
        `<span class="tag tag-ai">${escapeHtml(getContentTagLabel(t))}</span>`,
    )
    .join('');

  const readCount = getReadCount(data, story.id);
  const readBadge =
    readCount > 0
      ? `<span class="tag tag-read-progress">Đã đọc ${readCount}/${story.chapters.length}</span>`
      : '';

  const draftCoverBadge = story.isDraft
    ? '<span class="draft-badge">Bản nháp</span>'
    : '';

  const authorText = story.author
    ? escapeHtml(story.author)
    : 'Đang cập nhật';
  const licenseTag = story.license
    ? `<span class="tag tag-license">${escapeHtml(story.license)}</span>`
    : '';
  const ebookLinkHtml =
    story.ebookUrl && isSafeHttpUrl(story.ebookUrl)
      ? `<div class="teams-info">Bản điện tử: <a class="ebook-link" href="${escapeHtml(story.ebookUrl)}" target="_blank" rel="noopener noreferrer">Mở liên kết &nearr;</a></div>`
      : '';

  const actionButtons = story.isDraft
    ? `
        <button class="btn btn-primary" data-action="open-story" data-story-id="${story.id}">Xem trước</button>
        <button class="btn btn-success" data-action="publish-draft" data-story-id="${story.id}">Đăng ngay</button>
        <button class="btn btn-danger btn-sm" data-action="delete-draft" data-story-id="${story.id}">Xóa</button>
      `
    : `
        <button class="btn btn-primary" data-action="open-story" data-story-id="${story.id}">Đọc</button>
        <button class="btn btn-secondary ${isSaved ? 'saved' : ''}" data-action="toggle-save" data-story-id="${story.id}">
          ${isSaved ? 'Đã lưu' : 'Lưu'}
        </button>
        <button class="btn btn-secondary" data-action="open-download" data-story-id="${story.id}">Tải / Cloud</button>
      `;

  return `
    <div class="card">
      <div class="story-cover">
        ${draftCoverBadge}
        <span class="status-badge ${statusInfo.className}">${escapeHtml(statusInfo.text)}</span>
        ${escapeHtml(story.title)}
      </div>
      <div class="card-body">
        <div>
          <h3 class="card-title">${escapeHtml(story.title)}</h3>
          <div class="teams-info">Tác giả: <strong>${authorText}</strong></div>
          <div class="teams-info">Nhóm: ${teamLinks}</div>
          ${ebookLinkHtml}
          <div class="tags">
            <span class="tag">${escapeHtml(story.genre)}</span>
            <span class="tag ${ageClass}">${escapeHtml(ageLabel)}</span>
            ${contentTagsHtml}
            ${licenseTag}
            <span class="tag">${story.chapters.length} chương</span>
            ${readBadge}
            ${collabBadge}
          </div>
          <p class="card-desc">${escapeHtml(story.desc)}</p>
        </div>
        <div class="card-actions">
          ${actionButtons}
        </div>
      </div>
    </div>
  `;
}

export function renderStoryGrid(
  data: AppData,
  tab: TabId,
  filters?: FilterState,
): string {
  const stories = filters ? filterStories(data, tab, filters) : undefined;
  const list = stories ?? data.stories.filter((s) => {
    if (tab === 'drafts') return Boolean(s.isDraft);
    if (tab === 'local') return !s.isDraft && data.session.savedIds.includes(s.id);
    return !s.isDraft;
  });

  if (list.length === 0) {
    return '<p class="empty-message">Không tìm thấy truyện phù hợp.</p>';
  }
  return list.map((story) => renderStoryCard(data, story)).join('');
}

export function renderTeamsGrid(data: AppData): string {
  return data.translationTeams
    .map((team) => {
      const teamStories = data.stories.filter((s) =>
        s.teamIds.includes(team.id),
      );
      return `
        <div class="card">
          <div class="team-header">
            <div class="team-avatar">${escapeHtml(team.short)}</div>
            <div>
              <h3 class="card-title team-title">${escapeHtml(team.name)}</h3>
              <span class="team-founded">Thành lập: ${escapeHtml(team.founded)}</span>
            </div>
          </div>
          <div class="card-body">
            <div>
              <div class="tags">
                <span class="tag">Tham gia: ${teamStories.length} bộ truyện</span>
              </div>
              <p class="card-desc">${escapeHtml(team.desc)}</p>
            </div>
            <div class="card-actions">
              <button class="btn btn-primary" data-action="filter-team" data-team-id="${escapeHtml(team.id)}">Xem truyện của nhóm</button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

/* ------------------------------------------------------------------ */
/* Form fragments                                                       */
/* ------------------------------------------------------------------ */

export function renderTeamFilterOptions(
  data: AppData,
  selectedId = 'all',
): string {
  return (
    '<option value="all">Tất cả nhóm dịch</option>' +
    data.translationTeams
      .map(
        (t) =>
          `<option value="${escapeHtml(t.id)}"${t.id === selectedId ? ' selected' : ''}>${escapeHtml(t.name)}</option>`,
      )
      .join('')
  );
}

export function renderTeamCheckboxes(
  data: AppData,
  inputName: string,
  selectedIds: string[] = [],
): string {
  return data.translationTeams
    .map(
      (t) => `
      <label class="checkbox-item">
        <input type="checkbox" name="${inputName}" value="${escapeHtml(t.id)}"${selectedIds.includes(t.id) ? ' checked' : ''}> ${escapeHtml(t.name)}
      </label>
    `,
    )
    .join('');
}

export function renderTargetStoryOptions(data: AppData): string {
  return data.stories
    .map(
      (s) =>
        `<option value="${s.id}">${escapeHtml(s.title)} (${s.chapters.length} chương)</option>`,
    )
    .join('');
}

export function renderChapterTeamOptions(
  data: AppData,
  story?: Story,
): string {
  return data.translationTeams
    .map((t) => {
      const isMember = story?.teamIds.includes(t.id)
        ? ' (Nhóm của truyện)'
        : ' (Thêm nhóm mới)';
      const selected = story?.teamIds[0] === t.id ? ' selected' : '';
      return `<option value="${escapeHtml(t.id)}"${selected}>${escapeHtml(t.name)}${isMember}</option>`;
    })
    .join('');
}

export function renderProviderOptions(): string {
  return CLOUD_PROVIDERS.map(
    (p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`,
  ).join('');
}

export function renderGenreOptions(): string {
  return GENRES.map(
    (g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`,
  ).join('');
}

export function renderLicenseOptions(): string {
  return LICENSE_OPTIONS.map(
    (l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`,
  ).join('');
}

/* ------------------------------------------------------------------ */
/* Admin fragments                                                       */
/* ------------------------------------------------------------------ */

export function renderAdminStats(data: AppData): string {
  const totalChapters = data.stories.reduce(
    (sum, s) => sum + s.chapters.length,
    0,
  );
  return `
    <div class="stat-card">
      <div class="stat-label">Tổng số truyện</div>
      <div class="stat-value">${data.stories.length}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Tổng số chương</div>
      <div class="stat-value">${totalChapters}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Nhóm dịch hoạt động</div>
      <div class="stat-value">${data.translationTeams.length}</div>
    </div>
  `;
}

export function renderAdminStoriesRows(data: AppData): string {
  if (data.stories.length === 0) {
    return '<tr><td colspan="5" class="empty-message">Chưa có truyện nào.</td></tr>';
  }
  return data.stories
    .map(
      (story) => `
      <tr>
        <td><strong>${escapeHtml(story.title)}</strong></td>
        <td>${escapeHtml(story.genre)}</td>
        <td>
          <select data-action="admin-status" data-story-id="${story.id}">
            <option value="ongoing"${story.status === 'ongoing' ? ' selected' : ''}>Đang tiến hành</option>
            <option value="completed"${story.status === 'completed' ? ' selected' : ''}>Hoàn thành</option>
            <option value="hiatus"${story.status === 'hiatus' ? ' selected' : ''}>Tạm ngưng</option>
          </select>
        </td>
        <td>${story.chapters.length}</td>
        <td>
          <div class="admin-actions">
            <button class="btn btn-primary btn-sm" data-action="admin-edit-story" data-story-id="${story.id}">Sửa</button>
            <button class="btn btn-danger btn-sm" data-action="admin-delete-story" data-story-id="${story.id}">Xóa</button>
          </div>
        </td>
      </tr>
    `,
    )
    .join('');
}

export function renderAdminTeamsRows(data: AppData): string {
  if (data.translationTeams.length === 0) {
    return '<tr><td colspan="5" class="empty-message">Chưa có nhóm dịch nào.</td></tr>';
  }
  return data.translationTeams
    .map((team) => {
      const count = data.stories.filter((s) => s.teamIds.includes(team.id)).length;
      return `
        <tr>
          <td><strong>${escapeHtml(team.short)}</strong></td>
          <td>${escapeHtml(team.name)}</td>
          <td>${escapeHtml(team.founded)}</td>
          <td>${count} bộ</td>
          <td>
            <button class="btn btn-danger btn-sm" data-action="admin-delete-team" data-team-id="${escapeHtml(team.id)}">Xóa nhóm</button>
          </td>
        </tr>
      `;
    })
    .join('');
}

export function renderScheduleRows(data: AppData): string {
  if (data.scheduledTasks.length === 0) {
    return '<tr><td colspan="5" class="empty-message">Chưa có lịch đăng hoặc xóa truyện nào.</td></tr>';
  }
  return data.scheduledTasks
    .map((task) => {
      const actionLabel =
        task.action === 'publish_story' ? 'Đăng truyện' : 'Xóa truyện';
      const title =
        task.storyPayload?.title ?? task.targetStoryTitle ?? 'Không rõ';
      const statusBadge = task.executed
        ? '<span class="badge-read">Đã thực thi</span>'
        : '<span class="badge-unread">Đang chờ</span>';
      const runNowBtn = !task.executed
        ? `<button class="btn btn-primary btn-sm" data-action="admin-run-task" data-task-id="${escapeHtml(task.id)}">Thực thi ngay</button>`
        : '';
      return `
        <tr>
          <td><strong>${actionLabel}</strong></td>
          <td>${escapeHtml(title)}</td>
          <td>${escapeHtml(formatDateTime(task.scheduledAt))}</td>
          <td>${statusBadge}</td>
          <td>
            <div class="admin-actions">
              ${runNowBtn}
              <button class="btn btn-danger btn-sm" data-action="admin-delete-task" data-task-id="${escapeHtml(task.id)}">${task.executed ? 'Xóa log' : 'Hủy lịch'}</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');
}

export function renderEditChapterList(data: AppData, storyId: number): string {
  const story = data.stories.find((s) => s.id === storyId);
  if (!story || story.chapters.length === 0) {
    return '<span class="empty-message">Truyện chưa có chương nào.</span>';
  }
  return story.chapters
    .map(
      (ch, idx) => `
        <div class="chapter-manage-item">
          <span>${escapeHtml(ch.title)} (${escapeHtml(getTeamName(data.translationTeams, ch.teamId))})</span>
          <button type="button" class="btn btn-danger btn-sm" data-action="admin-delete-chapter" data-story-id="${story.id}" data-chapter-idx="${idx}">Xóa</button>
        </div>
      `,
    )
    .join('');
}

/* ------------------------------------------------------------------ */
/* Reader fragments                                                     */
/* ------------------------------------------------------------------ */

export function renderChapterSelectOptions(
  data: AppData,
  story: Story,
  activeIndex: number,
): string {
  const groups = groupChapters(story);
  return groups
    .map((group) => {
      const firstVariant = group.variants[0];
      if (!firstVariant) return '';
      const isGroupRead = group.variants.some((v) =>
        isChapterRead(data, story.id, v.rawIndex),
      );
      const isCurrentGroup = group.variants.some(
        (v) => v.rawIndex === activeIndex,
      );
      const optionValue = isCurrentGroup
        ? activeIndex
        : firstVariant.rawIndex;
      const readMark = isGroupRead ? '✓ ' : '';
      const variantSuffix =
        group.variants.length > 1
          ? ` (${group.variants.length} bản dịch)`
          : ` (${getTeamName(data.translationTeams, firstVariant.chapter.teamId)})`;
      return `<option value="${optionValue}">${readMark}${escapeHtml(group.label)}${escapeHtml(variantSuffix)}</option>`;
    })
    .join('');
}

export function renderTranslationVariants(
  data: AppData,
  story: Story,
  activeIndex: number,
): { html: string; visible: boolean; currentGroupIdx: number } {
  const groups = groupChapters(story);
  const currentGroupIdx = groups.findIndex((g) =>
    g.variants.some((v) => v.rawIndex === activeIndex),
  );
  const group = groups[currentGroupIdx];
  if (!group || group.variants.length <= 1) {
    return { html: '', visible: false, currentGroupIdx };
  }
  return {
    html: group.variants
      .map(
        (v) =>
          `<option value="${v.rawIndex}">${escapeHtml(getTeamName(data.translationTeams, v.chapter.teamId))} — ${escapeHtml(v.chapter.title)}</option>`,
      )
      .join(''),
    visible: true,
    currentGroupIdx,
  };
}

export function renderParagraphs(
  data: AppData,
  story: Story,
  chapterIndex: number,
  composerParagraphIndex: number | null = null,
): string {
  const chapter = story.chapters[chapterIndex];
  if (!chapter) return '';
  const paragraphs = splitParagraphs(chapter.content);
  if (paragraphs.length === 0) {
    return '<p class="empty-message">Chương này chưa có nội dung.</p>';
  }

  return paragraphs
    .map((text, paraIdx) => {
      const paraNotes = data.session.notes.filter(
        (n) =>
          n.storyId === story.id &&
          n.chapterIndex === chapterIndex &&
          n.paragraphIndex === paraIdx,
      );
      const hasNoteClass = paraNotes.length > 0 ? 'has-note' : '';
      const noteBtnLabel =
        paraNotes.length > 0 ? `Ghi chú (${paraNotes.length})` : '+ Ghi chú';
      const notesHtml =
        paraNotes.length > 0
          ? `<div class="paragraph-notes">
              ${paraNotes
                .map(
                  (note) => `
                <div class="note-card">
                  <div class="note-card-header">
                    <span>Ghi chú • ${escapeHtml(note.createdAt)}</span>
                    <button type="button" class="btn btn-danger btn-sm" data-action="delete-note" data-note-id="${escapeHtml(note.id)}">Xóa</button>
                  </div>
                  <div class="note-card-body">${escapeHtml(note.content)}</div>
                </div>
              `,
                )
                .join('')}
            </div>`
          : '';
      const composerHtml =
        composerParagraphIndex === paraIdx
          ? `<div class="note-composer">
              <textarea id="note-composer-input" rows="2" placeholder="Nhập ghi chú cho đoạn này..."></textarea>
              <div class="note-composer-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="cancel-note">Hủy</button>
                <button type="button" class="btn btn-primary btn-sm" data-action="save-note" data-para-idx="${paraIdx}">Lưu ghi chú</button>
              </div>
            </div>`
          : '';
      return `
        <div class="reader-paragraph-block ${hasNoteClass}" data-para-idx="${paraIdx}">
          <div class="reader-paragraph-row">
            <p class="reader-paragraph-text">${escapeHtml(text)}</p>
            <button type="button" class="btn-note-trigger" data-action="open-note-composer" data-para-idx="${paraIdx}">
              ${noteBtnLabel}
            </button>
          </div>
          ${notesHtml}
          ${composerHtml}
        </div>
      `;
    })
    .join('');
}

export function renderReaderBody(
  data: AppData,
  story: Story,
  chapterIndex: number,
  composerParagraphIndex: number | null = null,
): string {
  const chapter: Chapter | undefined = story.chapters[chapterIndex];
  const groups = groupChapters(story);
  const variants = renderTranslationVariants(data, story, chapterIndex);
  const currentGroupIdx = variants.currentGroupIdx < 0 ? 0 : variants.currentGroupIdx;
  const isFirst = currentGroupIdx <= 0;
  const isLast = currentGroupIdx === groups.length - 1;
  const readCount = getReadCount(data, story.id);
  const isRead = isChapterRead(data, story.id, chapterIndex);
  const statusInfo = getStatusInfo(story.status);
  const ageLabel = getAgeRatingLabel(story.ageRating);
  const ageClass = story.ageRating === '18+' ? 'tag-age-18' : 'tag-age';
  const contentTagsHtml = (story.contentTags ?? [])
    .map((t) => `<span class="tag tag-ai">${escapeHtml(getContentTagLabel(t))}</span>`)
    .join('');
  const licenseTag = story.license
    ? `<span class="tag tag-license">${escapeHtml(story.license)}</span>`
    : '';
  const authorText = story.author ? escapeHtml(story.author) : 'Đang cập nhật';
  const ebookHtml =
    story.ebookUrl && isSafeHttpUrl(story.ebookUrl)
      ? ` • Bản điện tử: <a class="ebook-link" href="${escapeHtml(story.ebookUrl)}" target="_blank" rel="noopener noreferrer">Mở liên kết &nearr;</a>`
      : '';

  return `
    <div class="reader-top-bar">
      <button class="btn btn-secondary btn-auto" id="btn-reader-back">&laquo; Quay lại danh sách</button>
      <div class="reader-settings">
        <button class="btn btn-primary btn-sm" id="btn-reader-download">Tải truyện / Cloud</button>
        <button class="btn btn-secondary btn-sm" id="btn-font-dec" title="Giảm cỡ chữ">A-</button>
        <button class="btn btn-secondary btn-sm" id="btn-font-inc" title="Tăng cỡ chữ">A+</button>
        <select id="reader-theme-select" aria-label="Giao diện đọc">
          <option value="dark"${data.session.readerTheme === 'dark' ? ' selected' : ''}>Nền Tối</option>
          <option value="sepia"${data.session.readerTheme === 'sepia' ? ' selected' : ''}>Nền Sepia</option>
          <option value="light"${data.session.readerTheme === 'light' ? ' selected' : ''}>Nền Sáng</option>
        </select>
      </div>
    </div>

    <div class="reader-surface${data.session.readerTheme === 'sepia' ? ' theme-sepia' : data.session.readerTheme === 'light' ? ' theme-light' : ''}" id="reader-surface">
      <div class="reader-header">
        <div class="reader-header-top">
          <div>
            <h1 id="reader-title">${escapeHtml(story.title)}</h1>
            <div class="teams-info reader-teams" id="reader-teams">Tác giả: <strong>${authorText}</strong> • Nhóm thực hiện: ${escapeHtml(getTeamNames(data.translationTeams, story.teamIds))}${ebookHtml}</div>
          </div>
          <span class="reader-progress-pill" id="reader-progress-pill">Đã đọc: ${readCount}/${story.chapters.length} chương</span>
        </div>
        <div class="tags" id="reader-tags">
          <span class="tag">${escapeHtml(story.genre)}</span>
          <span class="tag">${escapeHtml(statusInfo.text)}</span>
          <span class="tag ${ageClass}">${escapeHtml(ageLabel)}</span>
          ${contentTagsHtml}
          ${licenseTag}
          <span class="tag">${story.collabType === 'coop' ? 'Hợp tác dịch' : 'Độc lập'}</span>
        </div>
      </div>

      <div class="reader-nav">
        <button class="btn btn-secondary" id="prev-chap-btn"${isFirst ? ' disabled' : ''}>&laquo; Chương trước</button>
        <select id="chapter-select" class="chapter-select">${renderChapterSelectOptions(data, story, chapterIndex)}</select>
        <button class="btn btn-secondary" id="next-chap-btn"${isLast ? ' disabled' : ''}>Chương sau &raquo;</button>
      </div>

      <div class="translation-variant-bar${variants.visible ? '' : ' hidden'}" id="translation-variant-bar">
        <label for="translation-variant-select"><strong>Chọn bản dịch:</strong></label>
        <select id="translation-variant-select">${variants.html}</select>
      </div>

      <div class="reader-chapter-bar">
        <h2 id="chapter-heading" class="chapter-heading">${escapeHtml(chapter?.title ?? '')}${chapter ? ` — Nhóm dịch: ${escapeHtml(getTeamName(data.translationTeams, chapter.teamId))}` : ''}</h2>
        <div class="read-status-group">
          <span class="${isRead ? 'badge-read' : 'badge-unread'}" id="chapter-read-badge">${isRead ? '✓ Đã đọc' : 'Chưa đọc'}</span>
          <button class="btn btn-secondary btn-sm" id="btn-toggle-read">${isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}</button>
        </div>
      </div>

      <div class="reader-paragraphs" id="reader-paragraphs" style="font-size:${data.session.readerFontSize}px">${renderParagraphs(data, story, chapterIndex, composerParagraphIndex)}</div>

      <div class="reader-nav">
        <button class="btn btn-secondary" id="prev-chap-btn-bottom"${isFirst ? ' disabled' : ''}>&laquo; Chương trước</button>
        <button class="btn btn-secondary" id="next-chap-btn-bottom"${isLast ? ' disabled' : ''}>Chương sau &raquo;</button>
      </div>
    </div>
  `;
}

/* ------------------------------------------------------------------ */
/* Modal fragments                                                      */
/* ------------------------------------------------------------------ */

export function renderDownloadContent(data: AppData, storyId: number): string {
  const story = data.stories.find((s) => s.id === storyId);
  if (!story) return '';
  const canManage = getRoleInfo(data.session.currentUser?.role).canPublish;
  const ebookSection = story.ebookUrl && isSafeHttpUrl(story.ebookUrl);

  return `
    <h2 id="download-modal-title">Tải truyện: ${escapeHtml(story.title)}</h2>

    <div class="download-section${ebookSection ? '' : ' hidden'}" id="download-ebook-section">
      <h3>Bản điện tử chính thức</h3>
      <a class="btn btn-primary backup-open-link" id="download-ebook-link" href="${ebookSection ? escapeHtml(story.ebookUrl ?? '#') : '#'}" target="_blank" rel="noopener noreferrer">Mở link bản điện tử &nearr;</a>
    </div>

    <div class="download-section">
      <h3>Tải trực tiếp về máy</h3>
      <div class="download-btn-row">
        <button type="button" class="btn btn-primary" id="btn-download-txt">Tải bản .TXT</button>
        <button type="button" class="btn btn-success" id="btn-download-html">Tải bản .HTML (Offline)</button>
      </div>
    </div>

    <div class="download-section">
      <h3>Link Cloud dự phòng</h3>
      <div class="backup-links-list" id="backup-links-list">
        ${renderBackupLinks(data, storyId)}
      </div>
      <form class="form-grid${canManage ? '' : ' hidden'}" id="add-backup-link-form">
        <div class="form-row">
          <div class="control-group">
            <label for="backup-provider-select">Nền tảng Cloud</label>
            <select id="backup-provider-select">${renderProviderOptions()}</select>
          </div>
          <div class="control-group">
            <label for="backup-label-input">Ghi chú (VD: PDF Tập 1)</label>
            <input type="text" id="backup-label-input" placeholder="Bản PDF / EPUB...">
          </div>
        </div>
        <div class="control-group">
          <label for="backup-url-input">Đường dẫn (URL) *</label>
          <input type="text" id="backup-url-input" placeholder="https://drive.google.com/..." required>
        </div>
        <button type="submit" class="btn btn-primary btn-submit">+ Thêm link dự phòng</button>
      </form>
    </div>
  `;
}

export function renderBackupLinks(data: AppData, storyId: number): string {
  const story = data.stories.find((s) => s.id === storyId);
  if (!story) return '';
  const canManage = getRoleInfo(data.session.currentUser?.role).canPublish;
  const links = story.backupLinks ?? [];
  if (links.length === 0) {
    return '<p class="empty-message">Chưa có link cloud dự phòng nào cho bộ truyện này.</p>';
  }
  return links
    .map((link) => {
      const safeUrl = isSafeHttpUrl(link.url) ? link.url : '#';
      const deleteBtn = canManage
        ? `<button type="button" class="btn btn-danger btn-sm" data-action="delete-backup-link" data-link-id="${escapeHtml(link.id)}">Xóa</button>`
        : '';
      return `
        <div class="backup-link-item">
          <div class="backup-link-info">
            <span class="cloud-badge">${escapeHtml(link.provider)}</span>
            <span class="backup-link-label">${escapeHtml(link.label || link.url)}</span>
          </div>
          <div class="backup-link-actions">
            <a class="btn btn-primary btn-sm backup-open-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">Mở Cloud</a>
            ${deleteBtn}
          </div>
        </div>
      `;
    })
    .join('');
}

/* ------------------------------------------------------------------ */
/* Auth UI                                                              */
/* ------------------------------------------------------------------ */

export function renderUserInfo(data: AppData): string {
  const user = data.session.currentUser;
  if (!user) return '';
  const roleInfo = getRoleInfo(user.role);
  return `<span>${escapeHtml(user.username)}</span><span class="badge-role ${roleInfo.badgeClass}">${escapeHtml(roleInfo.label)}</span>`;
}

/* ------------------------------------------------------------------ */
/* Full page (SSR)                                                       */
/* ------------------------------------------------------------------ */

export function renderPageBody(data: AppData, ui: ViewUi): string {
  const roleInfo = getRoleInfo(data.session.currentUser?.role);
  const loggedIn = data.session.currentUser !== null;
  const navClass = (tab: TabId, hidden: boolean) => {
    const classes = [hidden ? 'hidden' : '', ui.tab === tab ? 'active' : '']
      .filter(Boolean)
      .join(' ');
    return classes ? ` class="${classes}"` : '';
  };
  const sel = (value: string, current: string) =>
    value === current ? ' selected' : '';

  const readerVisible = ui.tab === 'reader';
  const storiesVisible = ui.tab === 'home' || ui.tab === 'local' || ui.tab === 'drafts';
  const teamsVisible = ui.tab === 'teams';
  const adminVisible = ui.tab === 'admin';
  const filterVisible = storiesVisible;
  const listTitle =
    ui.tab === 'drafts'
      ? 'Bản nháp đã lưu'
      : ui.tab === 'local'
        ? 'Tủ truyện đã lưu (Local)'
        : 'Danh sách truyện';

  const activeStory = data.stories.find((s) => s.id === ui.activeStoryId);
  const readerHtml =
    readerVisible && activeStory
      ? renderReaderBody(data, activeStory, ui.activeChapterIndex)
      : renderReaderBodyPlaceholder();
  const savedCount = data.session.savedIds.length;
  const draftsCount = data.stories.filter((s) => s.isDraft).length;

  return `<div id="main">
          <!-- Header -->
          <div id="header">
              <ul id="nav">
                  <li id="tab-home"${navClass('home', false)}>Trang chủ</li>
                  <li id="tab-teams"${navClass('teams', false)}>Nhóm dịch</li>
                  <li id="tab-local"${navClass('local', false)}>Local (<span id="saved-count">${savedCount}</span>)</li>
                  <li id="tab-drafts"${navClass('drafts', !roleInfo.canPublish)}>Bản nháp (<span id="drafts-count">${draftsCount}</span>)</li>
                  <li id="tab-admin"${navClass('admin', !roleInfo.canModerate)}>Quản trị</li>
              </ul>
              <ul id="user-menu">
                  <li><a href="#search">Tìm kiếm</a></li>
                  <li id="btn-open-create-story" class="btn-action-header${loggedIn && roleInfo.canPublish ? '' : ' hidden'}">+ Đăng truyện</li>
                  <li id="btn-open-add-chapter" class="btn-action-header btn-info-header${loggedIn && roleInfo.canPublish ? '' : ' hidden'}">+ Đăng chương</li>
                  <li id="user-info-item" class="user-info-item${loggedIn ? '' : ' hidden'}">${renderUserInfo(data)}</li>
                  <li id="btn-logout" class="btn-logout-header${loggedIn ? '' : ' hidden'}">Đăng xuất</li>
                  <li id="btn-open-auth"${loggedIn ? ' class="hidden"' : ''}>Đăng nhập</li>
              </ul>
          </div>

          <!-- Bộ lọc -->
          <div class="controls-container${filterVisible ? '' : ' hidden'}" id="filter-bar">
              <div class="control-group">
                  <label for="search">Tìm kiếm truyện</label>
                  <input type="text" id="search" placeholder="Nhập tên truyện..." value="${escapeHtml(ui.filters.keyword)}">
              </div>
              <div class="control-group">
                  <label for="genre">Thể loại</label>
                  <select id="genre">
                      <option value="all"${sel('all', ui.filters.genre)}>Tất cả thể loại</option>
                      ${GENRES.map((g) => `<option value="${escapeHtml(g)}"${sel(g, ui.filters.genre)}>${escapeHtml(g)}</option>`).join('')}
                  </select>
              </div>
              <div class="control-group">
                  <label for="status-filter">Trạng thái dịch</label>
                  <select id="status-filter">
                      <option value="all"${sel('all', ui.filters.status)}>Tất cả trạng thái</option>
                      <option value="ongoing"${sel('ongoing', ui.filters.status)}>Đang tiến hành</option>
                      <option value="completed"${sel('completed', ui.filters.status)}>Hoàn thành</option>
                      <option value="hiatus"${sel('hiatus', ui.filters.status)}>Tạm ngưng</option>
                  </select>
              </div>
              <div class="control-group">
                  <label for="length">Độ dài</label>
                  <select id="length">
                      <option value="all"${sel('all', ui.filters.length)}>Tất cả độ dài</option>
                      <option value="short"${sel('short', ui.filters.length)}>Ngắn (&lt;10k từ)</option>
                      <option value="medium"${sel('medium', ui.filters.length)}>Vừa (10k - 50k từ)</option>
                      <option value="long"${sel('long', ui.filters.length)}>Dài (&gt;50k từ)</option>
                  </select>
              </div>
              <div class="control-group">
                  <label for="team-filter">Nhóm dịch</label>
                  <select id="team-filter">${renderTeamFilterOptions(data, ui.filters.teamId)}</select>
              </div>
              <div class="control-group">
                  <label for="age-filter">Độ tuổi</label>
                  <select id="age-filter">
                      <option value="all"${sel('all', ui.filters.age)}>Tất cả độ tuổi</option>
                      <option value="13+"${sel('13+', ui.filters.age)}>13+</option>
                      <option value="16+"${sel('16+', ui.filters.age)}>16+</option>
                      <option value="18+"${sel('18+', ui.filters.age)}>18+</option>
                  </select>
              </div>
              <div class="control-group">
                  <label for="content-tag-filter">Nhãn AI / Dịch</label>
                  <select id="content-tag-filter">
                      <option value="all"${sel('all', ui.filters.contentTag)}>Tất cả nhãn</option>
                      <option value="ai_story"${sel('ai_story', ui.filters.contentTag)}>Truyện AI</option>
                      <option value="ai_translated"${sel('ai_translated', ui.filters.contentTag)}>Dịch bởi AI</option>
                      <option value="google_translated"${sel('google_translated', ui.filters.contentTag)}>Google Dịch</option>
                  </select>
              </div>
              <button class="btn-reset" id="btn-reset-filters">Đặt lại</button>
          </div>

          <!-- Khu vực Truyện -->
          <div class="container${storiesVisible ? '' : ' hidden'}" id="stories-section">
              <div class="section-header">
                  <h2 class="section-title" id="list-title">${listTitle}</h2>
              </div>
              <div class="grid-layout" id="story-grid">${renderStoryGrid(data, ui.tab, ui.filters)}</div>
          </div>

          <!-- Khu vực Nhóm dịch -->
          <div class="container${teamsVisible ? '' : ' hidden'}" id="teams-section">
              <div class="section-header">
                  <h2 class="section-title">Danh sách Nhóm dịch</h2>
                  <button class="btn btn-success btn-auto${loggedIn && roleInfo.canPublish ? '' : ' hidden'}" id="btn-open-create-team">+ Tạo nhóm dịch mới</button>
              </div>
              <div class="grid-layout" id="teams-grid">${renderTeamsGrid(data)}</div>
          </div>

          <!-- Khu vực Quản trị (Admin) -->
          <div class="container${adminVisible ? '' : ' hidden'}" id="admin-section">
              <div class="section-header">
                  <h2 class="section-title">Bảng điều khiển Quản trị (Admin)</h2>
                  <button class="btn btn-warning btn-auto${loggedIn && roleInfo.canResetData ? '' : ' hidden'}" id="btn-admin-reset-data">Khôi phục dữ liệu mẫu</button>
              </div>
              <div class="admin-stats" id="admin-stats">${renderAdminStats(data)}</div>
              <div class="admin-block">
                  <h3 class="admin-block-title">Quản lý Truyện</h3>
                  <div class="admin-table-wrap">
                      <table class="admin-table">
                          <thead><tr><th>Tên truyện</th><th>Thể loại</th><th>Trạng thái</th><th>Số chương</th><th>Thao tác</th></tr></thead>
                          <tbody id="admin-stories-tbody">${renderAdminStoriesRows(data)}</tbody>
                      </table>
                  </div>
              </div>
              <div class="admin-block">
                  <h3 class="admin-block-title">Quản lý Nhóm dịch</h3>
                  <div class="admin-table-wrap">
                      <table class="admin-table">
                          <thead><tr><th>Ký hiệu</th><th>Tên nhóm</th><th>Thành lập</th><th>Số truyện</th><th>Thao tác</th></tr></thead>
                          <tbody id="admin-teams-tbody">${renderAdminTeamsRows(data)}</tbody>
                      </table>
                  </div>
              </div>
              <div class="admin-block">
                  <h3 class="admin-block-title">Lịch Đăng / Xóa truyện</h3>
                  <form class="schedule-delete-form" id="schedule-delete-form">
                      <div class="control-group">
                          <label for="schedule-delete-story-select">Chọn truyện cần hẹn xóa</label>
                          <select id="schedule-delete-story-select">${renderTargetStoryOptions(data)}</select>
                      </div>
                      <div class="control-group">
                          <label for="schedule-delete-time">Thời gian xóa *</label>
                          <input type="datetime-local" id="schedule-delete-time" required>
                      </div>
                      <button type="submit" class="btn btn-danger btn-auto">Lên lịch xóa</button>
                  </form>
                  <div class="admin-table-wrap">
                      <table class="admin-table">
                          <thead><tr><th>Loại</th><th>Tên truyện</th><th>Thời gian hẹn</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                          <tbody id="admin-schedule-tbody">${renderScheduleRows(data)}</tbody>
                      </table>
                  </div>
              </div>
          </div>

          <!-- Khu vực Đọc truyện (Full-page Reader) -->
          <div class="reader-container${readerVisible ? '' : ' hidden'}" id="reader-section">${readerHtml}</div>
      </div>

      <!-- Modal Tạo Nhóm Dịch -->
      <div class="modal" id="create-team-modal">
        <div class="modal-content modal-content--sm">
          <span class="close-btn" data-close-modal="create-team-modal">&times;</span>
          <h2>Tạo Nhóm Dịch Mới</h2>
          <form class="form-grid" id="create-team-form">
            <div class="control-group"><label for="new-team-name">Tên nhóm dịch *</label><input type="text" id="new-team-name" placeholder="Ví dụ: Ánh Trăng Team" required></div>
            <div class="form-row">
              <div class="control-group"><label for="new-team-short">Ký hiệu (2 ký tự) *</label><input type="text" id="new-team-short" maxlength="2" placeholder="VD: AT" required></div>
              <div class="control-group"><label for="new-team-year">Năm thành lập</label><input type="text" id="new-team-year" value="2026" required></div>
            </div>
            <div class="control-group"><label for="new-team-desc">Giới thiệu nhóm</label><textarea id="new-team-desc" rows="3" placeholder="Thế mạnh dịch thuật của nhóm..."></textarea></div>
            <button type="submit" class="btn btn-primary btn-submit">Tạo nhóm dịch</button>
          </form>
        </div>
      </div>

      <!-- Modal Đăng Truyện Mới -->
      <div class="modal" id="create-story-modal">
        <div class="modal-content">
          <span class="close-btn" data-close-modal="create-story-modal">&times;</span>
          <h2>Đăng Truyện Mới</h2>
          <form class="form-grid" id="create-story-form">
            <div class="control-group"><label for="new-story-title">Tên truyện *</label><input type="text" id="new-story-title" placeholder="Nhập tên bộ truyện..." required></div>
            <div class="form-row">
              <div class="control-group"><label for="new-story-author">Tác giả</label><input type="text" id="new-story-author" placeholder="Tên tác giả..."></div>
              <div class="control-group"><label for="new-story-license">Bản quyền (Licence)</label><select id="new-story-license">${renderLicenseOptions()}</select></div>
            </div>
            <div class="control-group"><label for="new-story-ebook-url">Link bản điện tử (Nếu có)</label><input type="text" id="new-story-ebook-url" placeholder="https://bookwalker.jp/... hoặc link mua/đọc chính thực"></div>
            <div class="form-row">
              <div class="control-group"><label for="new-story-genre">Thể loại</label><select id="new-story-genre">${renderGenreOptions()}</select></div>
              <div class="control-group"><label for="new-story-status">Trạng thái dịch</label><select id="new-story-status"><option value="ongoing">Đang tiến hành</option><option value="completed">Hoàn thành</option><option value="hiatus">Tạm ngưng</option></select></div>
            </div>
            <div class="form-row">
              <div class="control-group"><label for="new-story-length">Ước tính độ dài</label><select id="new-story-length"><option value="short">Ngắn (&lt;10k từ)</option><option value="medium">Vừa (10k - 50k từ)</option><option value="long">Dài (&gt;50k từ)</option></select></div>
              <div class="control-group"><label for="new-story-collab">Hình thức nhóm dịch</label><select id="new-story-collab"><option value="solo">Độc lập (1 hoặc nhiều bản dịch riêng)</option><option value="coop">Hợp tác dịch (Co-op)</option></select></div>
            </div>
            <div class="control-group"><label for="new-story-age">Độ tuổi đọc được</label><select id="new-story-age"><option value="all">Mọi lứa tuổi</option><option value="13+">13+</option><option value="16+">16+</option><option value="18+">18+</option></select></div>
            <div class="control-group">
              <label>Nhãn nội dung / Dịch thuật (Tùy chọn)</label>
              <div class="checkbox-group">
                <label class="checkbox-item"><input type="checkbox" name="storyContentTags" value="ai_story"> Truyện AI</label>
                <label class="checkbox-item"><input type="checkbox" name="storyContentTags" value="ai_translated"> Dịch bởi AI</label>
                <label class="checkbox-item"><input type="checkbox" name="storyContentTags" value="google_translated"> Google Dịch</label>
              </div>
            </div>
            <div class="control-group"><label>Chọn nhóm dịch tham gia (Có thể chọn nhiều nhóm) *</label><div class="checkbox-group" id="story-teams-checkboxes">${renderTeamCheckboxes(data, 'storyTeams')}</div></div>
            <div class="control-group"><label for="new-story-desc">Tóm tắt nội dung</label><textarea id="new-story-desc" rows="2" placeholder="Giới thiệu ngắn gọn về truyện..."></textarea></div>
            <div class="control-group">
              <label for="new-story-chapters">Nội dung chương mở đầu (Có thể nhập nhiều chương bằng dấu ===) *</label>
              <textarea id="new-story-chapters" rows="5" placeholder="Chương 1: Tên chương&#10;Nội dung chương 1...&#10;===&#10;Chương 2: Tên chương&#10;Nội dung chương 2..." required></textarea>
              <span class="helper-text">Mẹo: Ngăn cách nhiều chương bằng dòng <b>===</b>. Dòng đầu tiên mỗi phần sẽ là tiêu đề chương.</span>
            </div>
            <div class="control-group"><label for="new-story-schedule">Hẹn giờ đăng truyện (Tùy chọn - để trống để đăng ngay)</label><input type="datetime-local" id="new-story-schedule"></div>
            <div class="card-actions">
              <button type="button" class="btn btn-secondary btn-submit" id="btn-save-draft">Lưu bản nháp</button>
              <button type="submit" class="btn btn-primary btn-submit">Đăng truyện</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Modal Đăng Thêm Chương -->
      <div class="modal" id="add-chapter-modal">
        <div class="modal-content">
          <span class="close-btn" data-close-modal="add-chapter-modal">&times;</span>
          <h2>Đăng Thêm Chương (Hỗ trợ đăng nhiều chương)</h2>
          <form class="form-grid" id="add-chapter-form">
            <div class="form-row">
              <div class="control-group"><label for="target-story-select">Chọn truyện cần đăng chương *</label><select id="target-story-select">${renderTargetStoryOptions(data)}</select></div>
              <div class="control-group"><label for="chapter-team-select">Nhóm dịch đăng chương này</label><select id="chapter-team-select">${renderChapterTeamOptions(data)}</select></div>
            </div>
            <div class="control-group"><label for="update-story-status">Cập nhật trạng thái dịch của truyện</label><select id="update-story-status"><option value="keep">-- Giữ nguyên trạng thái hiện tại --</option><option value="ongoing">Đang tiến hành</option><option value="completed">Hoàn thành</option><option value="hiatus">Tạm ngưng</option></select></div>
            <div class="control-group"><label for="batch-chapters-input">Nội dung các chương mới *</label><textarea id="batch-chapters-input" rows="8" placeholder="Chương 2: Cuộc chạm trán&#10;Nội dung chương 2...&#10;===&#10;Chương 3: Bí mật hé lộ&#10;Nội dung chương 3..." required></textarea><span class="helper-text">Để đăng nhiều chương cùng lúc, hãy ngăn cách mỗi chương bằng dấu <b>===</b> trên một dòng riêng.</span></div>
            <button type="submit" class="btn btn-primary btn-submit">Xuất bản các chương</button>
          </form>
        </div>
      </div>

      <!-- Modal Chỉnh sửa Truyện (Admin) -->
      <div class="modal" id="edit-story-modal">
        <div class="modal-content">
          <span class="close-btn" data-close-modal="edit-story-modal">&times;</span>
          <h2>Chỉnh sửa Truyện</h2>
          <form class="form-grid" id="edit-story-form">
            <input type="hidden" id="edit-story-id">
            <div class="control-group"><label for="edit-story-title">Tên truyện *</label><input type="text" id="edit-story-title" required></div>
            <div class="form-row">
              <div class="control-group"><label for="edit-story-author">Tác giả</label><input type="text" id="edit-story-author" placeholder="Tên tác giả..."></div>
              <div class="control-group"><label for="edit-story-license">Bản quyền (Licence)</label><select id="edit-story-license">${renderLicenseOptions()}</select></div>
            </div>
            <div class="control-group"><label for="edit-story-ebook-url">Link bản điện tử (Nếu có)</label><input type="text" id="edit-story-ebook-url" placeholder="https://..."></div>
            <div class="form-row">
              <div class="control-group"><label for="edit-story-genre">Thể loại</label><select id="edit-story-genre">${renderGenreOptions()}</select></div>
              <div class="control-group"><label for="edit-story-status">Trạng thái dịch</label><select id="edit-story-status"><option value="ongoing">Đang tiến hành</option><option value="completed">Hoàn thành</option><option value="hiatus">Tạm ngưng</option></select></div>
            </div>
            <div class="form-row">
              <div class="control-group"><label for="edit-story-length">Ước tính độ dài</label><select id="edit-story-length"><option value="short">Ngắn (&lt;10k từ)</option><option value="medium">Vừa (10k - 50k từ)</option><option value="long">Dài (&gt;50k từ)</option></select></div>
              <div class="control-group"><label for="edit-story-collab">Hình thức nhóm dịch</label><select id="edit-story-collab"><option value="solo">Độc lập (1 hoặc nhiều bản dịch riêng)</option><option value="coop">Hợp tác dịch (Co-op)</option></select></div>
            </div>
            <div class="control-group"><label for="edit-story-age">Độ tuổi đọc được</label><select id="edit-story-age"><option value="all">Mọi lứa tuổi</option><option value="13+">13+</option><option value="16+">16+</option><option value="18+">18+</option></select></div>
            <div class="control-group"><label>Nhãn nội dung / Dịch thuật</label><div class="checkbox-group">
              <label class="checkbox-item"><input type="checkbox" name="editStoryContentTags" value="ai_story"> Truyện AI</label>
              <label class="checkbox-item"><input type="checkbox" name="editStoryContentTags" value="ai_translated"> Dịch bởi AI</label>
              <label class="checkbox-item"><input type="checkbox" name="editStoryContentTags" value="google_translated"> Google Dịch</label>
            </div></div>
            <div class="control-group"><label>Nhóm dịch tham gia *</label><div class="checkbox-group" id="edit-story-teams-checkboxes">${renderTeamCheckboxes(data, 'editStoryTeams')}</div></div>
            <div class="control-group"><label for="edit-story-desc">Tóm tắt nội dung</label><textarea id="edit-story-desc" rows="2"></textarea></div>
            <div class="control-group"><label>Quản lý danh sách chương</label><div class="chapter-manage-list" id="edit-story-chapters-list"></div></div>
            <button type="submit" class="btn btn-primary btn-submit">Lưu thay đổi</button>
          </form>
        </div>
      </div>

      <!-- Modal Tải truyện & Link Cloud dự phòng -->
      <div class="modal" id="download-modal">
        <div class="modal-content modal-content--sm">
          <span class="close-btn" data-close-modal="download-modal">&times;</span>
          <div id="download-modal-body"></div>
        </div>
      </div>

      <!-- Modal Đăng nhập -->
      <div class="modal" id="auth-modal">
        <div class="modal-content modal-content--xs">
          <span class="close-btn" data-close-modal="auth-modal">&times;</span>
          <h2 id="auth-title">Đăng nhập</h2>
          <form class="form-grid" id="auth-form">
            <input type="text" id="auth-username" placeholder="Tên tài khoản" required>
            <input type="password" id="auth-password" placeholder="Mật khẩu" required>
            <span class="helper-text">
              Tài khoản mẫu:<br>
              • <b>admin</b> / <b>admin123</b> (Admin - Toàn quyền)<br>
              • <b>mod</b> / <b>mod123</b> (Kiểm duyệt - Quản lý truyện &amp; nhóm)<br>
              • <b>translator</b> / <b>trans123</b> (Dịch giả - Đăng truyện &amp; chương)<br>
              • Tên khác bất kỳ (Độc giả - Đọc &amp; lưu truyện)
            </span>
            <button type="submit" class="btn btn-primary btn-submit">Xác nhận</button>
          </form>
        </div>
      </div>`;
}

export function renderPage(data: AppData, ui: ViewUi, assets: AssetTags): string {
  const ssrData = { data, ui };
  return `<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Web Đọc Truyện Đa Nhóm Dịch</title>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg">
    ${assets.styles}
</head>
<body>
    <div id="app">
      ${renderPageBody(data, ui)}
    </div>

    <script id="__SSR_DATA__" type="application/json">${escapeJsonForScript(ssrData)}</script>
    ${assets.scripts}
</body>
</html>`;
}

function renderReaderBodyPlaceholder(): string {
  return `
    <div class="reader-top-bar">
      <button class="btn btn-secondary btn-auto" id="btn-reader-back">&laquo; Quay lại danh sách</button>
      <div class="reader-settings">
        <button class="btn btn-primary btn-sm" id="btn-reader-download">Tải truyện / Cloud</button>
        <button class="btn btn-secondary btn-sm" id="btn-font-dec" title="Giảm cỡ chữ">A-</button>
        <button class="btn btn-secondary btn-sm" id="btn-font-inc" title="Tăng cỡ chữ">A+</button>
        <select id="reader-theme-select" aria-label="Giao diện đọc">
          <option value="dark">Nền Tối</option><option value="sepia">Nền Sepia</option><option value="light">Nền Sáng</option>
        </select>
      </div>
    </div>
    <div class="reader-surface" id="reader-surface">
      <div class="reader-header">
        <div class="reader-header-top"><div><h1 id="reader-title">Tên truyện</h1><div class="teams-info reader-teams" id="reader-teams"></div></div><span class="reader-progress-pill" id="reader-progress-pill">Đã đọc: 0/0 chương</span></div>
        <div class="tags" id="reader-tags"></div>
      </div>
      <div class="reader-nav">
        <button class="btn btn-secondary" id="prev-chap-btn">&laquo; Chương trước</button>
        <select id="chapter-select" class="chapter-select"></select>
        <button class="btn btn-secondary" id="next-chap-btn">Chương sau &raquo;</button>
      </div>
      <div class="translation-variant-bar hidden" id="translation-variant-bar"><label for="translation-variant-select"><strong>Chọn bản dịch:</strong></label><select id="translation-variant-select"></select></div>
      <div class="reader-chapter-bar">
        <h2 id="chapter-heading" class="chapter-heading"></h2>
        <div class="read-status-group"><span class="badge-read" id="chapter-read-badge">✓ Đã đọc</span><button class="btn btn-secondary btn-sm" id="btn-toggle-read">Đánh dấu chưa đọc</button></div>
      </div>
      <div class="reader-paragraphs" id="reader-paragraphs"></div>
      <div class="reader-nav">
        <button class="btn btn-secondary" id="prev-chap-btn-bottom">&laquo; Chương trước</button>
        <button class="btn btn-secondary" id="next-chap-btn-bottom">Chương sau &raquo;</button>
      </div>
    </div>
  `;
}
