import { afterEach, describe, expect, test } from 'bun:test';

import { age, shortPath, toolName } from '../shared/format.ts';
import { setLocale } from '../shared/i18n.ts';

afterEach(() => { setLocale('en'); });

describe('toolName', () => {
  const cases: [string, string][] = [
    ['node /home/demo/app/node_modules/.bin/vite --port 5173', 'vite'],
    ['/usr/bin/php8.4 artisan serve --port=8000', 'artisan serve'],
    ['/usr/bin/php8.4 -S 127.0.0.1:8031 -t public', 'php -S'],
    ['node ./node_modules/.bin/playwright run-server --host 127.0.0.1', 'playwright'],
    ['node /home/demo/blog/node_modules/.bin/astro dev --host', 'astro dev'],
    ['python3 -m http.server 3000', 'http.server'],
    ['node --inspect=0.0.0.0:9229 /x/node_modules/.bin/vite-node scripts/a.ts --watch', 'vite-node'],
    ['npm run dev', 'npm run dev'],
    ['node server.js', 'server'],
    ['/opt/bin/caddy run --config Caddyfile', 'caddy run'],
    ['node', 'node'],
  ];
  for (const [command, expected] of cases) test(command, () => expect(toolName(command)).toBe(expected));
});

describe('age', () => {
  const now = 1_000_000_000_000;
  test('minutes, hours, days', () => {
    expect(age(now - 12 * 60000, now)).toBe('12 min');
    expect(age(now - 185 * 60000, now)).toBe('3 h');
    expect(age(now - 52 * 3600e3, now)).toBe('2 d');
  });
  test('French days', () => {
    setLocale('fr');
    expect(age(now - 52 * 3600e3, now)).toBe('2 j');
  });
  test('unknown start', () => expect(age(null, now)).toBe(''));
});

test('shortPath', () => {
  expect(shortPath('/home/demo/Projets/blog')).toBe('~/Projets/blog');
  expect(shortPath('/tmp/maquette')).toBe('/tmp/maquette');
});
