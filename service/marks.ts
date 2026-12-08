import type { ServiceMark } from '@openchamber/sdk';

import { t } from '../shared/i18n.ts';
import type { Server } from '../shared/server.ts';

const PORTS_SHOWN_MAX = 8;

/** Sidebar mark text of each session that has listening ports, in the current locale. */
export const markTexts = (servers: Server[]): Map<string, string> => {
  const bySession = new Map<string, number[]>();
  for (const server of servers) {
    if (!server.sessionId) continue;
    bySession.set(server.sessionId, [...(bySession.get(server.sessionId) ?? []), ...server.ports]);
  }
  const texts = new Map<string, string>();
  for (const [sessionId, ports] of bySession) {
    const unique = [...new Set(ports)].sort((a, b) => a - b);
    const list = unique.slice(0, PORTS_SHOWN_MAX).map((p) => `:${p}`).join(', ') + (unique.length > PORTS_SHOWN_MAX ? '…' : '');
    texts.set(sessionId, t('mark.ports', { count: unique.length, list }));
  }
  return texts;
};

/** Sets the marks that changed and clears those of sessions without ports. A failed call is retried next round. */
export const createMarkSync = ({ setMark }: { setMark: (sessionId: string, mark: ServiceMark | null) => Promise<unknown> }) => {
  const marked = new Map<string, string>();
  return async (servers: Server[]) => {
    const texts = markTexts(servers);
    for (const [sessionId, text] of texts) {
      if (marked.get(sessionId) === text) continue;
      try {
        await setMark(sessionId, { icon: 'server', tone: 'info', text });
        marked.set(sessionId, text);
      } catch { /* session gone or rate limit: retry next round */ }
    }
    for (const sessionId of [...marked.keys()]) {
      if (texts.has(sessionId)) continue;
      try { await setMark(sessionId, null); marked.delete(sessionId); } catch { /* retry */ }
    }
  };
};
