import { getRoleInfo } from './shared/constants.ts';
import { parseUi } from './shared/routing.ts';
import { renderPageBody } from './shared/views.ts';
import { getLocalAppData, processLocalDueTasks } from './client/localStore.ts';

processLocalDueTasks();
const data = getLocalAppData();
const ui = parseUi(
  window.location.pathname,
  new URLSearchParams(window.location.search),
  import.meta.env.BASE_URL || '/',
);

const role = getRoleInfo(data.session.currentUser?.role);
if (ui.tab === 'admin' && !role.canModerate) ui.tab = 'home';
if (ui.tab === 'drafts' && !role.canPublish) ui.tab = 'home';
if (ui.tab === 'reader' && !data.stories.some((s) => s.id === ui.activeStoryId)) {
  ui.tab = 'home';
  ui.activeStoryId = null;
}

const app = document.getElementById('app');
if (app) {
  app.innerHTML = renderPageBody(data, ui);
}

void import('./client/main.ts');
