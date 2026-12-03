import fs from 'node:fs';
import path from 'node:path';
import { freshDefaultData } from '../shared/defaults.ts';
import {
  createDefaultSession,
  type AppData,
  type Database,
  type ScheduledTask,
  type SessionData,
} from '../shared/types.ts';

export const SESSION_COOKIE = 'ln_sid';

function dataFilePath(): string {
  const dir = process.env['LN_DATA_DIR'] || path.join(process.cwd(), 'data');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'db.json');
}

function emptyDatabase(): Database {
  const { teams, stories } = freshDefaultData();
  return { teams, stories, scheduledTasks: [], sessions: {} };
}

let database: Database | null = null;

export function getDatabase(): Database {
  if (database) return database;
  const file = dataFilePath();
  try {
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<Database>;
      database = {
        teams: parsed.teams ?? [],
        stories: parsed.stories ?? [],
        scheduledTasks: parsed.scheduledTasks ?? [],
        sessions: parsed.sessions ?? {},
      };
      return database;
    }
  } catch {
    // Corrupt file - fall back to fresh sample data.
  }
  database = emptyDatabase();
  saveDatabase();
  return database;
}

export function saveDatabase(): void {
  if (!database) return;
  const file = dataFilePath();
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(database, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(value);
  }
  return result;
}

export interface RequestContext {
  sid: string;
  session: SessionData;
  isNewSession: boolean;
}

export function getRequestContext(cookieHeader?: string): RequestContext {
  const db = getDatabase();
  const cookies = parseCookies(cookieHeader);
  const existingSid = cookies[SESSION_COOKIE];
  if (existingSid && db.sessions[existingSid]) {
    return {
      sid: existingSid,
      session: db.sessions[existingSid],
      isNewSession: false,
    };
  }
  const sid = existingSid || `s${Date.now()}${Math.random().toString(36).slice(2, 10)}`;
  const session = createDefaultSession();
  db.sessions[sid] = session;
  saveDatabase();
  return { sid, session, isNewSession: true };
}

export function getAppData(ctx: RequestContext): AppData {
  const db = getDatabase();
  return {
    translationTeams: db.teams,
    stories: db.stories,
    scheduledTasks: db.scheduledTasks,
    session: ctx.session,
  };
}

/** Persist data pushed from the hydrated client. */
export function saveAppData(
  ctx: RequestContext,
  incoming: Partial<AppData>,
): void {
  const db = getDatabase();
  if (Array.isArray(incoming.translationTeams)) db.teams = incoming.translationTeams;
  if (Array.isArray(incoming.stories)) db.stories = incoming.stories;
  if (Array.isArray(incoming.scheduledTasks)) {
    db.scheduledTasks = incoming.scheduledTasks;
  }
  if (incoming.session) {
    const s = incoming.session;
    const currentUser = ctx.session.currentUser;
    ctx.session.savedIds = Array.isArray(s.savedIds) ? s.savedIds : [];
    ctx.session.readProgress =
      s.readProgress && typeof s.readProgress === 'object' ? s.readProgress : {};
    ctx.session.notes = Array.isArray(s.notes) ? s.notes : [];
    ctx.session.readerFontSize =
      typeof s.readerFontSize === 'number' ? s.readerFontSize : 17;
    ctx.session.readerTheme =
      s.readerTheme === 'sepia' || s.readerTheme === 'light'
        ? s.readerTheme
        : 'dark';
    // currentUser is intentionally preserved - only /api/auth/login changes it.
    if (currentUser !== undefined) ctx.session.currentUser = currentUser;
  }
  saveDatabase();
}

function applyTask(task: ScheduledTask, seedOffset = 0): void {
  if (task.executed) return;
  const db = getDatabase();
  if (task.action === 'publish_story' && task.storyPayload) {
    db.stories.unshift({
      id: Date.now() + seedOffset,
      ...structuredClone(task.storyPayload),
    });
  } else if (task.action === 'delete_story' && task.targetStoryId !== undefined) {
    db.stories = db.stories.filter((s) => s.id !== task.targetStoryId);
    for (const session of Object.values(db.sessions)) {
      session.savedIds = session.savedIds.filter(
        (id) => id !== task.targetStoryId,
      );
    }
  }
  task.executed = true;
  task.executedAt = new Date().toISOString();
}

/** Execute every task whose scheduled time has passed. */
export function processDueTasks(): number {
  const db = getDatabase();
  const now = Date.now();
  let count = 0;
  db.scheduledTasks.forEach((task, idx) => {
    if (task.executed) return;
    const due = new Date(task.scheduledAt).getTime();
    if (!Number.isNaN(due) && due <= now) {
      applyTask(task, idx);
      count++;
    }
  });
  if (count > 0) saveDatabase();
  return count;
}

export function executeTaskNow(taskId: string): boolean {
  const db = getDatabase();
  const task = db.scheduledTasks.find((t) => t.id === taskId);
  if (!task || task.executed) return false;
  applyTask(task, 0);
  saveDatabase();
  return true;
}

export function resetSampleData(): void {
  const db = getDatabase();
  const { teams, stories } = freshDefaultData();
  db.teams = teams;
  db.stories = stories;
  db.scheduledTasks = [];
  for (const session of Object.values(db.sessions)) {
    session.savedIds = [];
  }
  saveDatabase();
}
