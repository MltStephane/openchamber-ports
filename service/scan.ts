import type { Server } from '../shared/server.ts';
import { isFromAgent, isOpenChamberItself, SESSION_ENV } from './detect.ts';
import type { ListeningSocket, Procfs } from './procfs.ts';

/** Servers agents started, most recent first. */
export const createScan = ({ proc, selfPid }: { proc: Procfs; selfPid: number }) => (): Server[] => {
  const sockets = proc.listeningSockets();
  const pids = proc.pids();
  if (!pids) return [];
  const servers: Server[] = [];
  for (const pid of pids) {
    const found = proc.socketInodesOf(pid)
      .map((inode) => sockets.get(inode))
      .filter((socket): socket is ListeningSocket => socket !== undefined);
    if (found.length === 0) continue;
    const env = proc.envOf(pid);
    const command = proc.commandLineOf(pid);
    const name = proc.nameOf(pid);
    if (!isFromAgent(env) || isOpenChamberItself({ pid, selfPid, env, command, name })) continue;
    servers.push({
      pid,
      ports: [...new Set(found.map((s) => s.port))].sort((a, b) => a - b),
      publicBind: found.some((s) => s.publicBind),
      command: command || name,
      name,
      cwd: proc.cwdOf(pid),
      sessionId: env.get(SESSION_ENV) ?? null,
      startedAt: proc.startTimeOf(pid),
    });
  }
  return servers.sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
};
