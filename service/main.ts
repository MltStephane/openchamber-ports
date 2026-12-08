import http from 'node:http';
import { createServiceHost } from '@openchamber/sdk';

import { setLocale } from '../shared/i18n.ts';
import { createMarkSync } from './marks.ts';
import { procfs } from './procfs.ts';
import { createRouter } from './routes.ts';
import { createScan } from './scan.ts';
import { createStopper } from './stopper.ts';

const MARKS_INTERVAL_MS = 15000;

const host = createServiceHost({ env: process.env });
const token = process.env.OPENCHAMBER_SERVICE_TOKEN;

const isAlive = (pid: number) => {
  try { process.kill(pid, 0); return true; } catch { return false; }
};

const scan = createScan({ proc: procfs, selfPid: process.pid });

// Sidebar marks follow the language of the panel's last read.
let markLocale: string | null = null;
const syncMarks = createMarkSync({ setMark: (sessionId, mark) => host.setMark({ sessionId }, mark) });
const refreshMarks = async () => {
  setLocale(markLocale);
  await syncMarks(scan());
};

const stop = createStopper({
  scan,
  kill: (pid, signal) => { process.kill(pid, signal); },
  isAlive,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: Date.now,
  onStopped: () => { void refreshMarks(); },
});

const route = createRouter({
  scan,
  stop,
  setLocale: (locale) => { markLocale = locale; setLocale(locale); },
});

const reply = (res: http.ServerResponse, status: number, data: unknown) => {
  res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data));
};

http.createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${token}`) { res.writeHead(401).end(); return; }
  const url = new URL(req.url ?? '/', 'http://x');
  if (url.pathname === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }).end('{}'); return; }
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => {
    route(req.method ?? 'GET', url, body).then(
      ({ status, data }) => reply(res, status, data),
      (error) => reply(res, 500, { message: String(error?.message ?? error) }),
    );
  });
}).listen(Number(process.env.OPENCHAMBER_SERVICE_PORT), '127.0.0.1');

void refreshMarks();
setInterval(() => { void refreshMarks(); }, MARKS_INTERVAL_MS);
