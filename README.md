<div align="center">

# Ports

**Every server your agents started, with its port, in one place.**

Agents start dev servers all the time (`npm run dev`, `php artisan serve`, `python -m http.server`…) and rarely stop them. This extension for [OpenChamber](https://github.com/openchamber/openchamber) lists the servers started from your sessions, with their ports, their project and the session that started them, and stops them in one click.

![OpenChamber](https://img.shields.io/badge/OpenChamber-%E2%89%A5%202.9.1-d99a5b?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Linux](https://img.shields.io/badge/platform-Linux-6aa95b?style=flat-square&logo=linux&logoColor=white)
![Runtime deps](https://img.shields.io/badge/runtime%20deps-1-555?style=flat-square)
![i18n](https://img.shields.io/badge/i18n-EN%20%C2%B7%20FR-5a96d1?style=flat-square)

<br />

<table>
  <tr>
    <td align="center" width="50%"><img alt="Ports panel, dark theme: servers grouped by project, this project first, each row with its port, tool, age and session, and a stop button" src="docs/screenshots/project-dark.png" width="300" /><br /><sub>Projects view, dark theme</sub></td>
    <td align="center" width="50%"><img alt="Ports panel, Projects view, light theme" src="docs/screenshots/project-light.png" width="300" /><br /><sub>Projects view, light theme</sub></td>
  </tr>
</table>

</div>

---

## Why

A long day of agent sessions leaves a trail of servers behind: a Vite here, an `artisan serve` there, a preview nobody remembers starting. They hold ports, eat memory, and the next `npm run dev` lands on `:5174` instead of `:5173`. Finding them means `ss -ltnp`, guessing which PID belongs to which project, and `kill`. This extension **knows which session started each server**, so it can show them by project or by session and stop the right ones.

## Features

| | |
|---|---|
| 🔌 **Agent servers only** | Lists the processes that listen on a TCP port and were started by an OpenCode agent or from an OpenChamber terminal. Your own servers, OpenChamber, OpenCode and extension services are left out. |
| 🗂️ **Three views** | *Projects* (this session's project first), *Sessions* (this session first) and *List* (most recent first). The panel remembers your choice. |
| 🏷️ **Readable rows** | The main port, the other ports, the tool (`vite`, `artisan serve`, `php -S`, `http.server`…), how long it has been up, and its project or session. Hover a row for the full command line, folder and PID. |
| 🌐 **Network warning** | A *network* badge on servers that listen on every interface, so reachable from other machines, not only from `localhost`. |
| ⏹️ **Stop** | One server, or *Stop all* for a project or a session, with a confirmation. `SIGTERM` first, `SIGKILL` after 3 s for what is still alive. |
| 💬 **Back to the session** | A session title opens that session. |
| 🔖 **Sidebar marks** | Each session with open ports gets a mark in the sidebar: `2 open ports: :5173, :8000`. |
| 🌗 **Theme & language** | Follows OpenChamber's theme and `locale`: English and French, English for any other language. |

<table>
  <tr>
    <td align="center" width="50%"><img alt="Sessions view, dark theme: servers grouped by session, This session first, then Other sessions" src="docs/screenshots/session-dark.png" width="300" /><br /><sub>Sessions view, dark theme</sub></td>
    <td align="center" width="50%"><img alt="Sessions view, light theme" src="docs/screenshots/session-light.png" width="300" /><br /><sub>Sessions view, light theme</sub></td>
  </tr>
  <tr>
    <td align="center" width="50%"><img alt="List view, dark theme: every server, most recent first, with its folder" src="docs/screenshots/list-dark.png" width="300" /><br /><sub>List view, dark theme</sub></td>
    <td align="center" width="50%"><img alt="Stop all asks for confirmation, with Cancel and Yes, stop" src="docs/screenshots/confirm-dark.png" width="300" /><br /><sub>Stop all, with its confirmation</sub></td>
  </tr>
</table>

## Quick start

> [!NOTE]
> Requires OpenChamber **2.9.1** or later, running on **Linux**: the service reads `/proc` to find listening sockets and their processes.

1. Install the extension: in **Settings → Extensions**, paste the absolute path of this folder.
2. Update it later by raising `version`: OpenChamber offers the update in **Settings → Extensions**.
3. **Approve** what the extension asks for:
   - the **local service**, which reads `/proc` and stops the servers you ask it to;
   - **sessions**, to name each server's session and project and open a session from the panel;
   - **marks**, to show the open ports next to each session in the sidebar.
4. Click the <kbd>Ports</kbd> icon on the rail.

> [!TIP]
> The built files (`panel/main.js`, `service/main.js`) are what OpenChamber loads: it compiles nothing. After changing the sources, rebuild them (see [Development](#development)); the host restarts the service on its own when `service/main.js` changes.

## Using it

- **Switch view**: *Projects*, *Sessions* or *List* under the title.
- **Read a row**: the port on the left, then the tool and its other ports, then how long it has been up and where it belongs. Hover for the command line, the folder and the PID.
- **Open a session**: click a session title, in a group header or in a row. The current session is not a link.
- **Stop one server**: the stop button at the end of its row.
- **Stop a group**: *Stop all* on a project or a session with 2 servers or more, then *Yes, stop*. <kbd>Esc</kbd> or *Cancel* backs out.
- **Refresh**: the button next to the title reloads projects and sessions, then the servers. Otherwise the panel reads the servers every 10 s while it is visible, and the sidebar marks follow every 15 s.

## How it works

```mermaid
flowchart LR
  subgraph OC["OpenChamber"]
    P["Ports panel<br/><sub>sandboxed iframe</sub>"]
    H["Host proxy<br/><sub>host.serviceRequest</sub>"]
    M["Sidebar marks"]
  end
  S["Local service<br/><sub>Node · 127.0.0.1 · token</sub>"]
  F[("/proc<br/><sub>sockets, environment, command lines</sub>")]
  K["Servers<br/><sub>SIGTERM, then SIGKILL</sub>"]
  P -- "GET /servers · POST /stop" --> H --> S
  P -- "projects, sessions, worktrees" --> OC
  S -- "setMark, every 15 s" --> M
  S --> F
  S --> K
```

The panel runs in a sandboxed iframe with no network. It goes through `host.serviceRequest` to a local Node service that OpenChamber starts and keeps running (`contributes.service`). The service listens on `127.0.0.1` and requires the `OPENCHAMBER_SERVICE_TOKEN` token.

- **Sockets**: the listening TCP sockets of the machine, from `/proc/net/tcp` and `/proc/net/tcp6`. A socket bound to `127.0.0.1` or `::1` is local; any other address gets the *network* badge.
- **Processes**: each process's open file descriptors tie it to its sockets. Its environment says who started it: `OPENCODE_SESSION_ID` (the session), `OPENCODE=1` or `OPENCODE_TERMINAL=1`. A process without any of them is not listed.
- **Left out**: OpenChamber, OpenCode (`opencode`, `opencode serve`), `@openchamber/` packages, and any process holding `OPENCHAMBER_SERVICE_TOKEN`, so extension services. The service never lists nor stops itself.
- **Names**: the panel reads the open projects, their worktrees and their sessions from OpenChamber. A server belongs to the project whose folder holds its working folder, and to the session in its environment.
- **Stop**: only PIDs of the current scan are signalled, so a PID reused by another process in between is never hit. `SIGTERM`, up to 3 s for the process to exit, then `SIGKILL`. The answer says how many stopped and which refused.
- **Marks**: every 15 s and after each stop, the service sets the sidebar mark of each session with open ports (up to 8 ports, then `…`) and clears the others. Marks use the language the panel last sent.
- **Nothing stored**: the service writes no file. The panel keeps only the chosen view, in the extension's storage.

### Service API

| Route | Body / query | Response |
|---|---|---|
| `GET /health` | | `{}` |
| `GET /servers` | `locale` (optional) | `{ servers: Server[] }` (`shared/server.ts`), most recent first. The locale is kept for the sidebar marks. |
| `POST /stop` | `{ pids: number[] }` | `{ stopped, failed: number[], unknown: number[] }`: `unknown` lists the PIDs that were not in the scan and were left alone |

## Limits

- **Linux only.** The service reads `/proc`; on macOS or Windows it finds nothing.
- Only servers started by an agent or from an OpenChamber terminal. A server you started in another terminal is not listed, even inside a project.
- Only TCP listening sockets. UDP and Unix sockets are not shown.
- A server only shows the session it was started from when the agent passed `OPENCODE_SESSION_ID` on; otherwise it sits under *Unknown session*.
- A process that ignores `SIGTERM` and survives `SIGKILL` (a zombie, or one owned by another user) is reported as refusing to stop.

## Development

```sh
bun install
bunx openchamber-guest-bundle panel/main.ts panel/main.js                  # panel (browser)
bunx openchamber-guest-bundle --node service/main.ts service/main.js       # service (Node)
bunx tsc -p .                                                              # typecheck
bunx openchamber-guest-check
bun test
```

The tests cover which processes count as agent servers, the tool names and ages, the grouping by project and session, the stop sequence (grace period, `SIGKILL`, unknown PIDs), the sidebar marks, the service routes, and the dictionaries (same keys and placeholders in English and French).

`dev/harness.html` stands in for OpenChamber with fake data, for captures and visual checks without a running service. Serve the folder, then open it with its parameters:

```sh
python3 -m http.server 48731
# http://localhost:48731/dev/harness.html?theme=dark&view=project&state=normal&current=1&locale=en
```

| Parameter | Values |
|---|---|
| `theme` | `light`, `dark` |
| `view` | `project`, `session`, `list` |
| `state` | `normal`, `loading`, `error`, `empty`, `one`, `long` |
| `current` | `1` (a current session), `0` |
| `locale` | `en`, `fr` |

<details>
<summary><strong>Project layout</strong></summary>

```
package.json          manifest (openchamber.contributes: panel, service, marks, capabilities)
AGENTS.md             working rules for coding agents
DESIGN.md             panel design: tokens, components, patterns
panel/index.html      page loaded in the iframe, with its styles
panel/main.ts         host wiring: refresh loop, stop calls, view storage
panel/store.ts        panel state and its subscribers
panel/workspace.ts    projects, worktrees and sessions from OpenChamber, server to project
panel/grouping.ts     the three views: sections and groups (pure)
panel/render.ts       the panel for one state: header, tabs, groups, rows, confirmation
panel/ui.ts           DOM helpers: rows, groups, buttons, segmented control
panel/main.js         panel bundle (built)
service/main.ts       composition root: HTTP server, token, marks loop
service/procfs.ts     low-level /proc reads: sockets, PIDs, environment, command line, start time
service/detect.ts     which processes count as agent servers (pure)
service/scan.ts       the servers, most recent first
service/stopper.ts    SIGTERM, grace period, SIGKILL
service/marks.ts      sidebar mark texts and their sync
service/routes.ts     /servers and /stop
service/main.js       service bundle (built)
shared/server.ts      the Server type, shared by the service and the panel
shared/i18n.ts        English and French texts
shared/format.ts      tool names, ages, short paths
shared/paths.ts       folder containment
dev/harness.html      mock host with fake data
dev/reference.html    design reference page
docs/screenshots/     README screenshots (fake data)
test/                 bun tests
```

</details>

## More OpenChamber extensions

| | |
|---|---|
| [**Context**](https://github.com/MltStephane/openchamber-context) | Claude Code's `/context` for the open session: what fills the context window and how close compaction is. |
| [**Git Graph**](https://github.com/MltStephane/openchamber-git-graph) | A live, read-only git history graph of the open project, one click from each commit's diff. |
| [**Ploi**](https://github.com/MltStephane/openchamber-ploi) | Your Ploi servers and sites checked live, with insights per site and one-click fix sessions. |
| [**Token budget**](https://github.com/MltStephane/openchamber-token-budget) | How many tokens your Claude or Codex subscription quota really holds, in Work Status. |
