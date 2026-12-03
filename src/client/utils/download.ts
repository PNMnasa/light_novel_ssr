import { getStatusInfo } from '../../shared/constants.ts';
import { escapeHtml, sanitizeFileName } from '../../shared/html.ts';
import { getTeamName } from '../state.ts';
import type { Story } from '../../shared/types.ts';

function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadStoryAsTxt(story: Story): void {
  const teams = story.teamIds.map(getTeamName).join(', ');
  const status = getStatusInfo(story.status).text;

  const header = [
    `TÊN TRUYỆN: ${story.title}`,
    `THỂ LOẠI: ${story.genre}`,
    `TRẠNG THÁI: ${status}`,
    `NHÓM DỊCH: ${teams}`,
    `MÔ TẢ: ${story.desc}`,
    '========================================',
    '',
  ].join('\n');

  const body = story.chapters
    .map(
      (ch) =>
        `${ch.title} (Nhóm dịch: ${getTeamName(ch.teamId)})\n----------------------------------------\n${ch.content}\n`,
    )
    .join('\n========================================\n\n');

  triggerFileDownload(
    `${sanitizeFileName(story.title) || 'truyen'}.txt`,
    header + body,
    'text/plain;charset=utf-8',
  );
}

export function downloadStoryAsHtml(story: Story): void {
  const teams = story.teamIds.map(getTeamName).join(', ');
  const status = getStatusInfo(story.status).text;

  const chaptersHtml = story.chapters
    .map(
      (ch) => `
      <section class="chapter">
        <h2>${escapeHtml(ch.title)}</h2>
        <p class="chapter-meta">Nhóm dịch: ${escapeHtml(getTeamName(ch.teamId))}</p>
        <div class="chapter-content">${escapeHtml(ch.content).replace(/\n/g, '<br>')}</div>
      </section>
    `,
    )
    .join('\n');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(story.title)}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, sans-serif; max-width: 820px; margin: 40px auto; padding: 0 20px; background: #141414; color: #e9ecef; line-height: 1.8; }
    h1 { color: #4dabf7; margin-bottom: 8px; }
    .meta { color: #adb5bd; font-size: 14px; margin-bottom: 16px; }
    .desc { background: #1f1f1f; padding: 14px; border-radius: 8px; border-left: 4px solid #4dabf7; margin-bottom: 32px; }
    .chapter { margin-bottom: 40px; padding-bottom: 24px; border-bottom: 1px solid #333; }
    .chapter h2 { color: #74c0fc; margin-bottom: 4px; }
    .chapter-meta { font-size: 13px; color: #868e96; margin-bottom: 14px; }
    .chapter-content { font-size: 17px; }
  </style>
</head>
<body>
  <h1>${escapeHtml(story.title)}</h1>
  <div class="meta">Thể loại: ${escapeHtml(story.genre)} • Trạng thái: ${escapeHtml(status)} • Nhóm dịch: ${escapeHtml(teams)}</div>
  <div class="desc">${escapeHtml(story.desc)}</div>
  ${chaptersHtml}
</body>
</html>`;

  triggerFileDownload(
    `${sanitizeFileName(story.title) || 'truyen'}.html`,
    html,
    'text/html;charset=utf-8',
  );
}
