/**
 * Ports panel components. Plain DOM builders styled by the tokens in `index.html`.
 * Each builder returns its root element; the caller appends it. Docs and examples: DESIGN.md.
 * `data-fk` (focus key) lets `renderPanel()` put the keyboard focus back after a full redraw.
 */

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

const ICONS = {
  refresh: '<path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  stop: '<rect x="3.5" y="3.5" width="9" height="9" rx="2" fill="currentColor"/>',
  chevron: '<path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
} as const;

export const icon = (name: keyof typeof ICONS) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICONS[name];
  return svg;
};

/**
 * Icon button. Role: a single action on a row or in the header.
 * Props: label (accessible name and tooltip), icon, onClick, busy (disabled with a spinner, label says so), tone.
 * Example: iconButton({ label: 'Stop vite on port 5173', icon: 'stop', tone: 'danger', fk: 'stop-41210', onClick })
 */
export const iconButton = (props: { label: string; icon: keyof typeof ICONS; onClick: () => void; busy?: boolean; tone?: 'danger'; fk: string }) => {
  const button = el('button', `icon-button${props.tone ? ` tone-${props.tone}` : ''}`);
  button.type = 'button';
  button.dataset.fk = props.fk;
  button.setAttribute('aria-label', props.label);
  button.title = props.label;
  if (props.busy) {
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.append(el('span', 'spinner'));
  } else {
    button.append(icon(props.icon));
    button.addEventListener('click', props.onClick);
  }
  return button;
};

/**
 * Text button. Role: a secondary action written out ("Stop all", "Cancel") or a confirmation.
 * Props: text, onClick, tone (danger = error text colour; solid = filled danger), label (accessible name when the text is not enough).
 */
export const textButton = (props: { text: string; onClick: () => void; tone?: 'danger' | 'solid'; label?: string; fk: string }) => {
  const button = el('button', `text-button${props.tone ? ` tone-${props.tone}` : ''}`, props.text);
  button.type = 'button';
  button.dataset.fk = props.fk;
  if (props.label) button.setAttribute('aria-label', props.label);
  button.addEventListener('click', props.onClick);
  return button;
};

/**
 * Segmented tabs. Role: switch between views of the same data. Arrow keys move and select (ARIA tabs pattern).
 * Props: label (tablist name), items, active, onChange.
 */
export const segmented = <T extends string>(props: { label: string; items: { id: T; text: string }[]; active: T; onChange: (id: T) => void }) => {
  const list = el('div', 'segmented');
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', props.label);
  const buttons = props.items.map((item) => {
    const tab = el('button', undefined, item.text);
    tab.type = 'button';
    tab.dataset.fk = `tab-${item.id}`;
    tab.setAttribute('role', 'tab');
    const selected = item.id === props.active;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    tab.addEventListener('click', () => { if (!selected) props.onChange(item.id); });
    return tab;
  });
  list.addEventListener('keydown', (event) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const index = props.items.findIndex((item) => item.id === props.active);
    const next = props.items[(index + step + props.items.length) % props.items.length]!;
    props.onChange(next.id);
  });
  list.append(...buttons);
  return list;
};

/** Section label. Role: names a run of groups ("This session", "Other sessions"). accent = the current session. */
export const sectionLabel = (text: string, accent = false) => {
  const label = el('h2', `section-label${accent ? ' accent' : ''}`, text);
  return label;
};

/**
 * Group. Role: one session or project with its servers.
 * Slots: title (text or a button that opens the session), sub (muted line), action (stop all or its confirmation), rows.
 */
export const group = (slots: { title: HTMLElement; sub: string; action?: HTMLElement; rows: HTMLElement[] }) => {
  const section = el('section', 'group');
  const head = el('div', 'group-head');
  const text = el('div', 'group-text');
  text.append(slots.title, el('p', 'group-sub', slots.sub));
  head.append(text);
  if (slots.action) head.append(slots.action);
  const list = el('ul', 'rows');
  for (const row of slots.rows) list.append(row);
  section.append(head, list);
  return section;
};

/**
 * Server row. Role: one listening process.
 * Slots: port (main port), tool (name and badges), meta (muted line, may hold a session link), action (stop button).
 * Props: details (full command, folder and PID, shown as tooltip).
 */
export const serverRow = (slots: { port: string; tool: HTMLElement; meta: HTMLElement; action: HTMLElement; details: string }) => {
  const row = el('li', 'row');
  const port = el('span', 'row-port', slots.port);
  const main = el('div', 'row-main');
  main.title = slots.details;
  slots.tool.classList.add('row-tool');
  slots.meta.classList.add('row-meta');
  main.append(slots.tool, slots.meta);
  row.append(port, main, slots.action);
  return row;
};

/** Badge. Role: a short property worth noticing (warning tone: listens on the network). */
export const badge = (text: string, title: string) => {
  const node = el('span', 'badge', text);
  node.title = title;
  return node;
};
