// Minimal structured logger. Never pass message contents or raw IPs to it.
const levels = { debug: 10, info: 20, warn: 30, error: 40 };
type LogLevel = keyof typeof levels;
type LogMeta = Record<string, unknown>;
const threshold = levels[process.env.LOG_LEVEL as LogLevel] ?? 20;

function write(level: LogLevel, event: string, meta?: LogMeta): void {
  if (levels[level] < threshold) return;
  const line = { t: new Date().toISOString(), level, event, ...(meta || {}) };
  const out = level === 'error' || level === 'warn' ? console.error : console.log;
  out(JSON.stringify(line));
}

export const log = {
  debug: (event: string, meta?: LogMeta) => write('debug', event, meta),
  info: (event: string, meta?: LogMeta) => write('info', event, meta),
  warn: (event: string, meta?: LogMeta) => write('warn', event, meta),
  error: (event: string, meta?: LogMeta) => write('error', event, meta),
};
