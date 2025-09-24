import { AsyncLocalStorage } from 'async_hooks';
import { randomUUID } from 'crypto';

interface LogLevel {
  ERROR: number;
  WARN: number;
  INFO: number;
  DEBUG: number;
}

interface LogContext {
  correlationId?: string;
  sessionId?: string;
  syncJobId?: string;
  dataType?: string;
  chunkIndex?: number;
  requestId?: string;
  userId?: string;
}

interface LogEntry {
  timestamp: string;
  level: string;
  message: string;
  correlationId?: string;
  sessionId?: string;
  syncJobId?: string;
  dataType?: string;
  chunkIndex?: number;
  requestId?: string;
  userId?: string;
  meta?: any;
  hostname: string;
  pid: number;
  service: string;
  version: string;
}

const LOG_LEVELS: LogLevel = {
  ERROR: 0,
  WARN: 1,
  INFO: 2,
  DEBUG: 3,
};

// AsyncLocalStorage for maintaining correlation context across async calls
const asyncLocalStorage = new AsyncLocalStorage<LogContext>();

class StructuredLogger {
  private currentLevel: number;
  private service: string;
  private version: string;
  private hostname: string;
  private pid: number;

  constructor() {
    const level = process.env.LOG_LEVEL || 'INFO';
    this.currentLevel = LOG_LEVELS[level.toUpperCase() as keyof LogLevel] ?? LOG_LEVELS.INFO;
    this.service = 'reporter-sync-service';
    this.version = process.env.SERVICE_VERSION || '1.0.0';
    this.hostname = require('os').hostname();
    this.pid = process.pid;
  }

  /**
   * Set correlation context for the current async execution
   */
  setContext(context: LogContext): void {
    const currentContext = asyncLocalStorage.getStore() || {};
    asyncLocalStorage.enterWith({ ...currentContext, ...context });
  }

  /**
   * Get current correlation context
   */
  getContext(): LogContext {
    return asyncLocalStorage.getStore() || {};
  }

  /**
   * Generate and set a new correlation ID
   */
  generateCorrelationId(): string {
    const correlationId = randomUUID();
    this.setContext({ correlationId });
    return correlationId;
  }

  /**
   * Run function with specific correlation context
   */
  withContext<T>(context: LogContext, fn: () => T): T {
    const currentContext = this.getContext();
    const mergedContext = { ...currentContext, ...context };
    return asyncLocalStorage.run(mergedContext, fn);
  }

  /**
   * Run async function with specific correlation context
   */
  async withContextAsync<T>(context: LogContext, fn: () => Promise<T>): Promise<T> {
    const currentContext = this.getContext();
    const mergedContext = { ...currentContext, ...context };
    return asyncLocalStorage.run(mergedContext, fn);
  }

  private shouldLog(level: number): boolean {
    return level <= this.currentLevel;
  }

  private createLogEntry(level: string, message: string, meta?: any): LogEntry {
    const context = this.getContext();
    
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      correlationId: context.correlationId,
      sessionId: context.sessionId,
      syncJobId: context.syncJobId,
      dataType: context.dataType,
      chunkIndex: context.chunkIndex,
      requestId: context.requestId,
      userId: context.userId,
      meta: meta || undefined,
      hostname: this.hostname,
      pid: this.pid,
      service: this.service,
      version: this.version,
    };
  }

  private formatForConsole(entry: LogEntry): string {
    const correlationInfo = entry.correlationId ? ` [${entry.correlationId}]` : '';
    const jobInfo = entry.syncJobId ? ` [job:${entry.syncJobId}]` : '';
    const dataTypeInfo = entry.dataType ? ` [${entry.dataType}]` : '';
    const chunkInfo = entry.chunkIndex !== undefined ? ` [chunk:${entry.chunkIndex}]` : '';
    
    const contextInfo = `${correlationInfo}${jobInfo}${dataTypeInfo}${chunkInfo}`;
    const metaStr = entry.meta ? ` ${JSON.stringify(entry.meta)}` : '';
    
    return `[${entry.timestamp}] ${entry.level}:${contextInfo} ${entry.message}${metaStr}`;
  }

  private outputLog(entry: LogEntry): void {
    // In production, this could be sent to a logging service like ELK, Datadog, etc.
    // For now, we'll output structured JSON in production and formatted text in development
    const isProduction = process.env.NODE_ENV === 'production';
    
    if (isProduction) {
      // Output structured JSON for log aggregation systems
      console.log(JSON.stringify(entry));
    } else {
      // Output formatted text for development readability
      const output = this.formatForConsole(entry);
      
      switch (entry.level) {
        case 'ERROR':
          console.error(output);
          break;
        case 'WARN':
          console.warn(output);
          break;
        case 'DEBUG':
          console.debug(output);
          break;
        default:
          console.log(output);
      }
    }
  }

  error(message: string, meta?: any): void {
    if (this.shouldLog(LOG_LEVELS.ERROR)) {
      const entry = this.createLogEntry('ERROR', message, {
        ...meta,
        stack: meta?.error?.stack || new Error().stack,
      });
      this.outputLog(entry);
    }
  }

  warn(message: string, meta?: any): void {
    if (this.shouldLog(LOG_LEVELS.WARN)) {
      const entry = this.createLogEntry('WARN', message, meta);
      this.outputLog(entry);
    }
  }

  info(message: string, meta?: any): void {
    if (this.shouldLog(LOG_LEVELS.INFO)) {
      const entry = this.createLogEntry('INFO', message, meta);
      this.outputLog(entry);
    }
  }

  debug(message: string, meta?: any): void {
    if (this.shouldLog(LOG_LEVELS.DEBUG)) {
      const entry = this.createLogEntry('DEBUG', message, meta);
      this.outputLog(entry);
    }
  }

  /**
   * Log with custom level and additional context
   */
  log(level: keyof LogLevel, message: string, meta?: any, context?: LogContext): void {
    if (context) {
      this.withContext(context, () => {
        this[level.toLowerCase() as 'error' | 'warn' | 'info' | 'debug'](message, meta);
      });
    } else {
      this[level.toLowerCase() as 'error' | 'warn' | 'info' | 'debug'](message, meta);
    }
  }

  /**
   * Create a child logger with additional persistent context
   */
  child(context: LogContext): StructuredLogger {
    const childLogger = new StructuredLogger();
    const currentContext = this.getContext();
    childLogger.setContext({ ...currentContext, ...context });
    return childLogger;
  }

  /**
   * Log performance metrics
   */
  performance(operation: string, duration: number, meta?: any): void {
    this.info(`Performance: ${operation}`, {
      ...meta,
      operation,
      duration,
      durationMs: `${duration}ms`,
    });
  }

  /**
   * Log business events
   */
  business(event: string, data?: any): void {
    this.info(`Business Event: ${event}`, {
      event,
      eventType: 'business',
      data,
    });
  }

  /**
   * Log security events
   */
  security(event: string, data?: any): void {
    this.warn(`Security Event: ${event}`, {
      event,
      eventType: 'security',
      data,
    });
  }

  /**
   * Log audit events
   */
  audit(event: string, data?: any): void {
    this.info(`Audit Event: ${event}`, {
      event,
      eventType: 'audit',
      data,
    });
  }
}

// Export singleton instance
export const logger = new StructuredLogger();

// Export types for use in other modules
export { LogContext, LogEntry };