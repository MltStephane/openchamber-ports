import fs from 'node:fs';

/** Low-level reads of `/proc` (Linux). Every read returns an empty value when the process or file is gone. */

export type ListeningSocket = { port: number; publicBind: boolean };

const TCP_TABLES = ['/proc/net/tcp', '/proc/net/tcp6'];
const STATE_LISTEN = '0A';
// 127.0.0.1, ::1 and ::ffff:127.0.0.1 as the kernel writes them.
const LOOPBACK_ADDRESSES = [/^0100007F$/i, /^0{24}01000000$/i, /^0000000000000000FFFF00000100007F$/i];
const CLOCK_TICKS_PER_SECOND = 100;
const SOCKET_LINK = 'socket:[';

export const readText = (path: string): string | null => {
  try { return fs.readFileSync(path, 'utf8'); } catch { return null; }
};

/** Listening TCP sockets of the whole machine, by socket inode. */
export const listeningSockets = (): Map<string, ListeningSocket> => {
  const sockets = new Map<string, ListeningSocket>();
  for (const file of TCP_TABLES) {
    const text = readText(file);
    if (!text) continue;
    for (const line of text.split('\n').slice(1)) {
      const cols = line.trim().split(/\s+/);
      const [, local, , state, , , , , , inode] = cols;
      if (!local || !inode || state !== STATE_LISTEN) continue;
      const [addr = '', portHex = '0'] = local.split(':');
      const loopback = LOOPBACK_ADDRESSES.some((pattern) => pattern.test(addr));
      sockets.set(inode, { port: parseInt(portHex, 16), publicBind: !loopback });
    }
  }
  return sockets;
};

const bootTime = (() => {
  const match = readText('/proc/stat')?.match(/^btime (\d+)/m);
  return match ? Number(match[1]) * 1000 : null;
})();

/** Start time of a process in epoch milliseconds, null when unknown. */
export const startTimeOf = (pid: number): number | null => {
  const stat = readText(`/proc/${pid}/stat`);
  if (!stat || bootTime === null) return null;
  const fields = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
  return bootTime + (Number(fields[19]) / CLOCK_TICKS_PER_SECOND) * 1000;
};

/** Every pid in `/proc`, null when `/proc` cannot be read. */
export const pids = (): number[] | null => {
  try { return fs.readdirSync('/proc').filter((entry) => /^\d+$/.test(entry)).map(Number); } catch { return null; }
};

/** Inodes of the sockets a process holds open. */
export const socketInodesOf = (pid: number): string[] => {
  let fds: string[];
  try { fds = fs.readdirSync(`/proc/${pid}/fd`); } catch { return []; }
  const inodes: string[] = [];
  for (const fd of fds) {
    let link: string;
    try { link = fs.readlinkSync(`/proc/${pid}/fd/${fd}`); } catch { continue; }
    const inode = link.startsWith(SOCKET_LINK) ? link.slice(SOCKET_LINK.length, -1) : null;
    if (inode) inodes.push(inode);
  }
  return inodes;
};

export const envOf = (pid: number): Map<string, string> => {
  const env = new Map<string, string>();
  for (const pair of (readText(`/proc/${pid}/environ`) ?? '').split('\0')) {
    const at = pair.indexOf('=');
    if (at > 0) env.set(pair.slice(0, at), pair.slice(at + 1));
  }
  return env;
};

/** Command line with its arguments joined by spaces. */
export const commandLineOf = (pid: number): string => (readText(`/proc/${pid}/cmdline`) ?? '').split('\0').filter(Boolean).join(' ');

/** Short executable name (`comm`). */
export const nameOf = (pid: number): string => (readText(`/proc/${pid}/comm`) ?? '').trim();

/** Working folder, empty when gone; a deleted folder keeps its former path. */
export const cwdOf = (pid: number): string => {
  try { return fs.readlinkSync(`/proc/${pid}/cwd`).replace(/ \(deleted\)$/, ''); } catch { return ''; }
};

export const procfs = { listeningSockets, startTimeOf, pids, socketInodesOf, envOf, commandLineOf, nameOf, cwdOf };
export type Procfs = typeof procfs;
