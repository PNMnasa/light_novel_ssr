import type { AppData } from '../shared/types.ts';
import {
  getLocalAppData,
  localLogin,
  localLogout,
  processLocalDueTasks,
  resetLocalData,
  runLocalTaskNow,
  saveLocalAppData,
} from './localStore.ts';
import { applyServerData, isStaticMode, viewData } from './state.ts';

interface ApiResponse {
  ok: boolean;
  data?: AppData;
  error?: string;
}

async function post<T extends ApiResponse>(
  url: string,
  body?: unknown,
): Promise<T> {
  const init: RequestInit = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  const response = await fetch(url, init);
  const json = (await response.json()) as T;
  if (!response.ok || !json.ok) {
    throw new Error(json.error ?? `Request failed (${response.status})`);
  }
  return json;
}

/** Push the hydrated state to the server (or localStorage in static mode). */
export async function persist(): Promise<boolean> {
  try {
    if (isStaticMode) {
      applyServerData(saveLocalAppData(viewData()));
      return true;
    }
    const result = await post<ApiResponse>('/api/state', viewData());
    if (result.data) applyServerData(result.data);
    return true;
  } catch (error) {
    alert(error instanceof Error ? error.message : 'Không thể lưu dữ liệu.');
    return false;
  }
}

/** Fire-and-forget variant for lightweight interactions. */
export function persistSoon(): void {
  void persist();
}

export async function fetchState(): Promise<AppData | null> {
  if (isStaticMode) {
    processLocalDueTasks();
    return getLocalAppData();
  }
  try {
    const response = await fetch('/api/state');
    const json = (await response.json()) as ApiResponse;
    if (!response.ok || !json.ok || !json.data) return null;
    return json.data;
  } catch {
    return null;
  }
}

export async function loginRequest(
  username: string,
  password: string,
): Promise<AppData> {
  if (isStaticMode) {
    return localLogin(username, password);
  }
  const result = await post<ApiResponse>('/api/auth/login', {
    username,
    password,
  });
  if (!result.data) throw new Error('Đăng nhập thất bại.');
  return result.data;
}

export async function logoutRequest(): Promise<AppData> {
  if (isStaticMode) {
    return localLogout();
  }
  const result = await post<ApiResponse>('/api/auth/logout');
  if (!result.data) throw new Error('Đăng xuất thất bại.');
  return result.data;
}

export async function processTasksRequest(): Promise<{
  data: AppData | null;
  executed: number;
}> {
  if (isStaticMode) {
    const result = processLocalDueTasks();
    return { data: result.data, executed: result.executed };
  }
  try {
    const result = await post<ApiResponse & { executed: number }>(
      '/api/tasks/process',
    );
    return { data: result.data ?? null, executed: result.executed ?? 0 };
  } catch {
    return { data: null, executed: 0 };
  }
}

export async function resetDataRequest(): Promise<AppData> {
  if (isStaticMode) {
    return resetLocalData();
  }
  const result = await post<ApiResponse>('/api/admin/reset');
  if (!result.data) throw new Error('Khôi phục dữ liệu thất bại.');
  return result.data;
}

export async function runTaskRequest(taskId: string): Promise<AppData> {
  if (isStaticMode) {
    return runLocalTaskNow(taskId);
  }
  const result = await post<ApiResponse>('/api/tasks/run', { taskId });
  if (!result.data) throw new Error('Thực thi tác vụ thất bại.');
  return result.data;
}
