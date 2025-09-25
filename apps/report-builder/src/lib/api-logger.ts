/**
 * Structured API Logger
 * Advanced logging system for Reporter Artsistem APIs
 */

import { NextRequest } from 'next/server';

export enum LogLevel {
  DEBUG = 'debug',
  INFO = 'info', 
  WARN = 'warn',
  ERROR = 'error',
  FATAL = 'fatal'
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context: LogContext;
  metadata?: Record<string, any>;
  performance?: PerformanceData;
  error?: ErrorData;
}

export interface LogContext {
  requestId: string;
  endpoint: string;
  method: string;
  clientId: string;
  userAgent?: string;
  apiKeyLevel?: string;
  sessionId?: string;
}

export interface PerformanceData {
  duration: number;
  memoryUsage?: number;
  queryCount?: number;
  queryTime?: number;
  cacheHit?: boolean;
}

export interface ErrorData {
  name: string;
  message: string;
  stack?: string;
  code?: string;
  statusCode?: number;
}

/**
 * Structured API Logger with performance tracking
 */
class APILogger {
  private logs: LogEntry[] = [];
  private maxLogs = 10000;
  private performanceThresholds = {
    slow: 1000,    // 1 second
    warning: 500,  // 500ms
    fast: 100      // 100ms
  };

  /**
   * Create log context from request
   */
  createContext(req: NextRequest): LogContext {
    const url = new URL(req.url);
    const requestId = req.headers.get('X-Request-ID') || this.generateRequestId();
    const clientId = this.getClientId(req);
    
    return {
      requestId,
      endpoint: url.pathname,
      method: req.method,
      clientId,
      userAgent: req.headers.get('user-agent') || undefined,
      apiKeyLevel: req.headers.get('X-API-Key-Level') || undefined,
      sessionId: req.headers.get('X-Session-ID') || undefined,
    };
  }

  /**
   * Log API request start
   */
  logRequestStart(context: LogContext, metadata?: Record<string, any>): void {
    this.addLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.INFO,
      message: `API Request Started: ${context.method} ${context.endpoint}`,
      context,
      metadata: {
        ...metadata,
        phase: 'request_start',
        clientInfo: {
          id: context.clientId,
          userAgent: context.userAgent?.substring(0, 100),
          authLevel: context.apiKeyLevel
        }
      }
    });
  }

  /**
   * Log API request completion
   */
  logRequestComplete(
    context: LogContext, 
    performance: PerformanceData,
    statusCode: number = 200,
    metadata?: Record<string, any>
  ): void {
    const level = this.getPerformanceLogLevel(performance.duration);
    
    this.addLog({
      timestamp: new Date().toISOString(),
      level,
      message: `API Request Complete: ${context.method} ${context.endpoint} - ${statusCode} (${performance.duration}ms)`,
      context,
      performance,
      metadata: {
        ...metadata,
        phase: 'request_complete',
        statusCode,
        performanceCategory: this.getPerformanceCategory(performance.duration)
      }
    });

    // Log performance warnings
    if (performance.duration > this.performanceThresholds.slow) {
      this.logWarning(
        context,
        `Slow API Response: ${context.endpoint} took ${performance.duration}ms`,
        { 
          threshold: 'slow',
          expectedMax: this.performanceThresholds.slow,
          actual: performance.duration,
          ...metadata
        }
      );
    }
  }

  /**
   * Log API errors
   */
  logError(
    context: LogContext,
    error: Error | string,
    statusCode?: number,
    metadata?: Record<string, any>
  ): void {
    const errorData: ErrorData = typeof error === 'string' 
      ? { name: 'APIError', message: error, statusCode }
      : {
          name: error.name,
          message: error.message,
          stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
          statusCode
        };

    this.addLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.ERROR,
      message: `API Error: ${context.endpoint} - ${errorData.message}`,
      context,
      error: errorData,
      metadata: {
        ...metadata,
        phase: 'error',
        errorType: errorData.name,
        statusCode
      }
    });
  }

  /**
   * Log warnings
   */
  logWarning(context: LogContext, message: string, metadata?: Record<string, any>): void {
    this.addLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.WARN,
      message: `API Warning: ${context.endpoint} - ${message}`,
      context,
      metadata: {
        ...metadata,
        phase: 'warning'
      }
    });
  }

  /**
   * Log info messages
   */
  logInfo(context: LogContext, message: string, metadata?: Record<string, any>): void {
    this.addLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.INFO,
      message: `API Info: ${context.endpoint} - ${message}`,
      context,
      metadata: {
        ...metadata,
        phase: 'info'
      }
    });
  }

  /**
   * Log debug messages (development only)
   */
  logDebug(context: LogContext, message: string, metadata?: Record<string, any>): void {
    if (process.env.NODE_ENV === 'development') {
      this.addLog({
        timestamp: new Date().toISOString(),
        level: LogLevel.DEBUG,
        message: `API Debug: ${context.endpoint} - ${message}`,
        context,
        metadata: {
          ...metadata,
          phase: 'debug'
        }
      });
    }
  }

  /**
   * Log sync operations
   */
  logSyncOperation(
    context: LogContext,
    operation: string,
    tableName?: string,
    recordsAffected?: number,
    metadata?: Record<string, any>
  ): void {
    this.addLog({
      timestamp: new Date().toISOString(),
      level: LogLevel.INFO,
      message: `Sync Operation: ${operation}${tableName ? ` - ${tableName}` : ''}${recordsAffected ? ` (${recordsAffected} records)` : ''}`,
      context,
      metadata: {
        ...metadata,
        phase: 'sync_operation',
        operation,
        tableName,
        recordsAffected,
        syncCategory: 'data_sync'
      }
    });
  }

  /**
   * Log database operations
   */
  logDatabaseOperation(
    context: LogContext,
    operation: string,
    duration: number,
    rowsAffected?: number,
    metadata?: Record<string, any>
  ): void {
    const level = duration > 500 ? LogLevel.WARN : LogLevel.INFO;
    
    this.addLog({
      timestamp: new Date().toISOString(),
      level,
      message: `Database Operation: ${operation} (${duration}ms${rowsAffected !== undefined ? `, ${rowsAffected} rows` : ''})`,
      context,
      performance: {
        duration,
        queryTime: duration,
        queryCount: 1
      },
      metadata: {
        ...metadata,
        phase: 'database_operation',
        operation,
        rowsAffected,
        dbCategory: 'query_execution'
      }
    });
  }

  /**
   * Get recent logs
   */
  getRecentLogs(
    minutes: number = 60,
    level?: LogLevel,
    endpoint?: string
  ): LogEntry[] {
    const cutoff = new Date(Date.now() - minutes * 60 * 1000);
    
    return this.logs.filter(log => {
      const logTime = new Date(log.timestamp);
      const matchesTime = logTime >= cutoff;
      const matchesLevel = !level || log.level === level;
      const matchesEndpoint = !endpoint || log.context.endpoint.includes(endpoint);
      
      return matchesTime && matchesLevel && matchesEndpoint;
    });
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(minutes: number = 60): {
    totalRequests: number;
    averageResponseTime: number;
    slowRequests: number;
    errorRate: number;
    endpointStats: Record<string, {
      count: number;
      avgDuration: number;
      errorCount: number;
    }>;
  } {
    const recentLogs = this.getRecentLogs(minutes);
    const requestLogs = recentLogs.filter(log => log.performance && log.metadata?.phase === 'request_complete');
    const errorLogs = recentLogs.filter(log => log.level === LogLevel.ERROR);
    
    const endpointStats: Record<string, { count: number; avgDuration: number; errorCount: number }> = {};
    
    requestLogs.forEach(log => {
      const endpoint = log.context.endpoint;
      if (!endpointStats[endpoint]) {
        endpointStats[endpoint] = { count: 0, avgDuration: 0, errorCount: 0 };
      }
      
      const stats = endpointStats[endpoint];
      stats.count++;
      stats.avgDuration = (stats.avgDuration * (stats.count - 1) + (log.performance?.duration || 0)) / stats.count;
    });

    errorLogs.forEach(log => {
      const endpoint = log.context.endpoint;
      if (endpointStats[endpoint]) {
        endpointStats[endpoint].errorCount++;
      }
    });

    return {
      totalRequests: requestLogs.length,
      averageResponseTime: requestLogs.length > 0 
        ? requestLogs.reduce((sum, log) => sum + (log.performance?.duration || 0), 0) / requestLogs.length
        : 0,
      slowRequests: requestLogs.filter(log => (log.performance?.duration || 0) > this.performanceThresholds.slow).length,
      errorRate: requestLogs.length > 0 ? (errorLogs.length / requestLogs.length) * 100 : 0,
      endpointStats
    };
  }

  /**
   * Export logs for external monitoring systems
   */
  exportLogs(format: 'json' | 'csv' = 'json', since?: Date): string {
    const logsToExport = since 
      ? this.logs.filter(log => new Date(log.timestamp) >= since)
      : this.logs;

    if (format === 'csv') {
      const headers = ['timestamp', 'level', 'endpoint', 'method', 'message', 'duration', 'statusCode', 'clientId'];
      const rows = logsToExport.map(log => [
        log.timestamp,
        log.level,
        log.context.endpoint,
        log.context.method,
        log.message.replace(/"/g, '""'),
        log.performance?.duration || '',
        log.metadata?.statusCode || '',
        log.context.clientId
      ]);
      
      return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    }

    return JSON.stringify(logsToExport, null, 2);
  }

  /**
   * Clean old logs to prevent memory leaks
   */
  cleanupOldLogs(maxAgeHours: number = 24): void {
    const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);
    const beforeCount = this.logs.length;
    
    this.logs = this.logs.filter(log => new Date(log.timestamp) >= cutoff);
    
    if (beforeCount !== this.logs.length) {
      console.log(`🧹 Cleaned up ${beforeCount - this.logs.length} old log entries`);
    }
  }

  private addLog(log: LogEntry): void {
    this.logs.push(log);
    
    // Maintain max log limit
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
    
    // Output to console with appropriate formatting
    this.outputToConsole(log);
    
    // Auto cleanup periodically
    if (this.logs.length % 1000 === 0) {
      this.cleanupOldLogs();
    }
  }

  private outputToConsole(log: LogEntry): void {
    const { timestamp, level, message, context, performance, error } = log;
    const prefix = `[${timestamp}] [${context.requestId}] [${level.toUpperCase()}]`;
    
    const perfInfo = performance ? ` (${performance.duration}ms)` : '';
    const output = `${prefix} ${message}${perfInfo}`;
    
    switch (level) {
      case LogLevel.ERROR:
      case LogLevel.FATAL:
        console.error(output);
        if (error?.stack && process.env.NODE_ENV === 'development') {
          console.error(error.stack);
        }
        break;
      case LogLevel.WARN:
        console.warn(output);
        break;
      case LogLevel.DEBUG:
        if (process.env.NODE_ENV === 'development') {
          console.debug(output);
        }
        break;
      default:
        console.log(output);
    }
  }

  private getPerformanceLogLevel(duration: number): LogLevel {
    if (duration > this.performanceThresholds.slow) return LogLevel.WARN;
    if (duration > this.performanceThresholds.warning) return LogLevel.INFO;
    return LogLevel.DEBUG;
  }

  private getPerformanceCategory(duration: number): string {
    if (duration <= this.performanceThresholds.fast) return 'fast';
    if (duration <= this.performanceThresholds.warning) return 'normal';
    if (duration <= this.performanceThresholds.slow) return 'slow';
    return 'very_slow';
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
  }

  private getClientId(req: NextRequest): string {
    const forwarded = req.headers.get('x-forwarded-for');
    const realIp = req.headers.get('x-real-ip');
    const ip = forwarded ? forwarded.split(',')[0].trim() : realIp || 'unknown';
    
    return `${ip}_${Buffer.from(req.headers.get('user-agent') || '').toString('base64').substring(0, 8)}`;
  }
}

// Global logger instance
export const apiLogger = new APILogger();

/**
 * Logging middleware wrapper
 */
export function withLogging<T extends any[]>(
  handler: (...args: T) => Promise<any>,
  operationName?: string
) {
  return async (...args: T): Promise<any> => {
    const startTime = performance.now();
    let context: LogContext | undefined;
    
    try {
      // Try to extract request from first argument if it's a NextRequest
      if (args[0] && typeof args[0] === 'object' && 'headers' in args[0]) {
        context = apiLogger.createContext(args[0] as NextRequest);
        apiLogger.logRequestStart(context, { operationName });
      }
      
      const result = await handler(...args);
      
      if (context) {
        const duration = Math.round(performance.now() - startTime);
        apiLogger.logRequestComplete(context, { duration }, 200, { operationName });
      }
      
      return result;
      
    } catch (error) {
      if (context) {
        apiLogger.logError(context, error as Error, 500, { operationName });
      }
      throw error;
    }
  };
}

export default apiLogger;