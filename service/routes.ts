import type { Server } from '../shared/server.ts';
import type { StopResult } from './stopper.ts';

export type Reply = { status: number; data: unknown };
type Handler = (method: string, url: URL, body: string) => Reply | Promise<Reply>;

export type RouterDeps = {
  scan: () => Server[];
  stop: (pids: number[]) => Promise<StopResult>;
  /** Called with the locale the panel sends on each `/servers` read; marks follow it. */
  setLocale: (locale: string | null) => void;
};

const NOT_FOUND: Reply = { status: 404, data: {} };

/** HTTP routes of the service, past authentication and `/health`. */
export const createRouter = ({ scan, stop, setLocale }: RouterDeps) => {
  const handlers = new Map<string, Handler>([
    ['/servers', (_method, url) => {
      const locale = url.searchParams.get('locale');
      if (locale) setLocale(locale);
      return { status: 200, data: { servers: scan() } };
    }],
    ['/stop', async (method, _url, body) => {
      if (method !== 'POST') return NOT_FOUND;
      const { pids } = JSON.parse(body || '{}') as { pids?: unknown };
      const list = Array.isArray(pids) ? pids.filter((p): p is number => Number.isInteger(p)) : [];
      return { status: 200, data: await stop(list) };
    }],
  ]);
  return async (method: string, url: URL, body: string): Promise<Reply> => {
    const handler = handlers.get(url.pathname);
    return handler ? handler(method, url, body) : NOT_FOUND;
  };
};
