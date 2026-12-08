import { describe, expect, test } from 'bun:test';

import type { Server } from '../shared/server.ts';
import { createStopper } from '../service/stopper.ts';

const server = (pid: number): Server => ({ pid, ports: [3000 + pid], publicBind: false, command: 'node vite', name: 'node', cwd: '/tmp', sessionId: null, startedAt: null });

/** Fake processes: `stubborn` ignore SIGTERM, `immortal` ignore every signal. A fake clock moves with sleep. */
const harness = (options: { running: number[]; stubborn?: number[]; immortal?: number[] }) => {
  const alive = new Set(options.running);
  const signals: [number, string][] = [];
  let clock = 0;
  let stoppedCalls = 0;
  const stop = createStopper({
    scan: () => options.running.map(server),
    kill: (pid, signal) => {
      signals.push([pid, signal]);
      if (options.immortal?.includes(pid)) return;
      if (signal === 'SIGTERM' && options.stubborn?.includes(pid)) return;
      alive.delete(pid);
    },
    isAlive: (pid) => alive.has(pid),
    sleep: async (ms) => { clock += ms; },
    now: () => clock,
    onStopped: () => { stoppedCalls += 1; },
  });
  return { stop, signals, elapsed: () => clock, stoppedCalls: () => stoppedCalls };
};

describe('stopper', () => {
  test('a pid outside the scan is unknown and never signalled', async () => {
    const h = harness({ running: [1] });
    expect(await h.stop([99])).toEqual({ stopped: 0, failed: [], unknown: [99] });
    expect(h.signals).toEqual([]);
    expect(h.stoppedCalls()).toBe(1);
  });

  test('SIGTERM first, SIGKILL only for the survivor after the grace period', async () => {
    const h = harness({ running: [1, 2], stubborn: [2] });
    expect(await h.stop([1, 2])).toEqual({ stopped: 2, failed: [], unknown: [] });
    expect(h.signals).toEqual([[1, 'SIGTERM'], [2, 'SIGTERM'], [2, 'SIGKILL']]);
    expect(h.elapsed()).toBe(3000 + 200);
  });

  test('a process that survives SIGKILL is failed', async () => {
    const h = harness({ running: [1], immortal: [1] });
    expect(await h.stop([1])).toEqual({ stopped: 0, failed: [1], unknown: [] });
  });

  test('no wait when every process stops on SIGTERM', async () => {
    const h = harness({ running: [1] });
    await h.stop([1]);
    expect(h.elapsed()).toBe(200);
  });
});
