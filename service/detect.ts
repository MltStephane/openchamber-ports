/** Which processes count as servers an agent started. Pure predicates on what `/proc` tells about a process. */

export const SESSION_ENV = 'OPENCODE_SESSION_ID';

/** Started by an OpenCode agent or from an OpenChamber terminal. */
export const isFromAgent = (env: Map<string, string>): boolean =>
  env.has(SESSION_ENV) || env.get('OPENCODE') === '1' || env.get('OPENCODE_TERMINAL') === '1';

/** OpenChamber, OpenCode or one of their extension services: never listed nor stopped. */
export const isOpenChamberItself = (candidate: { pid: number; selfPid: number; env: Map<string, string>; command: string; name: string }): boolean =>
  candidate.pid === candidate.selfPid ||
  /^opencode$/i.test(candidate.name) ||
  candidate.command.includes('@openchamber/') ||
  /opencode serve/.test(candidate.command) ||
  candidate.env.has('OPENCHAMBER_SERVICE_TOKEN');
