/**
 * API Logger Utilities
 * Turkish Business Reporter - Request/Response logging for monitoring
 */

import { NextRequest } from 'next/server';

// Log levels
type LogLevel = 'info' | 'warn' | 'error' | 'debug';

// Logger interface
interface LogEntry {
  timestamp: string;
  level: LogLevel;
  requestId: string;
  endpoint?: string;
  message: string;
  data?: any;
  duration?: number;
}

/**
 * Generic logger function
 */
function log(level: LogLevel, message: string, data?: any) {
  const timestamp = new Date().toISOString();
  const logEntry: LogEntry = {
    timestamp,
    level,
    requestId: data?.requestId || 'unknown',
    endpoint: data?.endpoint,
    message,
    data,
  };
  
  // In production, you might want to send logs to a service like CloudWatch, Datadog, etc.
  if (process.env.NODE_ENV === 'development') {
    console.log(`[${level.toUpperCase()}] ${timestamp} - ${message}`, data ? data : '');
  }
  
  // You can also write to files or external logging services here
  // writeToLogFile(logEntry);
  // sendToLoggingService(logEntry);
}

/**
 * Log incoming API requests
 */
export function logApiRequest(request: NextRequest, requestId: string) {
  const { method, url } = request;
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const ip = request.headers.get('x-forwarded-for') || 
             request.headers.get('x-real-ip') || 
             'unknown';
  
  log('info', 'API Request', {
    requestId,
    method,
    url,
    userAgent,
    ip,
    endpoint: new URL(url).pathname
  });
}

/**
 * Log successful API responses
 */
export function logApiSuccess(
  requestId: string, 
  endpoint: string, 
  duration: number, 
  recordCount?: number, 
  totalRecords?: number
) {
  log('info', 'API Success', {
    requestId,
    endpoint,
    duration,
    recordCount,
    totalRecords,
    message: `Request completed successfully in ${duration}ms`
  });
}

/**
 * Log API errors
 */
export function logApiError(
  requestId: string, 
  endpoint: string, 
  error: Error | any, 
  context?: any, 
  duration?: number
) {
  log('error', 'API Error', {
    requestId,
    endpoint,
    error: {
      message: error.message || String(error),
      stack: error.stack,
      name: error.name
    },
    context,
    duration,
    message: `Request failed: ${error.message || String(error)}`
  });
}

/**
 * Log slow queries for performance monitoring
 */
export function logSlowQuery(
  requestId: string, 
  endpoint: string, 
  queryTime: number, 
  totalTime: number, 
  recordCount?: number, 
  totalRecords?: number
) {
  // Consider queries slow if they take more than 2 seconds
  const SLOW_QUERY_THRESHOLD = 2000;
  
  if (queryTime > SLOW_QUERY_THRESHOLD) {
    log('warn', 'Slow Query Detected', {
      requestId,
      endpoint,
      queryTime,
      totalTime,
      recordCount,
      totalRecords,
      threshold: SLOW_QUERY_THRESHOLD,
      message: `Query took ${queryTime}ms (threshold: ${SLOW_QUERY_THRESHOLD}ms)`
    });
  }
  
  // Also log very large datasets
  if (totalRecords && totalRecords > 1000000) {
    log('info', 'Large Dataset Query', {
      requestId,
      endpoint,
      queryTime,
      totalTime,
      recordCount,
      totalRecords,
      message: `Large dataset query: ${totalRecords} total records`
    });
  }
}

/**
 * Log pagination-specific metrics
 */
export function logPaginationMetrics(
  requestId: string,
  endpoint: string,
  page: number,
  limit: number,
  totalPages: number,
  totalRecords: number,
  queryTime: number
) {
  // Log if someone is requesting very high page numbers
  if (page > 1000) {
    log('warn', 'High Page Number Request', {
      requestId,
      endpoint,
      page,
      limit,
      totalPages,
      totalRecords,
      queryTime,
      message: `High page number requested: ${page}`
    });
  }
  
  // Log if someone is requesting very large page sizes
  if (limit > 500) {
    log('warn', 'Large Page Size Request', {
      requestId,
      endpoint,
      page,
      limit,
      totalPages,
      totalRecords,
      queryTime,
      message: `Large page size requested: ${limit}`
    });
  }
}

/**
 * Log sync operations
 */
export function logSyncOperation(
  requestId: string,
  endpoint: string,
  operation: 'start' | 'success' | 'error',
  recordsProcessed?: number,
  duration?: number,
  error?: any
) {
  const level: LogLevel = operation === 'error' ? 'error' : 'info';
  
  log(level, `Sync ${operation}`, {
    requestId,
    endpoint,
    operation,
    recordsProcessed,
    duration,
    error: error ? {
      message: error.message || String(error),
      stack: error.stack
    } : undefined,
    message: `Sync operation ${operation} for ${endpoint}`
  });
}