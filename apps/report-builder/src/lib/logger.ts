/**
 * Production-safe logging utility
 * Replaces console.log statements with environment-controlled logging
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class Logger {
  private isEnabled: boolean;
  private logLevel: LogLevel;

  constructor() {
    this.isEnabled = process.env.ENABLE_CONSOLE_LOGS === 'true';
    this.logLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';
  }

  private shouldLog(level: LogLevel): boolean {
    if (!this.isEnabled) return false;
    
    const levels: Record<LogLevel, number> = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3
    };

    return levels[level] >= levels[this.logLevel];
  }

  debug(...args: any[]) {
    if (this.shouldLog('debug')) {
      console.log('[DEBUG]', ...args);
    }
  }

  info(...args: any[]) {
    if (this.shouldLog('info')) {
      console.log('[INFO]', ...args);
    }
  }

  warn(...args: any[]) {
    if (this.shouldLog('warn')) {
      console.warn('[WARN]', ...args);
    }
  }

  error(...args: any[]) {
    if (this.shouldLog('error')) {
      console.error('[ERROR]', ...args);
    }
  }

  // For production: silent fallback
  log(...args: any[]) {
    this.info(...args);
  }
}

export const logger = new Logger();
export default logger;