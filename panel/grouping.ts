import { shortPath } from '../shared/format.ts';
import { t } from '../shared/i18n.ts';
import type { Server } from '../shared/server.ts';
import { projectOf, sessionTitle, type ProjectInfo, type Workspace } from './workspace.ts';

export type View = 'session' | 'project' | 'list';
export type Group = { key: string; title: string; sub: string; sessionId: string | null; servers: Server[] };
export type Section = { label: string; accent?: boolean; groups: Group[] };
/** What a row's meta line shows besides its age: the folder, the session, or the project and the session. */
export type RowContext = 'folder' | 'session' | 'project+session';
export type GroupingInput = { servers: Server[]; workspace: Workspace; currentSessionId: string | null };
export type Layout =
  | { kind: 'list'; servers: Server[]; context: RowContext }
  | { kind: 'sections'; sections: Section[]; context: RowContext };

/** This session first, then the other sessions, then the servers without a session. */
export const sessionSections = ({ servers, workspace, currentSessionId }: GroupingInput): Section[] => {
  const map = new Map<string, Server[]>();
  for (const server of servers) map.set(server.sessionId ?? '', [...(map.get(server.sessionId ?? '') ?? []), server]);
  const groups = [...map.entries()].map(([id, list]): Group => ({
    key: `s-${id}`,
    sessionId: id || null,
    title: sessionTitle(workspace, id || null),
    sub: id ? (projectOf(workspace, list[0]!)?.name ?? shortPath(workspace.sessions.get(id)?.directory ?? list[0]!.cwd)) : t('session.unknownSub'),
    servers: list,
  }));
  const current = groups.filter((g) => g.sessionId && g.sessionId === currentSessionId);
  const others = groups.filter((g) => g.sessionId && g.sessionId !== currentSessionId);
  const unknown = groups.filter((g) => !g.sessionId);
  return [
    { label: t('section.current'), accent: true, groups: current },
    { label: current.length ? t('section.others') : '', groups: others },
    { label: '', groups: unknown },
  ];
};

/** This session's project first, then the others by server count, folders outside any project last. */
export const projectSections = ({ servers, workspace, currentSessionId }: GroupingInput): Section[] => {
  const map = new Map<string, { project: ProjectInfo | null; list: Server[] }>();
  for (const server of servers) {
    const project = projectOf(workspace, server);
    const entry = map.get(project?.id ?? '') ?? { project, list: [] };
    entry.list.push(server);
    map.set(project?.id ?? '', entry);
  }
  const currentProject = currentSessionId ? workspace.sessions.get(currentSessionId)?.projectId : undefined;
  const groups = [...map.entries()]
    .map(([id, { project, list }]): Group => ({
      key: `p-${id}`,
      sessionId: null,
      title: project?.name ?? t('project.none'),
      sub: project ? shortPath(project.directories[0] ?? '') : t('project.noneSub'),
      servers: list,
    }))
    .sort((a, b) => (a.key === 'p-' ? 1 : 0) - (b.key === 'p-' ? 1 : 0) || b.servers.length - a.servers.length);
  const current = groups.filter((g) => currentProject && g.key === `p-${currentProject}`);
  const others = groups.filter((g) => !current.includes(g));
  return [
    { label: t('section.currentProject'), accent: true, groups: current },
    { label: current.length ? t('section.otherProjects') : '', groups: others },
  ];
};

/** All servers by main port. */
export const byPort = (servers: Server[]): Server[] => [...servers].sort((a, b) => (a.ports[0] ?? 0) - (b.ports[0] ?? 0));

/** One layout strategy per view. */
export const VIEWS: Record<View, (input: GroupingInput) => Layout> = {
  project: (input) => ({ kind: 'sections', sections: projectSections(input), context: 'session' }),
  session: (input) => ({ kind: 'sections', sections: sessionSections(input), context: 'folder' }),
  // The list view trades the age for the project and session, which matter more there.
  list: ({ servers }) => ({ kind: 'list', servers: byPort(servers), context: 'project+session' }),
};

export const isView = (value: unknown): value is View => typeof value === 'string' && Object.hasOwn(VIEWS, value);
