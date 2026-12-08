import { afterEach, describe, expect, test } from 'bun:test';

import { DICTIONARIES, resolveLocale, setLocale, t } from '../shared/i18n.ts';

const shape = (dictionary: Record<string, string | object>) =>
  Object.entries(dictionary).map(([key, entry]) => [key, typeof entry === 'string' ? 'string' : Object.keys(entry).sort()]).sort();
const placeholders = (entry: string | object) => [...JSON.stringify(entry).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

afterEach(() => { setLocale('en'); });

test('French has the same keys, forms and placeholders as English', () => {
  expect(shape(DICTIONARIES.fr)).toEqual(shape(DICTIONARIES.en));
  for (const key of Object.keys(DICTIONARIES.en) as (keyof typeof DICTIONARIES.en)[]) {
    expect([key, placeholders(DICTIONARIES.fr[key])]).toEqual([key, placeholders(DICTIONARIES.en[key])]);
  }
});

test('no em dash in any text', () => {
  expect(JSON.stringify(DICTIONARIES)).not.toContain('—');
});

describe('resolveLocale', () => {
  test('exact, regional and unknown tags', () => {
    expect(resolveLocale('fr')).toBe('fr');
    expect(resolveLocale('fr-CA')).toBe('fr');
    expect(resolveLocale('pt-BR')).toBe('en');
    expect(resolveLocale(undefined)).toBe('en');
  });
});

describe('t', () => {
  test('plurals follow the language', () => {
    expect([1, 2].map((count) => t('count.servers', { count }))).toEqual(['1 server', '2 servers']);
    setLocale('fr');
    expect([0, 1, 2].map((count) => t('count.servers', { count }))).toEqual(['0 serveur', '1 serveur', '2 serveurs']);
  });
  test('placeholders are filled', () => {
    setLocale('fr');
    expect(t('stop.one', { tool: 'vite', port: 5173 })).toBe('Arrêter vite sur le port 5173');
  });
});
