export type LogLevel = 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  scope: string;
  message: string;
  timestamp: string;
  details?: unknown;
}

function emitLog(level: LogLevel, scope: string, message: string, details?: unknown): LogEntry {
  const entry: LogEntry = {
    level,
    scope,
    message,
    timestamp: new Date().toISOString(),
    ...(details !== undefined ? { details } : {}),
  };

  const prefix = `[SYNTX:${scope}] ${message}`;
  if (level === 'error') {
    if (details !== undefined) console.error(prefix, details);
    else console.error(prefix);
  } else if (level === 'warn') {
    if (details !== undefined) console.warn(prefix, details);
    else console.warn(prefix);
  } else {
    if (details !== undefined) console.info(prefix, details);
    else console.info(prefix);
  }

  return entry;
}

export const logger = {
  info: (scope: string, message: string, details?: unknown) => emitLog('info', scope, message, details),
  warn: (scope: string, message: string, details?: unknown) => emitLog('warn', scope, message, details),
  error: (scope: string, message: string, details?: unknown) => emitLog('error', scope, message, details),
};
