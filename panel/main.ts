import { connectHost } from '@openchamber/sdk';
import { applyHostReady } from '@openchamber/sdk/ui';

import { setLocale, t } from '../shared/i18n.ts';
import type { Server } from '../shared/server.ts';
import { isView, type View } from './grouping.ts';
import { renderPanel, type PanelActions, type PanelState } from './render.ts';
import { createStore } from './store.ts';
import { emptyWorkspace, loadWorkspace } from './workspace.ts';

const REFRESH_INTERVAL_MS = 10000;
const VIEW_STORAGE_KEY = 'view';

const host = connectHost();
let locale = 'en';
const root = document.querySelector<HTMLElement>('#root')!;

const store = createStore<PanelState>({
  servers: [],
  error: null,
  loading: true,
  view: 'project',
  confirming: null,
  focusAfter: null,
  busy: new Set(),
  currentSessionId: null,
  workspace: emptyWorkspace(),
});

const withBusy = (key: string) => new Set(store.get().busy).add(key);
const withoutBusy = (key: string) => {
  const busy = new Set(store.get().busy);
  busy.delete(key);
  return busy;
};

const reloadWorkspace = async () => {
  store.setQuietly({ workspace: await loadWorkspace(host, store.get().workspace) });
};

const refresh = async () => {
  try {
    const answer = await host.serviceRequest({ method: 'GET', path: '/servers', query: { locale } });
    if (answer.status !== 200) throw new Error(`HTTP ${answer.status}`);
    store.set({ servers: (JSON.parse(answer.body) as { servers: Server[] }).servers, error: null, loading: false });
  } catch (cause) {
    store.set({ error: cause instanceof Error ? cause.message : String(cause), loading: false });
  }
};

const stop = async (key: string, pids: number[], label: string) => {
  store.set({ busy: withBusy(key), confirming: null });
  try {
    const answer = await host.serviceRequest({ method: 'POST', path: '/stop', body: JSON.stringify({ pids }) });
    const result = JSON.parse(answer.body) as { stopped: number; failed: number[] };
    if (result.failed.length) await host.toast({ kind: 'error', message: t('stop.refused', { label, count: result.failed.length }) });
    else await host.toast({ kind: 'success', message: t('stop.done', { label }) });
  } catch {
    await host.toast({ kind: 'error', message: t('stop.failed', { label }) });
  }
  store.setQuietly({ busy: withoutBusy(key) });
  await refresh();
};

const actions: PanelActions = {
  reload: () => { void reloadWorkspace().then(refresh); },
  retry: () => { void refresh(); },
  selectView: (view: View) => {
    void host.storage.set(VIEW_STORAGE_KEY, view).catch(() => undefined);
    store.set({ view, confirming: null, focusAfter: `tab-${view}` });
  },
  openSession: (sessionId) => {
    void host.openSession(sessionId).catch(() => host.toast({ kind: 'error', message: t('session.gone') }));
  },
  stop: (key, pids, label) => { void stop(key, pids, label); },
  askStopAll: (groupKey) => store.set({ confirming: groupKey, focusAfter: `no-${groupKey}` }),
  cancelStopAll: (groupKey) => store.set({ confirming: null, focusAfter: `all-${groupKey}` }),
  confirmStopAll: (groupKey, pids, label) => {
    store.setQuietly({ focusAfter: `all-${groupKey}` });
    void stop(groupKey, pids, label);
  },
};

store.subscribe((state) => {
  renderPanel(root, state, actions);
  store.setQuietly({ focusAfter: null });
});

let mounted = false;
let timer: ReturnType<typeof setInterval> | null = null;
host.onReady((context) => {
  applyHostReady(context, document.documentElement);
  locale = setLocale(context.locale);
  document.documentElement.lang = locale;
  // Also redraws on a theme, locale or open session change.
  store.set({ currentSessionId: context.session?.id ?? null });
  if (mounted) return;
  mounted = true;
  void host.storage.get(VIEW_STORAGE_KEY).then((saved) => {
    if (isView(saved)) store.set({ view: saved });
  }).catch(() => undefined);
  void reloadWorkspace().then(refresh);
  timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, REFRESH_INTERVAL_MS);
});

window.addEventListener('pagehide', () => { if (timer) clearInterval(timer); });
