import { getRoleInfo, SAMPLE_ACCOUNTS } from '../shared/constants.ts';
import { freshDefaultData } from '../shared/defaults.ts';
import {
  createDefaultSession,
  type AppData,
  type ScheduledTask,
} from '../shared/types.ts';

const STORAGE_KEY = 'light_novel_ssr_v1';

function createInitialAppData(): AppData {
  const { teams, stories } = freshDefaultData();
  return {
    translationTeams: teams,
    stories,
    scheduledTasks: [],
    session: createDefaultSession(),
  };
}

let cachedData: AppData | null = null;

function persistToStorage(data: AppData): void {
  cachedData = data;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / privacy mode errors; keep in-memory cache.
  }
}

export function getLocalAppData(): AppData {
  if (cachedData) return cachedData;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppData>;
      const defaults = createInitialAppData();
      const session = parsed.session;
      cachedData = {
        translationTeams: Array.isArray(parsed.translationTeams)
          ? parsed.translationTeams
          : defaults.translationTeams,
        stories: Array.isArray(parsed.stories) ? parsed.stories : defaults.stories,
        scheduledTasks: Array.isArray(parsed.scheduledTasks)
          ? parsed.scheduledTasks
          : [],
        session: {
          currentUser: session?.currentUser ?? null,
          savedIds: Array.isArray(session?.savedIds) ? session.savedIds : [],
          readProgress:
            session?.readProgress && typeof session.readProgress === 'object'
              ? session.readProgress
              : {},
          notes: Array.isArray(session?.notes) ? session.notes : [],
          readerFontSize:
            typeof session?.readerFontSize === 'number'
              ? session.readerFontSize
              : 17,
          readerTheme:
            session?.readerTheme === 'sepia' || session?.readerTheme === 'light'
              ? session.readerTheme
              : 'dark',
        },
      };
      return cachedData;
    }
  } catch {
    // Corrupt localStorage - fall back to fresh sample data.
  }
  const initial = createInitialAppData();
  persistToStorage(initial);
  return initial;
}

function applyTask(data: AppData, task: ScheduledTask, seedOffset = 0): void {
  if (task.executed) return;
  if (task.action === 'publish_story' && task.storyPayload) {
    data.stories.unshift({
      id: Date.now() + seedOffset,
      ...structuredClone(task.storyPayload),
    });
  } else if (
    task.action === 'delete_story' &&
    task.targetStoryId !== undefined
  ) {
    data.stories = data.stories.filter((s) => s.id !== task.targetStoryId);
    data.session.savedIds = data.session.savedIds.filter(
      (id) => id !== task.targetStoryId,
    );
  }
  task.executed = true;
  task.executedAt = new Date().toISOString();
}

export function processLocalDueTasks(): { data: AppData; executed: number } {
  const data = getLocalAppData();
  const now = Date.now();
  let executed = 0;
  data.scheduledTasks.forEach((task, idx) => {
    if (task.executed) return;
    const due = new Date(task.scheduledAt).getTime();
    if (!Number.isNaN(due) && due <= now) {
      applyTask(data, task, idx);
      executed++;
    }
  });
  if (executed > 0) persistToStorage(data);
  return { data, executed };
}

export function saveLocalAppData(incoming: Partial<AppData>): AppData {
  processLocalDueTasks();
  const data = getLocalAppData();

  const beforeShared = JSON.stringify([
    data.translationTeams,
    data.stories,
    data.scheduledTasks,
  ]);
  const afterShared = JSON.stringify([
    incoming.translationTeams ?? data.translationTeams,
    incoming.stories ?? data.stories,
    incoming.scheduledTasks ?? data.scheduledTasks,
  ]);

  const role = getRoleInfo(data.session.currentUser?.role);
  if (beforeShared !== afterShared && !role.canPublish) {
    throw new Error(
      'Bạn cần quyền Dịch giả trở lên để thay đổi dữ liệu dùng chung.',
    );
  }

  if (Array.isArray(incoming.translationTeams)) {
    data.translationTeams = incoming.translationTeams;
  }
  if (Array.isArray(incoming.stories)) {
    data.stories = incoming.stories;
  }
  if (Array.isArray(incoming.scheduledTasks)) {
    data.scheduledTasks = incoming.scheduledTasks;
  }
  if (incoming.session) {
    const s = incoming.session;
    const currentUser = data.session.currentUser;
    data.session.savedIds = Array.isArray(s.savedIds) ? s.savedIds : [];
    data.session.readProgress =
      s.readProgress && typeof s.readProgress === 'object' ? s.readProgress : {};
    data.session.notes = Array.isArray(s.notes) ? s.notes : [];
    data.session.readerFontSize =
      typeof s.readerFontSize === 'number' ? s.readerFontSize : 17;
    data.session.readerTheme =
      s.readerTheme === 'sepia' || s.readerTheme === 'light'
        ? s.readerTheme
        : 'dark';
    data.session.currentUser = currentUser;
  }

  persistToStorage(data);
  processLocalDueTasks();
  return getLocalAppData();
}

export function localLogin(username: string, password: string): AppData {
  const cleanUser = username.trim();
  if (!cleanUser || !password) {
    throw new Error('Thiếu thông tin đăng nhập');
  }
  const preset = SAMPLE_ACCOUNTS[cleanUser.toLowerCase()];
  if (preset && password !== preset.password) {
    throw new Error(`Sai mật khẩu tài khoản ${preset.label}!`);
  }
  const data = getLocalAppData();
  data.session.currentUser = {
    username: cleanUser,
    role: preset?.role ?? 'reader',
  };
  persistToStorage(data);
  return data;
}

export function localLogout(): AppData {
  const data = getLocalAppData();
  data.session.currentUser = null;
  persistToStorage(data);
  return data;
}

export function runLocalTaskNow(taskId: string): AppData {
  const data = getLocalAppData();
  const role = getRoleInfo(data.session.currentUser?.role);
  const task = data.scheduledTasks.find((t) => t.id === taskId);
  if (!role.canModerate || !task || task.executed) {
    throw new Error('Không thể thực thi tác vụ.');
  }
  applyTask(data, task, 0);
  persistToStorage(data);
  return data;
}

export function resetLocalData(): AppData {
  const data = getLocalAppData();
  const role = getRoleInfo(data.session.currentUser?.role);
  if (!role.canResetData) {
    throw new Error('Chỉ Admin mới có quyền khôi phục dữ liệu mẫu!');
  }
  const { teams, stories } = freshDefaultData();
  data.translationTeams = teams;
  data.stories = stories;
  data.scheduledTasks = [];
  data.session.savedIds = [];
  persistToStorage(data);
  return data;
}
