import { loginRequest, logoutRequest } from '../api.ts';
import { applyServerData, isStaticMode, state } from '../state.ts';
import { getById } from '../utils/dom.ts';
import { filterStories, renderAuthUI, switchTab } from './render.ts';

export function openModal(id: string): void {
  getById(id).classList.add('open');
}

export function closeModal(id: string): void {
  getById(id).classList.remove('open');
}

export function openAuthModal(title: string): void {
  getById('auth-title').innerText = title;
  openModal('auth-modal');
}

/**
 * Auth changes reload the page in SSR mode so the server can re-render the
 * correct role-specific HTML. In static mode, update the UI in place.
 */
async function syncAfterAuthChange(form?: HTMLFormElement): Promise<void> {
  if (!isStaticMode) {
    window.location.reload();
    return;
  }
  renderAuthUI();
  form?.reset();
  closeModal('auth-modal');
  if (
    !state.currentUser &&
    (state.currentTab === 'admin' || state.currentTab === 'drafts')
  ) {
    switchTab('home');
  } else if (
    state.currentTab === 'home' ||
    state.currentTab === 'local' ||
    state.currentTab === 'drafts'
  ) {
    filterStories();
  }
}

export async function handleLogin(e: SubmitEvent): Promise<void> {
  e.preventDefault();
  const form = e.currentTarget as HTMLFormElement;
  const username = getById<HTMLInputElement>('auth-username').value.trim();
  const password = getById<HTMLInputElement>('auth-password').value;
  if (!username || !password) return;
  try {
    applyServerData(await loginRequest(username, password));
    await syncAfterAuthChange(form);
  } catch (error) {
    alert(error instanceof Error ? error.message : 'Đăng nhập thất bại.');
  }
}

export async function handleLogout(): Promise<void> {
  try {
    applyServerData(await logoutRequest());
    await syncAfterAuthChange();
  } catch (error) {
    alert(error instanceof Error ? error.message : 'Đăng xuất thất bại.');
  }
}
