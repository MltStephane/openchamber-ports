/** A message whose form depends on the `count` parameter. */
type Plural = { one: string; other: string };

/** Reference dictionary: every other language must have the same keys and forms. */
const en = {
  'title': 'Ports',
  'refresh': 'Refresh',
  'tabs.label': 'Group by',
  'tabs.session': 'Sessions',
  'tabs.project': 'Projects',
  'tabs.list': 'List',
  'count.servers': { one: '{count} server', other: '{count} servers' },
  'count.ports': { one: '{count} port', other: '{count} ports' },
  'section.current': 'This session',
  'section.others': 'Other sessions',
  'section.currentProject': 'This project',
  'section.otherProjects': 'Other projects',
  'session.unknown': 'Unknown session',
  'session.unknownSub': 'no session passed on',
  'session.short': 'Session {id}',
  'session.archived': 'Session {id} (archived or outside a project)',
  'session.open': 'Open the session',
  'session.gone': 'This session no longer exists or is not in an open project.',
  'project.none': 'Outside a project',
  'project.noneSub': 'folders that belong to no project',
  'row.since': 'up {age}',
  'row.network': 'network',
  'row.networkTitle': 'Listens on all interfaces: reachable from the network',
  'row.morePorts': '+ {ports}',
  'row.details': '{command}\n{cwd}\nPID {pid}',
  'stop.one': 'Stop {tool} on port {port}',
  'stop.busy': 'Stopping {tool}…',
  'stop.all': 'Stop all',
  'stop.allLabel': 'Stop all {count} servers of {group}',
  'stop.confirm': { one: 'Stop {count} server?', other: 'Stop {count} servers?' },
  'stop.yes': 'Yes, stop',
  'stop.no': 'Cancel',
  'stop.done': 'Stopped: {label}.',
  'stop.refused': { one: '{label}: {count} process refuses to stop.', other: '{label}: {count} processes refuse to stop.' },
  'stop.failed': '{label}: cannot stop, the Ports service does not answer.',
  'loading': 'Looking for open ports…',
  'error.title': 'The Ports service does not answer',
  'error.retry': 'Retry',
  'empty.title': 'No open port',
  'empty.body': 'Servers an agent starts (npm run dev, php artisan serve…) show up here.',
  'age.min': '{count} min',
  'age.h': '{count} h',
  'age.d': '{count} d',
  'mark.ports': { one: '{count} open port: {list}', other: '{count} open ports: {list}' },
} satisfies Record<string, string | Plural>;

const fr: { [K in keyof typeof en]: (typeof en)[K] extends Plural ? Plural : string } = {
  'title': 'Ports',
  'refresh': 'Actualiser',
  'tabs.label': 'Regrouper par',
  'tabs.session': 'Sessions',
  'tabs.project': 'Projets',
  'tabs.list': 'Liste',
  'count.servers': { one: '{count} serveur', other: '{count} serveurs' },
  'count.ports': { one: '{count} port', other: '{count} ports' },
  'section.current': 'Cette session',
  'section.others': 'Autres sessions',
  'section.currentProject': 'Ce projet',
  'section.otherProjects': 'Autres projets',
  'session.unknown': 'Session inconnue',
  'session.unknownSub': 'session non transmise',
  'session.short': 'Session {id}',
  'session.archived': 'Session {id} (archivée ou hors projet)',
  'session.open': 'Ouvrir la session',
  'session.gone': "Cette session n'existe plus ou n'est pas dans un projet ouvert.",
  'project.none': 'Hors projet',
  'project.noneSub': 'dossiers qui ne sont dans aucun projet',
  'row.since': 'depuis {age}',
  'row.network': 'réseau',
  'row.networkTitle': 'Écoute sur toutes les interfaces : accessible depuis le réseau',
  'row.morePorts': '+ {ports}',
  'row.details': '{command}\n{cwd}\nPID {pid}',
  'stop.one': 'Arrêter {tool} sur le port {port}',
  'stop.busy': 'Arrêt de {tool}…',
  'stop.all': 'Tout arrêter',
  'stop.allLabel': 'Arrêter les {count} serveurs de {group}',
  'stop.confirm': { one: 'Arrêter {count} serveur ?', other: 'Arrêter {count} serveurs ?' },
  'stop.yes': 'Oui, arrêter',
  'stop.no': 'Annuler',
  'stop.done': 'Arrêt effectué : {label}.',
  'stop.refused': { one: "{label} : {count} processus refuse de s'arrêter.", other: "{label} : {count} processus refusent de s'arrêter." },
  'stop.failed': '{label} : arrêt impossible, le service Ports ne répond pas.',
  'loading': 'Recherche des ports…',
  'error.title': 'Le service Ports ne répond pas',
  'error.retry': 'Réessayer',
  'empty.title': 'Aucun port ouvert',
  'empty.body': "Les serveurs qu'un agent lance (npm run dev, php artisan serve…) apparaissent ici.",
  'age.min': '{count} min',
  'age.h': '{count} h',
  'age.d': '{count} j',
  'mark.ports': { one: '{count} port ouvert : {list}', other: '{count} ports ouverts : {list}' },
};

export const DICTIONARIES = { en, fr } as const;
export type Locale = keyof typeof DICTIONARIES;
export type MessageKey = keyof typeof en;
export type MessageParams = Record<string, string | number>;

const isLocale = (tag: string): tag is Locale => Object.hasOwn(DICTIONARIES, tag);

/** Exact tag first, then its base language (`fr-CA` → `fr`), else English. */
export const resolveLocale = (tag: string | null | undefined): Locale => {
  const normalized = (tag ?? '').trim().toLowerCase();
  if (isLocale(normalized)) return normalized;
  const base = normalized.split('-')[0] ?? '';
  return isLocale(base) ? base : 'en';
};

let current: Locale = 'en';

export const setLocale = (tag: string | null | undefined): Locale => {
  current = resolveLocale(tag);
  return current;
};

export const t = (key: MessageKey, params: MessageParams = {}): string => {
  const entry: string | Plural = DICTIONARIES[current][key];
  const { count } = params;
  const template = typeof entry === 'string' ? entry
    : typeof count === 'number' && new Intl.PluralRules(current).select(count) === 'one' ? entry.one : entry.other;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params[name];
    return value === undefined ? placeholder : String(value);
  });
};
