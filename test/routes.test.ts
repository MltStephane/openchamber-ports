import { afterEach, describe, expect, test } from 'bun:test';

import { setLocale } from '../shared/i18n.ts';
import type { Server } from '../shared/server.ts';
import { createRouter } from '../service/routes.ts';

const servers: Server[] = [{ pid: 7, ports: [3000], publicBind: false, command: 'node vite', name: 'node', cwd: '/tmp', sessionId: 's', startedAt: null }];

const router = () => {
  const stopped: number[][] = [];
  const locales: (string | null)[] = [];
  const route = createRouter({
    scan: () => servers,
    stop: async (pids) => { stopped.push(pids); return { stopped: pids.length, failed: [], unknown: [] }; },
    setLocale: (locale) => { locales.push(locale); setLocale(locale); },
  });
  const call = (method: string, path: string, body = '') => route(method, new URL(path, 'http://x'), body);
  return { call, stopped, locales };
};

afterEach(() => { setLocale('en'); });

describe('routes', () => {
  test('unknown path, or /stop without POST: 404', async () => {
    const { call } = router();
    expect(await call('GET', '/nope')).toEqual({ status: 404, data: {} });
    expect(await call('GET', '/stop')).toEqual({ status: 404, data: {} });
  });

  test('/servers lists the scan', async () => {
    expect(await router().call('GET', '/servers')).toEqual({ status: 200, data: { servers } });
  });

  test('/stop keeps only integer pids', async () => {
    const { call, stopped } = router();
    await call('POST', '/stop', JSON.stringify({ pids: [1, 'x', 2.5, null, 3] }));
    await call('POST', '/stop', JSON.stringify({ pids: 'nope' }));
    expect(stopped).toEqual([[1, 3], []]);
  });

  test('/servers passes the panel locale on to the marks, and ignores a missing one', async () => {
    const { call, locales } = router();
    await call('GET', '/servers?locale=fr');
    await call('GET', '/servers');
    expect(locales).toEqual(['fr']);
  });

  test('/status no longer exists: 404', async () => {
    expect(await router().call('GET', '/status?locale=fr')).toEqual({ status: 404, data: {} });
  });

  test('a malformed body rejects, so the server answers 500', async () => {
    await expect(router().call('POST', '/stop', '{')).rejects.toThrow();
  });
});
