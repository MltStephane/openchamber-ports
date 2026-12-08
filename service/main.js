// service/main.ts
import http from "node:http";
// node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = new WeakMap;
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== undefined)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1000));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;
// node_modules/@openchamber/sdk/dist/manifest.js
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);
// node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_IDLE_MS = 10 * 60000;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);
// node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_HOST_PATH = "/service/call";
var OPENCHAMBER_HOST_CALLBACK_URL_ENV = "OPENCHAMBER_HOST_CALLBACK_URL";
var SERVICE_HOST_TIMEOUT_MS = 30000;
var SERVICE_SCHEDULE_IDLE_MS = 10 * 60000;
var MENTIONS_IDLE_MS = 10 * 60000;
class ServiceHostError extends Error {
  code;
  status;
  constructor(message, code, status) {
    super(message);
    this.name = "ServiceHostError";
    this.code = code;
    this.status = status;
  }
}
var createServiceHost = ({ env }) => {
  const call = async (method, input) => {
    const base = env[OPENCHAMBER_HOST_CALLBACK_URL_ENV];
    const token = env.OPENCHAMBER_SERVICE_TOKEN;
    if (!base || !token)
      throw new ServiceHostError("This service was not started by OpenChamber.", "HOST_UNAVAILABLE", 0);
    let response;
    try {
      response = await fetch(`${base.replace(/\/+$/, "")}${SERVICE_HOST_PATH}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ method, input }),
        signal: AbortSignal.timeout(SERVICE_HOST_TIMEOUT_MS)
      });
    } catch {
      throw new ServiceHostError("OpenChamber did not answer.", "HOST_UNAVAILABLE", 0);
    }
    const body = await response.json().catch(() => null);
    if (response.ok && body?.result !== undefined)
      return body.result;
    throw new ServiceHostError(body?.error?.message ?? `OpenChamber answered HTTP ${response.status}.`, body?.error?.code ?? "HOST_UNAVAILABLE", response.status);
  };
  return {
    sessions: {
      start: (input) => call("sessions.start", input),
      send: (sessionId, prompt) => call("sessions.send", { sessionId, prompt }),
      retry: (sessionId) => call("sessions.retry", { sessionId }),
      status: (sessionId) => call("sessions.status", { sessionId }),
      lastReply: (sessionId) => call("sessions.lastReply", { sessionId }),
      stop: (sessionId) => call("sessions.stop", { sessionId }),
      answerPermission: (sessionId, requestId, answer) => call("sessions.answerPermission", { sessionId, requestId, ...answer }),
      answerForm: (sessionId, formId, values, message) => call("sessions.answerForm", { sessionId, formId, values, ...message === undefined ? {} : { message } })
    },
    setInstructions: (directory, text) => call("instructions.set", { directory, text }),
    emit: (topic, data) => call("panels.emit", { topic, data }),
    readSettings: () => call("settings.read", {}).then(({ settings }) => settings),
    needsConfiguration: (message) => call("status.set", { needsConfiguration: message }),
    setMark: (target, mark) => call("marks.set", { target, mark }),
    providerAccounts: {
      list: () => call("providerAccounts.list", {}).then(({ providers }) => providers),
      activate: (input) => call("providerAccounts.activate", input)
    }
  };
};
// node_modules/@openchamber/sdk/dist/file-editor.js
var patternExpressions = new Map;
// node_modules/@openchamber/sdk/dist/contract.js
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 60000;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);
var HOST_PUSH_TYPES = new Set([
  "workspace",
  "shells",
  "ready",
  "directory",
  "session",
  "connection",
  "settings",
  "session-lifecycle",
  "item",
  "resolve",
  "action",
  "service-event",
  "status-control-event",
  "popover-closed",
  "file-open",
  "file-snapshot",
  "file-saved",
  "generate-late",
  "microphone-audio",
  "microphone-ended"
]);
// node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 60000;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 60000;
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 60000;
var TRACKER_PROVIDER_IDLE_MS = 10 * 60000;
var QUOTA_PROVIDER_IDLE_MS = 10 * 60000;
// node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);
// shared/i18n.ts
var en = {
  title: "Ports",
  refresh: "Refresh",
  "tabs.label": "Group by",
  "tabs.session": "Sessions",
  "tabs.project": "Projects",
  "tabs.list": "List",
  "count.servers": { one: "{count} server", other: "{count} servers" },
  "count.ports": { one: "{count} port", other: "{count} ports" },
  "section.current": "This session",
  "section.others": "Other sessions",
  "section.currentProject": "This project",
  "section.otherProjects": "Other projects",
  "session.unknown": "Unknown session",
  "session.unknownSub": "no session passed on",
  "session.short": "Session {id}",
  "session.archived": "Session {id} (archived or outside a project)",
  "session.open": "Open the session",
  "session.gone": "This session no longer exists or is not in an open project.",
  "project.none": "Outside a project",
  "project.noneSub": "folders that belong to no project",
  "row.since": "up {age}",
  "row.network": "network",
  "row.networkTitle": "Listens on all interfaces: reachable from the network",
  "row.morePorts": "+ {ports}",
  "row.details": `{command}
{cwd}
PID {pid}`,
  "stop.one": "Stop {tool} on port {port}",
  "stop.busy": "Stopping {tool}…",
  "stop.all": "Stop all",
  "stop.allLabel": "Stop all {count} servers of {group}",
  "stop.confirm": { one: "Stop {count} server?", other: "Stop {count} servers?" },
  "stop.yes": "Yes, stop",
  "stop.no": "Cancel",
  "stop.done": "Stopped: {label}.",
  "stop.refused": { one: "{label}: {count} process refuses to stop.", other: "{label}: {count} processes refuse to stop." },
  "stop.failed": "{label}: cannot stop, the Ports service does not answer.",
  loading: "Looking for open ports…",
  "error.title": "The Ports service does not answer",
  "error.retry": "Retry",
  "empty.title": "No open port",
  "empty.body": "Servers an agent starts (npm run dev, php artisan serve…) show up here.",
  "age.min": "{count} min",
  "age.h": "{count} h",
  "age.d": "{count} d",
  "mark.ports": { one: "{count} open port: {list}", other: "{count} open ports: {list}" }
};
var fr = {
  title: "Ports",
  refresh: "Actualiser",
  "tabs.label": "Regrouper par",
  "tabs.session": "Sessions",
  "tabs.project": "Projets",
  "tabs.list": "Liste",
  "count.servers": { one: "{count} serveur", other: "{count} serveurs" },
  "count.ports": { one: "{count} port", other: "{count} ports" },
  "section.current": "Cette session",
  "section.others": "Autres sessions",
  "section.currentProject": "Ce projet",
  "section.otherProjects": "Autres projets",
  "session.unknown": "Session inconnue",
  "session.unknownSub": "session non transmise",
  "session.short": "Session {id}",
  "session.archived": "Session {id} (archivée ou hors projet)",
  "session.open": "Ouvrir la session",
  "session.gone": "Cette session n'existe plus ou n'est pas dans un projet ouvert.",
  "project.none": "Hors projet",
  "project.noneSub": "dossiers qui ne sont dans aucun projet",
  "row.since": "depuis {age}",
  "row.network": "réseau",
  "row.networkTitle": "Écoute sur toutes les interfaces : accessible depuis le réseau",
  "row.morePorts": "+ {ports}",
  "row.details": `{command}
{cwd}
PID {pid}`,
  "stop.one": "Arrêter {tool} sur le port {port}",
  "stop.busy": "Arrêt de {tool}…",
  "stop.all": "Tout arrêter",
  "stop.allLabel": "Arrêter les {count} serveurs de {group}",
  "stop.confirm": { one: "Arrêter {count} serveur ?", other: "Arrêter {count} serveurs ?" },
  "stop.yes": "Oui, arrêter",
  "stop.no": "Annuler",
  "stop.done": "Arrêt effectué : {label}.",
  "stop.refused": { one: "{label} : {count} processus refuse de s'arrêter.", other: "{label} : {count} processus refusent de s'arrêter." },
  "stop.failed": "{label} : arrêt impossible, le service Ports ne répond pas.",
  loading: "Recherche des ports…",
  "error.title": "Le service Ports ne répond pas",
  "error.retry": "Réessayer",
  "empty.title": "Aucun port ouvert",
  "empty.body": "Les serveurs qu'un agent lance (npm run dev, php artisan serve…) apparaissent ici.",
  "age.min": "{count} min",
  "age.h": "{count} h",
  "age.d": "{count} j",
  "mark.ports": { one: "{count} port ouvert : {list}", other: "{count} ports ouverts : {list}" }
};
var DICTIONARIES = { en, fr };
var isLocale = (tag) => Object.hasOwn(DICTIONARIES, tag);
var resolveLocale = (tag) => {
  const normalized = (tag ?? "").trim().toLowerCase();
  if (isLocale(normalized))
    return normalized;
  const base = normalized.split("-")[0] ?? "";
  return isLocale(base) ? base : "en";
};
var current = "en";
var setLocale = (tag) => {
  current = resolveLocale(tag);
  return current;
};
var t = (key, params = {}) => {
  const entry = DICTIONARIES[current][key];
  const { count } = params;
  const template = typeof entry === "string" ? entry : typeof count === "number" && new Intl.PluralRules(current).select(count) === "one" ? entry.one : entry.other;
  return template.replace(/\{(\w+)\}/g, (placeholder, name) => {
    const value = params[name];
    return value === undefined ? placeholder : String(value);
  });
};

// service/marks.ts
var PORTS_SHOWN_MAX = 8;
var markTexts = (servers) => {
  const bySession = new Map;
  for (const server of servers) {
    if (!server.sessionId)
      continue;
    bySession.set(server.sessionId, [...bySession.get(server.sessionId) ?? [], ...server.ports]);
  }
  const texts = new Map;
  for (const [sessionId, ports] of bySession) {
    const unique = [...new Set(ports)].sort((a, b) => a - b);
    const list = unique.slice(0, PORTS_SHOWN_MAX).map((p) => `:${p}`).join(", ") + (unique.length > PORTS_SHOWN_MAX ? "…" : "");
    texts.set(sessionId, t("mark.ports", { count: unique.length, list }));
  }
  return texts;
};
var createMarkSync = ({ setMark }) => {
  const marked = new Map;
  return async (servers) => {
    const texts = markTexts(servers);
    for (const [sessionId, text] of texts) {
      if (marked.get(sessionId) === text)
        continue;
      try {
        await setMark(sessionId, { icon: "server", tone: "info", text });
        marked.set(sessionId, text);
      } catch {}
    }
    for (const sessionId of [...marked.keys()]) {
      if (texts.has(sessionId))
        continue;
      try {
        await setMark(sessionId, null);
        marked.delete(sessionId);
      } catch {}
    }
  };
};

// service/procfs.ts
import fs from "node:fs";
var TCP_TABLES = ["/proc/net/tcp", "/proc/net/tcp6"];
var STATE_LISTEN = "0A";
var LOOPBACK_ADDRESSES = [/^0100007F$/i, /^0{24}01000000$/i, /^0000000000000000FFFF00000100007F$/i];
var CLOCK_TICKS_PER_SECOND = 100;
var SOCKET_LINK = "socket:[";
var readText = (path) => {
  try {
    return fs.readFileSync(path, "utf8");
  } catch {
    return null;
  }
};
var listeningSockets = () => {
  const sockets = new Map;
  for (const file of TCP_TABLES) {
    const text = readText(file);
    if (!text)
      continue;
    for (const line of text.split(`
`).slice(1)) {
      const cols = line.trim().split(/\s+/);
      const [, local, , state, , , , , , inode] = cols;
      if (!local || !inode || state !== STATE_LISTEN)
        continue;
      const [addr = "", portHex = "0"] = local.split(":");
      const loopback = LOOPBACK_ADDRESSES.some((pattern) => pattern.test(addr));
      sockets.set(inode, { port: parseInt(portHex, 16), publicBind: !loopback });
    }
  }
  return sockets;
};
var bootTime = (() => {
  const match = readText("/proc/stat")?.match(/^btime (\d+)/m);
  return match ? Number(match[1]) * 1000 : null;
})();
var startTimeOf = (pid) => {
  const stat = readText(`/proc/${pid}/stat`);
  if (!stat || bootTime === null)
    return null;
  const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  return bootTime + Number(fields[19]) / CLOCK_TICKS_PER_SECOND * 1000;
};
var pids = () => {
  try {
    return fs.readdirSync("/proc").filter((entry) => /^\d+$/.test(entry)).map(Number);
  } catch {
    return null;
  }
};
var socketInodesOf = (pid) => {
  let fds;
  try {
    fds = fs.readdirSync(`/proc/${pid}/fd`);
  } catch {
    return [];
  }
  const inodes = [];
  for (const fd of fds) {
    let link;
    try {
      link = fs.readlinkSync(`/proc/${pid}/fd/${fd}`);
    } catch {
      continue;
    }
    const inode = link.startsWith(SOCKET_LINK) ? link.slice(SOCKET_LINK.length, -1) : null;
    if (inode)
      inodes.push(inode);
  }
  return inodes;
};
var envOf = (pid) => {
  const env = new Map;
  for (const pair of (readText(`/proc/${pid}/environ`) ?? "").split("\x00")) {
    const at = pair.indexOf("=");
    if (at > 0)
      env.set(pair.slice(0, at), pair.slice(at + 1));
  }
  return env;
};
var commandLineOf = (pid) => (readText(`/proc/${pid}/cmdline`) ?? "").split("\x00").filter(Boolean).join(" ");
var nameOf = (pid) => (readText(`/proc/${pid}/comm`) ?? "").trim();
var cwdOf = (pid) => {
  try {
    return fs.readlinkSync(`/proc/${pid}/cwd`).replace(/ \(deleted\)$/, "");
  } catch {
    return "";
  }
};
var procfs = { listeningSockets, startTimeOf, pids, socketInodesOf, envOf, commandLineOf, nameOf, cwdOf };

// service/routes.ts
var NOT_FOUND = { status: 404, data: {} };
var createRouter = ({ scan, stop, setLocale: setLocale2 }) => {
  const handlers = new Map([
    ["/servers", (_method, url) => {
      const locale = url.searchParams.get("locale");
      if (locale)
        setLocale2(locale);
      return { status: 200, data: { servers: scan() } };
    }],
    ["/stop", async (method, _url, body) => {
      if (method !== "POST")
        return NOT_FOUND;
      const { pids: pids2 } = JSON.parse(body || "{}");
      const list = Array.isArray(pids2) ? pids2.filter((p) => Number.isInteger(p)) : [];
      return { status: 200, data: await stop(list) };
    }]
  ]);
  return async (method, url, body) => {
    const handler = handlers.get(url.pathname);
    return handler ? handler(method, url, body) : NOT_FOUND;
  };
};

// service/detect.ts
var SESSION_ENV = "OPENCODE_SESSION_ID";
var isFromAgent = (env) => env.has(SESSION_ENV) || env.get("OPENCODE") === "1" || env.get("OPENCODE_TERMINAL") === "1";
var isOpenChamberItself = (candidate) => candidate.pid === candidate.selfPid || /^opencode$/i.test(candidate.name) || candidate.command.includes("@openchamber/") || /opencode serve/.test(candidate.command) || candidate.env.has("OPENCHAMBER_SERVICE_TOKEN");

// service/scan.ts
var createScan = ({ proc, selfPid }) => () => {
  const sockets = proc.listeningSockets();
  const pids2 = proc.pids();
  if (!pids2)
    return [];
  const servers = [];
  for (const pid of pids2) {
    const found = proc.socketInodesOf(pid).map((inode) => sockets.get(inode)).filter((socket) => socket !== undefined);
    if (found.length === 0)
      continue;
    const env = proc.envOf(pid);
    const command = proc.commandLineOf(pid);
    const name = proc.nameOf(pid);
    if (!isFromAgent(env) || isOpenChamberItself({ pid, selfPid, env, command, name }))
      continue;
    servers.push({
      pid,
      ports: [...new Set(found.map((s) => s.port))].sort((a, b) => a - b),
      publicBind: found.some((s) => s.publicBind),
      command: command || name,
      name,
      cwd: proc.cwdOf(pid),
      sessionId: env.get(SESSION_ENV) ?? null,
      startedAt: proc.startTimeOf(pid)
    });
  }
  return servers.sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0));
};

// service/stopper.ts
var TERM_GRACE_MS = 3000;
var ALIVE_POLL_MS = 150;
var KILL_SETTLE_MS = 200;
var createStopper = ({ scan, kill, isAlive, sleep, now, onStopped }) => {
  const signal = (pids2, name) => {
    for (const pid of pids2) {
      try {
        kill(pid, name);
      } catch {}
    }
  };
  return async (pids2) => {
    const known = new Set(scan().map((server) => server.pid));
    const targets = pids2.filter((pid) => known.has(pid));
    signal(targets, "SIGTERM");
    const deadline = now() + TERM_GRACE_MS;
    while (now() < deadline && targets.some(isAlive))
      await sleep(ALIVE_POLL_MS);
    signal(targets.filter(isAlive), "SIGKILL");
    await sleep(KILL_SETTLE_MS);
    const failed = targets.filter(isAlive);
    onStopped();
    return { stopped: targets.length - failed.length, failed, unknown: pids2.filter((pid) => !known.has(pid)) };
  };
};

// service/main.ts
var MARKS_INTERVAL_MS = 15000;
var host = createServiceHost({ env: process.env });
var token = process.env.OPENCHAMBER_SERVICE_TOKEN;
var isAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
var scan = createScan({ proc: procfs, selfPid: process.pid });
var markLocale = null;
var syncMarks = createMarkSync({ setMark: (sessionId, mark) => host.setMark({ sessionId }, mark) });
var refreshMarks = async () => {
  setLocale(markLocale);
  await syncMarks(scan());
};
var stop = createStopper({
  scan,
  kill: (pid, signal) => {
    process.kill(pid, signal);
  },
  isAlive,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now: Date.now,
  onStopped: () => {
    refreshMarks();
  }
});
var route = createRouter({
  scan,
  stop,
  setLocale: (locale) => {
    markLocale = locale;
    setLocale(locale);
  }
});
var reply = (res, status, data) => {
  res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
};
http.createServer((req, res) => {
  if (req.headers.authorization !== `Bearer ${token}`) {
    res.writeHead(401).end();
    return;
  }
  const url = new URL(req.url ?? "/", "http://x");
  if (url.pathname === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
    return;
  }
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
  });
  req.on("end", () => {
    route(req.method ?? "GET", url, body).then(({ status, data }) => reply(res, status, data), (error) => reply(res, 500, { message: String(error?.message ?? error) }));
  });
}).listen(Number(process.env.OPENCHAMBER_SERVICE_PORT), "127.0.0.1");
refreshMarks();
setInterval(() => {
  refreshMarks();
}, MARKS_INTERVAL_MS);
