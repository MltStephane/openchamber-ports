import { t } from './i18n.ts';

const RUNTIMES = /^(node|nodejs|bun|deno|tsx|ts-node|python[\d.]*|php[\d.]*|ruby)$/;
const SUBCOMMANDS = new Set(['dev', 'serve', 'start', 'preview', 'watch', 'server', 'runserver', 'run']);
const base = (part: string) => part.split('/').pop() ?? part;
const isFlag = (part: string) => part.startsWith('-');

/** Short name of the tool behind a command line: `vite`, `artisan serve`, `php -S`, `http.server`. */
export const toolName = (command: string): string => {
  const parts = command.trim().split(/\s+/).filter(Boolean);
  let index = 0;
  let exe = base(parts[index] ?? '');
  if (RUNTIMES.test(exe)) {
    const runtime = exe.replace(/[\d.]+$/, '');
    const moduleFlag = parts.indexOf('-m');
    if (runtime === 'python' && moduleFlag > 0 && parts[moduleFlag + 1]) return parts[moduleFlag + 1]!;
    if (runtime === 'php' && parts.includes('-S')) return 'php -S';
    const script = parts.findIndex((part, i) => i > 0 && !isFlag(part));
    if (script < 0) return runtime;
    index = script;
    exe = base(parts[index]!).replace(/\.(m?[jt]s|py|php)$/, '');
  }
  const next = parts[index + 1];
  if (exe === 'run' || exe === 'artisan' || /^(npm|pnpm|yarn)$/.test(exe)) {
    const words = parts.slice(index + 1).filter((p) => !isFlag(p)).slice(0, exe === 'artisan' ? 1 : 2);
    return [exe, ...words].join(' ');
  }
  return next && SUBCOMMANDS.has(next) ? `${exe} ${next}` : exe;
};

/** Running time, rounded: `12 min`, `3 h`, `2 j`. Empty when the start time is unknown. */
export const age = (startedAt: number | null, now = Date.now()): string => {
  if (!startedAt) return '';
  const minutes = Math.max(0, Math.round((now - startedAt) / 60000));
  if (minutes < 60) return t('age.min', { count: minutes });
  const hours = Math.round(minutes / 60);
  return hours < 48 ? t('age.h', { count: hours }) : t('age.d', { count: Math.round(hours / 24) });
};

/** Home folder shown as `~`. */
export const shortPath = (path: string) => path.replace(/^\/home\/[^/]+/, '~').replace(/^\/Users\/[^/]+/, '~');
