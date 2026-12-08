# Ports: design system

Direction: a calm, grouped list. One column, reading width capped at 720 px, the
port number first, the tool name second, everything else muted. The visual reference
is `dev/reference.html` (all states, light and dark), served with
`python3 -m http.server 48731` from this folder.

## Tokens (`panel/index.html`, `:root`)

Colours never get hard-coded: each `--ports-*` token maps to an OpenChamber theme
variable (`--oc-*`, set by `applyHostReady`). Ratios are WCAG contrast, measured
on the real OpenChamber light / dark themes with the harness.

| Token | Source | Use | Light | Dark |
|---|---|---|---|---|
| `--ports-fg` | `--oc-fg` | titles, port, tool | 9.57 | 13.27 |
| `--ports-muted` | `--oc-muted` | meta, summary, idle tabs | 5.13 to 5.40 (tabs 4.95) | 6.05 to 6.19 |
| `--ports-accent` | `--oc-primary-text` | "This session", focus ring | 6.81 | 8.20 |
| `--ports-danger` | `--oc-error-text` | "Stop all", confirm question | 6.24 | 6.40 |
| `--ports-danger-solid` / `-on` | `--oc-error` / `--oc-primary-fg` | filled "Yes, stop" | 5.20 | 5.58 |
| `--ports-warning` on `--ports-warning-tint` | `--oc-warning-text`, 8% `--oc-warning` | "network" badge | 4.88 | 6.33 |
| `--ports-surface`, `--ports-line`, `--ports-track` | muted surface, border, elevated | group card, dividers, tab track | | |

Rule: any new text colour gets measured on both themes and stays at 4.5:1 or above.

- Type scale: `--ports-text-sm` 12, `-md` 13, `-lg` 14, `-xl` 17 px. Port in `--ports-mono`, tabular figures.
- Spacing: `--ports-space-1..4` = 4, 8, 12, 16 px. Radius 10 (cards, track) and 8 (buttons).
- Targets: `--ports-target` 32 px and `--ports-row` 40 px with a mouse; 44 and 52 px under `@media (pointer: coarse)`.

## Components (`panel/ui.ts`)

Each builder has a header comment with role, props and an example. Summary:

- `iconButton`: one action on a row or the header (refresh, stop). The label is the accessible name and the tooltip; `busy` swaps the icon for a spinner and disables it.
- `textButton`: written action ("Stop all", "Cancel", "Yes, stop"). Tones: default, `danger`, `solid`.
- `segmented`: ARIA tablist, arrow keys, Home and End. Replaces the kit tabs.
- `sectionLabel`: names a run of groups; `accent` only for the current session or project.
- `group`: title (a link to the session when it is another one), sub line, optional action, and its rows in a card.
- `serverRow`: port, tool line, meta line, action; full command, cwd and PID in the tooltip.
- `badge`: short warning tag ("network").
- Kit components kept: `mountSpinner`, `mountBanner`, `mountEmpty` for loading, error, empty.

## Patterns

- Destructive group action: confirmation in place ("Stop 2 servers?", "Cancel", "Yes, stop"), focus lands on "Cancel", Escape cancels, no timeout. A single row stops without confirmation.
- Focus survives re-renders (10 s refresh included): every focusable element carries `data-fk`, `renderPanel()` (`panel/render.ts`) restores it.
- Motion: none on hover. The only animation (spinner) sits under `prefers-reduced-motion: no-preference`.
- Texts: always through `t()` (`shared/i18n.ts`), EN and FR, following the app locale. No em dash.
- Views: Sessions (this session, other sessions, unknown), Projects (this project, other projects, no project last), List (by port, meta shows project and session instead of the age).
