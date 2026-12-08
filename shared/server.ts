/** A process listening on ports, started from an OpenChamber session. Shared by the service and the panel. */
export type Server = {
  pid: number;
  ports: number[];
  publicBind: boolean;
  command: string;
  name: string;
  cwd: string;
  sessionId: string | null;
  startedAt: number | null;
};
