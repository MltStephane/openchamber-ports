import { describe, expect, test } from 'bun:test';

import { isFromAgent, isOpenChamberItself } from '../service/detect.ts';

const env = (pairs: Record<string, string>) => new Map(Object.entries(pairs));

describe('isFromAgent', () => {
  test('session id, OPENCODE=1 or OPENCODE_TERMINAL=1', () => {
    expect(isFromAgent(env({ OPENCODE_SESSION_ID: 'ses_1' }))).toBe(true);
    expect(isFromAgent(env({ OPENCODE: '1' }))).toBe(true);
    expect(isFromAgent(env({ OPENCODE_TERMINAL: '1' }))).toBe(true);
  });
  test('anything else is not from an agent', () => {
    expect(isFromAgent(env({}))).toBe(false);
    expect(isFromAgent(env({ OPENCODE: '0', OPENCODE_TERMINAL: 'true' }))).toBe(false);
  });
});

describe('isOpenChamberItself', () => {
  const base = { pid: 10, selfPid: 1, env: env({ OPENCODE: '1' }), command: 'node vite', name: 'node' };
  test('an ordinary dev server is not excluded', () => expect(isOpenChamberItself(base)).toBe(false));
  test('the service itself', () => expect(isOpenChamberItself({ ...base, selfPid: 10 })).toBe(true));
  test('opencode by name, any case', () => expect(isOpenChamberItself({ ...base, name: 'OpenCode' })).toBe(true));
  test('an OpenChamber package', () => expect(isOpenChamberItself({ ...base, command: 'node /x/node_modules/@openchamber/web/server.js' })).toBe(true));
  test('opencode serve', () => expect(isOpenChamberItself({ ...base, command: '/usr/bin/opencode serve --port 4096' })).toBe(true));
  test('another extension service', () => expect(isOpenChamberItself({ ...base, env: env({ OPENCHAMBER_SERVICE_TOKEN: 't' }) })).toBe(true));
});
