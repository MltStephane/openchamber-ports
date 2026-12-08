import { afterEach, describe, expect, test } from 'bun:test';

import { setLocale } from '../shared/i18n.ts';
import type { Server } from '../shared/server.ts';
import { projectSections, sessionSections, VIEWS } from '../panel/grouping.ts';
import type { Workspace } from '../panel/workspace.ts';

const server = (pid: number, port: number, sessionId: string | null, cwd: string): Server => ({
  pid, ports: [port], publicBind: false, command: 'node vite', name: 'node', cwd, sessionId, startedAt: null,
});

const workspace: Workspace = {
  loaded: true,
  projects: [
    { id: 'blog', name: 'blog', directories: ['/p/blog'] },
    { id: 'shop', name: 'shop', directories: ['/p/shop', '/w/shop-fix'] },
  ],
  sessions: new Map([
    ['ses_current', { title: 'Current', directory: '/p/blog', projectId: 'blog' }],
    ['ses_other', { title: 'Other', directory: '/p/shop', projectId: 'shop' }],
  ]),
};

const servers = [
  server(1, 8000, null, '/tmp/x'),
  server(2, 5173, 'ses_other', '/w/shop-fix/app'),
  server(3, 4321, 'ses_current', '/p/blog'),
  server(4, 3000, null, '/p/shop'),
  server(5, 6006, 'ses_other', '/p/shop'),
];

const keys = (sections: { label: string; groups: { key: string }[] }[]) => sections.map((s) => [s.label, s.groups.map((g) => g.key)]);

afterEach(() => { setLocale('en'); });

describe('sessionSections', () => {
  test('current session, other sessions, then servers without a session', () => {
    expect(keys(sessionSections({ servers, workspace, currentSessionId: 'ses_current' }))).toEqual([
      ['This session', ['s-ses_current']],
      ['Other sessions', ['s-ses_other']],
      ['', ['s-']],
    ]);
  });
  test('no "Other sessions" label when the current session has no server', () => {
    expect(keys(sessionSections({ servers, workspace, currentSessionId: null }))[1]).toEqual(['', ['s-ses_other', 's-ses_current']]);
  });
});

describe('projectSections', () => {
  test('current project first, others by server count, outside any project last', () => {
    expect(keys(projectSections({ servers, workspace, currentSessionId: 'ses_current' }))).toEqual([
      ['This project', ['p-blog']],
      ['Other projects', ['p-shop', 'p-']],
    ]);
    expect(keys(projectSections({ servers, workspace, currentSessionId: null }))).toEqual([
      ['This project', []],
      ['', ['p-shop', 'p-blog', 'p-']],
    ]);
  });
  test('a server in a worktree folder belongs to its project', () => {
    const shop = projectSections({ servers, workspace, currentSessionId: null })[1]!.groups[0]!;
    expect(shop.servers.map((s) => s.pid)).toEqual([2, 4, 5]);
  });
});

describe('VIEWS', () => {
  test('list: every server by main port, with project and session', () => {
    const layout = VIEWS.list({ servers, workspace, currentSessionId: null });
    expect(layout.kind === 'list' && layout.servers.map((s) => s.ports[0])).toEqual([3000, 4321, 5173, 6006, 8000]);
    expect(layout.context).toBe('project+session');
  });
  test('row context per view', () => {
    expect(VIEWS.session({ servers, workspace, currentSessionId: null }).context).toBe('folder');
    expect(VIEWS.project({ servers, workspace, currentSessionId: null }).context).toBe('session');
  });
});
