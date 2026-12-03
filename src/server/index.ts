import fs from 'node:fs';
import path from 'node:path';
import { getRoleInfo } from '../shared/constants.ts';
import { EMPTY_FILTERS } from '../shared/state.ts';
import type { FilterState, TabId, ViewUi } from '../shared/types.ts';
import { handleApi } from './api.ts';
import type {
  IncomingMessageLike,
  ServerResponseLike,
} from './httpTypes.ts';
import { renderDocument } from './render.ts';
import {
  getAppData,
  getRequestContext,
  processDueTasks,
  SESSION_COOKIE,
} from './store.ts';

export interface HandlerOptions {
  dev: boolean;
}

const MIME: Record<string, string> = {
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

function sendFile(
  res: ServerResponseLike,
  filePath: string,
): boolean {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;
  const ext = path.extname(filePath).toLowerCase();
  res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.end(fs.readFileSync(filePath));
  return true;
}

function serveProductionAsset(
  res: ServerResponseLike,
  pathname: string,
): boolean {
  const clientDir = path.join(process.cwd(), 'dist', 'client');
  let relative = pathname.replace(/^\//, '');
  if (relative.startsWith('assets/') || relative.startsWith('favicon')) {
    const resolved = path.resolve(clientDir, relative);
    if (!resolved.startsWith(path.resolve(clientDir))) return false;
    if (sendFile(res, resolved)) return true;
    const publicFile = path.resolve(process.cwd(), 'public', relative);
    return sendFile(res, publicFile);
  }
  return false;
}

function parseFilters(searchParams: URLSearchParams): FilterState {
  return {
    keyword: searchParams.get('q') ?? EMPTY_FILTERS.keyword,
    genre: searchParams.get('genre') ?? EMPTY_FILTERS.genre,
    status: searchParams.get('status') ?? EMPTY_FILTERS.status,
    length: searchParams.get('length') ?? EMPTY_FILTERS.length,
    teamId: searchParams.get('team') ?? EMPTY_FILTERS.teamId,
    age: searchParams.get('age') ?? EMPTY_FILTERS.age,
    contentTag: searchParams.get('tag') ?? EMPTY_FILTERS.contentTag,
  };
}

function parseUi(pathname: string, searchParams: URLSearchParams): ViewUi {
  const docMatch = pathname.match(/^\/doc\/(\d+)\/?$/);
  if (docMatch) {
    return {
      tab: 'reader',
      activeStoryId: Number(docMatch[1]),
      activeChapterIndex: Math.max(0, Number(searchParams.get('ch') ?? 0) || 0),
      filters: { ...EMPTY_FILTERS },
    };
  }
  const rawTab = pathname.replace(/^\/+|\/+$/g, '');
  const allowed: TabId[] = ['home', 'teams', 'local', 'drafts', 'admin'];
  const tab: TabId = allowed.includes(rawTab as TabId)
    ? (rawTab as TabId)
    : 'home';
  return {
    tab,
    activeStoryId: null,
    activeChapterIndex: 0,
    filters: parseFilters(searchParams),
  };
}

/** Returns true when this handler produced a response. */
export async function handleRequest(
  req: IncomingMessageLike,
  res: ServerResponseLike,
  options: HandlerOptions,
): Promise<boolean> {
  if (await handleApi(req, res)) return true;

  const url = new URL(req.url ?? '/', 'http://localhost');
  const pathname = decodeURIComponent(url.pathname);

  if (!options.dev && serveProductionAsset(res, pathname)) return true;
  if (
    options.dev &&
    (/^\/(src|@vite|@id|@fs|node_modules)(\/|$)/.test(pathname) ||
      /\.[a-zA-Z0-9]+$/.test(pathname))
  ) {
    // Let Vite's middleware transform and serve modules/CSS in dev mode.
    return false;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405;
    res.end('Method Not Allowed');
    return true;
  }

  const ctx = getRequestContext(req.headers['cookie'] as string | undefined);
  if (ctx.isNewSession) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE}=${encodeURIComponent(ctx.sid)}; Path=/; HttpOnly; SameSite=Lax`,
    );
  }
  processDueTasks();

  const data = getAppData(ctx);
  const ui = parseUi(pathname, url.searchParams);
  const role = getRoleInfo(data.session.currentUser?.role);
  if (ui.tab === 'admin' && !role.canModerate) ui.tab = 'home';
  if (ui.tab === 'drafts' && !role.canPublish) ui.tab = 'home';
  if (
    ui.tab === 'reader' &&
    !data.stories.some((s) => s.id === ui.activeStoryId)
  ) {
    ui.tab = 'home';
    ui.activeStoryId = null;
  }

  const html = renderDocument(data, ui, options.dev);
  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(req.method === 'HEAD' ? '' : html);
  return true;
}
