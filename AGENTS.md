# Ports extension

OpenChamber extension listing the servers and ports started from OpenChamber sessions.

- Panel UI: read `DESIGN.md` before any visual change (tokens, components, patterns). Reference page: `dev/reference.html`.
- Texts: through `t()` in `shared/i18n.ts`, EN and FR. No em dash.
- Check after a change:
  - `bunx openchamber-guest-bundle panel/main.ts panel/main.js`
  - `bunx openchamber-guest-bundle --node service/main.ts service/main.js` (the host restarts the service when the file changes)
  - `bunx tsc -p .`
  - `bunx openchamber-guest-check`
  - `bun test`
- Mock host for captures: `dev/harness.html?theme=light|dark&view=project|session|list&state=normal|loading|error|empty|one|long&current=0|1&locale=fr|en`.
- Do not change detection or stop behaviour (`service/detect.ts`, `service/scan.ts`, `service/procfs.ts`, `service/stopper.ts`) without agreement.
