import type { Server } from '../shared/server.ts';

const TERM_GRACE_MS = 3000;
const ALIVE_POLL_MS = 150;
const KILL_SETTLE_MS = 200;

export type StopResult = { stopped: number; failed: number[]; unknown: number[] };

export type StopperDeps = {
  scan: () => Server[];
  kill: (pid: number, signal: NodeJS.Signals) => void;
  isAlive: (pid: number) => boolean;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  onStopped: () => void;
};

/** Stops listed servers: SIGTERM, then SIGKILL for those still alive after the grace period. Only pids of the current scan. */
export const createStopper = ({ scan, kill, isAlive, sleep, now, onStopped }: StopperDeps) => {
  const signal = (pids: number[], name: NodeJS.Signals) => {
    for (const pid of pids) { try { kill(pid, name); } catch { /* already gone */ } }
  };
  return async (pids: number[]): Promise<StopResult> => {
    const known = new Set(scan().map((server) => server.pid));
    const targets = pids.filter((pid) => known.has(pid));
    signal(targets, 'SIGTERM');
    const deadline = now() + TERM_GRACE_MS;
    while (now() < deadline && targets.some(isAlive)) await sleep(ALIVE_POLL_MS);
    signal(targets.filter(isAlive), 'SIGKILL');
    await sleep(KILL_SETTLE_MS);
    const failed = targets.filter(isAlive);
    onStopped();
    return { stopped: targets.length - failed.length, failed, unknown: pids.filter((pid) => !known.has(pid)) };
  };
};
