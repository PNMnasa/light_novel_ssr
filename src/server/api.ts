import { getRoleInfo, SAMPLE_ACCOUNTS } from '../shared/constants.ts';
import type { AppData } from '../shared/types.ts';
import type {
  IncomingMessageLike,
  ServerResponseLike,
} from './httpTypes.ts';
import {
  executeTaskNow,
  getAppData,
  getRequestContext,
  processDueTasks,
  resetSampleData,
  saveAppData,
  saveDatabase,
  SESSION_COOKIE,
  type RequestContext,
} from './store.ts';

export interface ApiResult {
  status: number;
  body: unknown;
}

function applySessionCookie(
  res: ServerResponseLike,
  ctx: RequestContext,
): void {
  if (ctx.isNewSession) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(ctx.sid)}; Path=/; HttpOnly; SameSite=Lax`,
    );
  }
}

async function readBody(req: IncomingMessageLike): Promise<unknown> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req) {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    size += bytes.length;
    if (size > 2_000_000) throw new Error('Payload quá lớn');
    chunks.push(bytes);
  }
  if (chunks.length === 0) return {};
  const total = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    total.set(chunk, offset);
    offset += chunk.length;
  }
  return JSON.parse(decoder.decode(total)) as unknown;
}

/** Returns true when the request was an API request and writes the response. */
export async function handleApi(
  req: IncomingMessageLike,
  res: ServerResponseLike,
): Promise<boolean> {
  const url = new URL(req.url ?? '/', 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return false;

  const ctx = getRequestContext(req.headers['cookie'] as string | undefined);
  applySessionCookie(res, ctx);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  try {
    let result: ApiResult;
    if (req.method === 'GET' && url.pathname === '/api/state') {
      processDueTasks();
      result = { status: 200, body: { ok: true, data: getAppData(ctx) } };
    } else if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const payload = (await readBody(req)) as {
        username?: string;
        password?: string;
      };
      const username = String(payload.username ?? '').trim();
      const password = String(payload.password ?? '');
      if (!username || !password) {
        result = { status: 400, body: { ok: false, error: 'Thiếu thông tin đăng nhập' } };
      } else {
        const preset = SAMPLE_ACCOUNTS[username.toLowerCase()];
        if (preset && password !== preset.password) {
          result = {
            status: 401,
            body: { ok: false, error: `Sai mật khẩu tài khoản ${preset.label}!` },
          };
        } else {
          ctx.session.currentUser = {
            username,
            role: preset?.role ?? 'reader',
          };
          saveDatabase();
          result = { status: 200, body: { ok: true, data: getAppData(ctx) } };
        }
      }
    } else if (req.method === 'POST' && url.pathname === '/api/auth/logout') {
      ctx.session.currentUser = null;
      saveDatabase();
      result = { status: 200, body: { ok: true, data: getAppData(ctx) } };
    } else if (req.method === 'POST' && url.pathname === '/api/state') {
      processDueTasks();
      const before = JSON.stringify([
        getAppData(ctx).translationTeams,
        getAppData(ctx).stories,
        getAppData(ctx).scheduledTasks,
      ]);
      const payload = (await readBody(req)) as Partial<AppData>;
      if (!payload || typeof payload !== 'object') {
        result = { status: 400, body: { ok: false, error: 'Dữ liệu không hợp lệ' } };
      } else {
        const role = getRoleInfo(ctx.session.currentUser?.role);
        const after = JSON.stringify([
          payload.translationTeams ?? JSON.parse(before)[0],
          payload.stories ?? JSON.parse(before)[1],
          payload.scheduledTasks ?? JSON.parse(before)[2],
        ]);
        if (before !== after && !role.canPublish) {
          result = {
            status: 403,
            body: {
              ok: false,
              error: 'Bạn cần quyền Dịch giả trở lên để thay đổi dữ liệu dùng chung.',
            },
          };
        } else {
          saveAppData(ctx, payload);
          processDueTasks();
          result = { status: 200, body: { ok: true, data: getAppData(ctx) } };
        }
      }
    } else if (req.method === 'POST' && url.pathname === '/api/tasks/process') {
      const executed = processDueTasks();
      result = {
        status: 200,
        body: { ok: true, executed, data: getAppData(ctx) },
      };
    } else if (req.method === 'POST' && url.pathname === '/api/admin/reset') {
      const role = getRoleInfo(ctx.session.currentUser?.role);
      if (!role.canResetData) {
        result = {
          status: 403,
          body: { ok: false, error: 'Chỉ Admin mới có quyền khôi phục dữ liệu mẫu!' },
        };
      } else {
        resetSampleData();
        result = { status: 200, body: { ok: true, data: getAppData(ctx) } };
      }
    } else if (req.method === 'POST' && url.pathname === '/api/tasks/run') {
      const payload = (await readBody(req)) as { taskId?: string };
      const role = getRoleInfo(ctx.session.currentUser?.role);
      if (!role.canModerate || !payload.taskId || !executeTaskNow(payload.taskId)) {
        result = { status: 403, body: { ok: false, error: 'Không thể thực thi tác vụ.' } };
      } else {
        result = { status: 200, body: { ok: true, data: getAppData(ctx) } };
      }
    } else {
      result = { status: 404, body: { ok: false, error: 'API endpoint not found' } };
    }

    res.statusCode = result.status;
    res.end(JSON.stringify(result.body));
  } catch (error) {
    res.statusCode = 400;
    res.end(
      JSON.stringify({
        ok: false,
        error: error instanceof Error ? error.message : 'Bad request',
      }),
    );
  }
  return true;
}
