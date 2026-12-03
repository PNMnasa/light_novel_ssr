import type { Chapter, Story } from './types.ts';

/** Parse raw batch text separated by "===" into Chapter objects. */
export function parseBatchChapters(
  rawText: string,
  defaultTeamId: string,
  startNumber = 1,
): Chapter[] {
  const blocks = rawText
    .split(/\n===\n|===/)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);

  return blocks.map((block, index) => {
    const lines = block.split('\n');
    const firstLine = (lines[0] ?? '').trim();
    const content = lines.slice(1).join('\n').trim() || firstLine;
    const title =
      lines.length > 1 ? firstLine : `Chương ${startNumber + index}`;
    return { title, teamId: defaultTeamId, content };
  });
}

export interface ChapterGroup {
  key: string;
  label: string;
  variants: { chapter: Chapter; rawIndex: number }[];
}

export function getChapterGroupKey(chapter: Chapter, rawIndex: number): string {
  const match = chapter.title.match(/^\s*chương\s*(\d+)/i);
  return match ? `chap-${match[1]}` : `raw-${rawIndex}`;
}

export function getCleanGroupTitle(title: string): string {
  return title.replace(/\s*\[bản\s+[^\]]+\]\s*$/i, '').trim() || title;
}

/** Group chapters by number so multiple translation variants share one entry. */
export function groupChapters(story: Story): ChapterGroup[] {
  const groups: ChapterGroup[] = [];
  const byKey = new Map<string, ChapterGroup>();

  story.chapters.forEach((chapter, rawIndex) => {
    const key = getChapterGroupKey(chapter, rawIndex);
    let group = byKey.get(key);
    if (!group) {
      group = {
        key,
        label: getCleanGroupTitle(chapter.title),
        variants: [],
      };
      byKey.set(key, group);
      groups.push(group);
    }
    group.variants.push({ chapter, rawIndex });
  });

  return groups;
}

export function splitParagraphs(content: string): string[] {
  return content
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}
