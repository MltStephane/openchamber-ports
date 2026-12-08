import { afterEach, describe, expect, test } from 'bun:test';

import { setLocale } from '../shared/i18n.ts';
import type { Server } from '../shared/server.ts';
import { createMarkSync, markTexts } from '../service/marks.ts';

const server = (pid: number, ports: number[], sessionId: string | null): Server => ({
  pid, ports, publicBind: false, command: 'node vite', name: 'node', cwd: '/tmp', sessionId, startedAt: null,
});

afterEach(() => { setLocale('en'); });

describe('markTexts', () => {
  test('ports of a session are merged, unique and sorted; servers without a session have no mark', () => {
    const texts = markTexts([server(1, [5173, 3000], 's1'), server(2, [3000, 24678], 's1'), server(3, [8000], null)]);
    expect([...texts]).toEqual([['s1', '3 open ports: :3000, :5173, :24678']]);
  });

  test('at most 8 ports, then an ellipsis', () => {
    const texts = markTexts([server(1, [9, 8, 7, 6, 5, 4, 3, 2, 1], 's')]);
    expect(texts.get('s')).toBe('9 open ports: :1, :2, :3, :4, :5, :6, :7, :8…');
  });

  test('follows the locale', () => {
    setLocale('fr');
    expect(markTexts([server(1, [3000], 's')]).get('s')).toBe('1 port ouvert : :3000');
  });
});

describe('createMarkSync', () => {
  test('sets new marks once, clears marks of sessions without ports, retries a failed call', async () => {
    const calls: [string, string | null][] = [];
    let failNext = true;
    const sync = createMarkSync({
      setMark: async (sessionId, mark) => {
        if (failNext) { failNext = false; throw new Error('rate limit'); }
        calls.push([sessionId, mark?.text ?? null]);
      },
    });
    await sync([server(1, [3000], 's')]);
    expect(calls).toEqual([]);
    await sync([server(1, [3000], 's')]);
    await sync([server(1, [3000], 's')]);
    expect(calls).toEqual([['s', '1 open port: :3000']]);
    await sync([]);
    expect(calls).toEqual([['s', '1 open port: :3000'], ['s', null]]);
  });
});
