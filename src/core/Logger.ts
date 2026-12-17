export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  scope: string;
  message: string;
  data?: unknown;
}

/**
 * Structured ring-buffered application logger.
 */
export class Logger {
  private static entries: LogEntry[] = [];
  private static readonly maxEntries = 300;
  private readonly scope: string;

  constructor(scope: string) {
    this.scope = scope;
  }

  static getHistory(): readonly LogEntry[] {
    return Logger.entries;
  }

  static clearHistory(): void {
    Logger.entries = [];
  }

  debug(message: string, data?: unknown): void {
    this.record('debug', message, data);
  }

  info(message: string, data?: unknown): void {
    this.record('info', message, data);
  }

  warn(message: string, data?: unknown): void {
    this.record('warn', message, data);
  }

  error(message: string, data?: unknown): void {
    this.record('error', message, data);
  }

  private record(level: LogLevel, message: string, data?: unknown): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      scope: this.scope,
      message,
      data
    };
    Logger.entries.push(entry);
    if (Logger.entries.length > Logger.maxEntries) {
      Logger.entries.shift();
    }
    if (level === 'error') {
      console.error(`[${this.scope}] ${message}`, data ?? '');
    } else if (level === 'warn') {
      console.warn(`[${this.scope}] ${message}`, data ?? '');
    }
  }
}
