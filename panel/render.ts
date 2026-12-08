import { mountBanner, mountEmpty, mountSpinner } from '@openchamber/sdk/ui';

import { age, shortPath, toolName } from '../shared/format.ts';
import { t } from '../shared/i18n.ts';
import type { Server } from '../shared/server.ts';
import { VIEWS, type Group, type RowContext, type View } from './grouping.ts';
import { badge, el, group, iconButton, sectionLabel, segmented, serverRow, textButton } from './ui.ts';
import { projectOf, sessionTitle, type Workspace } from './workspace.ts';

export type PanelState = {
  servers: Server[];
  error: string | null;
  loading: boolean;
  view: View;
  /** Key of the group whose "Stop all" asks for confirmation. */
  confirming: string | null;
  /** Focus key to focus after the next render, instead of the element focused before it. */
  focusAfter: string | null;
  /** Keys of the rows and groups being stopped. */
  busy: ReadonlySet<string>;
  currentSessionId: string | null;
  workspace: Workspace;
};

export type PanelActions = {
  reload: () => void;
  retry: () => void;
  selectView: (view: View) => void;
  openSession: (sessionId: string) => void;
  stop: (key: string, pids: number[], label: string) => void;
  askStopAll: (groupKey: string) => void;
  cancelStopAll: (groupKey: string) => void;
  confirmStopAll: (groupKey: string, pids: number[], label: string) => void;
};

/** Builds the whole panel for one state. Each part reads the state and calls back the actions. */
const createParts = (state: PanelState, actions: PanelActions) => {
  /** The session title as plain text, or as a link when it is another known session. */
  const sessionLink = (sessionId: string | null, text: string, cls: string, fk: string) => {
    if (!sessionId || sessionId === state.currentSessionId) return el('span', cls, text);
    const link = el('button', `${cls} link`);
    link.type = 'button';
    link.dataset.fk = fk;
    link.title = t('session.open');
    link.append(el('span', 'link-text', text));
    return link;
  };

  const linkTo = (node: HTMLElement, sessionId: string | null) => {
    if (node instanceof HTMLButtonElement && sessionId) node.addEventListener('click', () => actions.openSession(sessionId));
    return node;
  };

  const row = (server: Server, groupKey: string, context: RowContext) => {
    const tool = toolName(server.command);
    const [first, ...more] = server.ports;
    const port = first ?? server.pid;

    const toolLine = el('p');
    toolLine.append(el('span', 'tool-name', tool));
    if (more.length) toolLine.append(el('span', 'more-ports', t('row.morePorts', { ports: more.map((p) => `:${p}`).join(' ') })));
    if (server.publicBind) toolLine.append(badge(t('row.network'), t('row.networkTitle')));

    const meta = el('p');
    const since = age(server.startedAt);
    const parts: (string | HTMLElement)[] = since && context !== 'project+session' ? [t('row.since', { age: since })] : [];
    if (context === 'folder') parts.push(shortPath(server.cwd));
    if (context === 'project+session') parts.push(projectOf(state.workspace, server)?.name ?? shortPath(server.cwd));
    if (context !== 'folder') parts.push(linkTo(sessionLink(server.sessionId, sessionTitle(state.workspace, server.sessionId), 'meta-part meta-session', `open-row-${server.pid}`), server.sessionId));
    parts.forEach((part, index) => {
      if (index) meta.append(el('span', 'meta-sep', '·'));
      meta.append(typeof part === 'string' ? el('span', 'meta-part', part) : part);
    });

    const rowKey = `pid-${server.pid}`;
    const stopping = state.busy.has(rowKey) || state.busy.has(groupKey);
    const action = iconButton({
      label: stopping ? t('stop.busy', { tool }) : t('stop.one', { tool, port }),
      icon: 'stop',
      tone: 'danger',
      busy: stopping,
      fk: `stop-${server.pid}`,
      onClick: () => actions.stop(rowKey, [server.pid], `${tool} :${port}`),
    });

    return serverRow({ port: `:${port}`, tool: toolLine, meta, action, details: t('row.details', { command: server.command, cwd: server.cwd, pid: server.pid }) });
  };

  const stopAll = (entry: Group) => {
    const count = entry.servers.length;
    if (count < 2) return undefined;
    if (state.confirming === entry.key) {
      const cancel = () => actions.cancelStopAll(entry.key);
      const box = el('div', 'confirm');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', t('stop.confirm', { count }));
      box.append(el('span', 'confirm-text', t('stop.confirm', { count })));
      box.append(textButton({ text: t('stop.no'), fk: `no-${entry.key}`, onClick: cancel }));
      box.append(textButton({ text: t('stop.yes'), tone: 'solid', fk: `yes-${entry.key}`, onClick: () => actions.confirmStopAll(entry.key, entry.servers.map((s) => s.pid), t('count.servers', { count })) }));
      box.addEventListener('keydown', (event) => { if (event.key === 'Escape') cancel(); });
      return box;
    }
    const button = textButton({
      text: t('stop.all'),
      tone: 'danger',
      label: t('stop.allLabel', { count, group: entry.title }),
      fk: `all-${entry.key}`,
      onClick: () => actions.askStopAll(entry.key),
    });
    if (state.busy.has(entry.key)) button.disabled = true;
    return button;
  };

  const renderGroup = (entry: Group, context: RowContext) => {
    const title = linkTo(sessionLink(entry.sessionId, entry.title, 'group-title', `open-${entry.key}`), entry.sessionId);
    if (title instanceof HTMLButtonElement) title.append(el('span', 'chevron', '›'));
    return group({
      title,
      sub: `${entry.sub} · ${t('count.servers', { count: entry.servers.length })}`,
      action: stopAll(entry),
      rows: entry.servers.map((server) => row(server, entry.key, context)),
    });
  };

  const header = () => {
    const { servers, loading, error } = state;
    const head = el('header', 'top');
    const title = el('h1', undefined, t('title'));
    const ports = servers.reduce((sum, s) => sum + s.ports.length, 0);
    const summary = el('p', 'top-summary', loading || error || !servers.length ? '' : `${t('count.servers', { count: servers.length })} · ${t('count.ports', { count: ports })}`);
    summary.setAttribute('aria-live', 'polite');
    head.append(title, summary, iconButton({ label: t('refresh'), icon: 'refresh', fk: 'refresh', onClick: actions.reload }));
    return head;
  };

  const tabs = () => segmented<View>({
    label: t('tabs.label'),
    items: [
      { id: 'project', text: t('tabs.project') },
      { id: 'session', text: t('tabs.session') },
      { id: 'list', text: t('tabs.list') },
    ],
    active: state.view,
    onChange: actions.selectView,
  });

  const body = (): HTMLElement[] => {
    const slot = el('div', 'state');
    if (state.loading) { mountSpinner(slot, { label: t('loading') }); return [slot]; }
    if (state.error) {
      mountBanner(slot, { tone: 'error', title: t('error.title'), body: state.error, action: { label: t('error.retry'), onClick: actions.retry } });
      return [slot];
    }
    if (state.servers.length === 0) { mountEmpty(slot, { title: t('empty.title'), body: t('empty.body') }); return [slot]; }

    const panel = el('div', 'view');
    panel.setAttribute('role', 'tabpanel');
    const layout = VIEWS[state.view](state);
    if (layout.kind === 'list') {
      const list = el('ul', 'rows');
      for (const server of layout.servers) list.append(row(server, 'list', layout.context));
      panel.append(list);
      return [panel];
    }
    for (const section of layout.sections) {
      if (!section.groups.length) continue;
      if (section.label) panel.append(sectionLabel(section.label, section.accent));
      for (const entry of section.groups) panel.append(renderGroup(entry, layout.context));
    }
    return [panel];
  };

  return { header, tabs, body };
};

/** Redraws `root` for `state`, then puts the focus back: on `state.focusAfter`, else on the element focused before. */
export const renderPanel = (root: HTMLElement, state: PanelState, actions: PanelActions) => {
  const active = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.fk : undefined;
  const { header, tabs, body } = createParts(state, actions);
  root.replaceChildren(header(), tabs(), ...body());
  const target = state.focusAfter ?? active;
  if (target) root.querySelector<HTMLElement>(`[data-fk="${CSS.escape(target)}"]`)?.focus();
};
