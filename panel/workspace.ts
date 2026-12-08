import type { HostClient } from '@openchamber/sdk';

import { t } from '../shared/i18n.ts';
import { isInside } from '../shared/paths.ts';
import type { Server } from '../shared/server.ts';

export type SessionInfo = { title: string; directory: string; projectId: string };
export type ProjectInfo = { id: string; name: string; directories: string[] };
/** Open projects and their sessions, used to name servers. `loaded` once the first load ended, even failed. */
export type Workspace = { sessions: Map<string, SessionInfo>; projects: ProjectInfo[]; loaded: boolean };

export const emptyWorkspace = (): Workspace => ({ sessions: new Map(), projects: [], loaded: false });

/** Projects with their folders (main, worktrees, session folders) and every session. Keeps `previous` on failure. */
export const loadWorkspace = async (host: Pick<HostClient, 'listProjects' | 'listSessions' | 'listWorktrees'>, previous: Workspace): Promise<Workspace> => {
  try {
    const snapshot = await host.listProjects();
    const sessionSnapshots = await Promise.allSettled(snapshot.projects.map((project) => host.listSessions(project.id)));
    const worktreeSnapshots = await Promise.allSettled(snapshot.projects.map((project) => host.listWorktrees(project.id)));
    const sessions = new Map<string, SessionInfo>();
    const projects = snapshot.projects.map((project, index) => {
      const dirs = new Set([project.directory]);
      const worktrees = worktreeSnapshots[index];
      if (worktrees?.status === 'fulfilled') for (const wt of worktrees.value.worktrees) dirs.add(wt.directory);
      const list = sessionSnapshots[index];
      if (list?.status === 'fulfilled') {
        for (const session of list.value.sessions) {
          sessions.set(session.id, { title: session.title, directory: session.directory, projectId: project.id });
          dirs.add(session.directory);
        }
      }
      return { id: project.id, name: project.name, directories: [...dirs] };
    });
    return { sessions, projects, loaded: true };
  } catch {
    // Names are a nicety: ids and folders still work.
    return { ...previous, loaded: true };
  }
};

export const sessionTitle = (workspace: Workspace, sessionId: string | null) => {
  if (!sessionId) return t('session.unknown');
  const info = workspace.sessions.get(sessionId);
  if (info?.title) return info.title;
  const id = sessionId.slice(4, 12);
  return workspace.loaded ? t('session.archived', { id }) : t('session.short', { id });
};

/** Project of the server's session, else the project whose folder holds the server's folder most closely. */
export const projectOf = (workspace: Workspace, server: Server): ProjectInfo | null => {
  const info = server.sessionId ? workspace.sessions.get(server.sessionId) : undefined;
  if (info) {
    const found = workspace.projects.find((p) => p.id === info.projectId);
    if (found) return found;
  }
  let best: ProjectInfo | null = null;
  let bestLength = 0;
  for (const project of workspace.projects) {
    for (const dir of project.directories) {
      if (isInside(server.cwd, dir) && dir.length > bestLength) { best = project; bestLength = dir.length; }
    }
  }
  return best;
};
