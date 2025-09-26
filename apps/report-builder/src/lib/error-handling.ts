/**
 * Enhanced Error Handling System
 * Comprehensive error tracking, categorization, and recovery mechanisms
 */

import { NextRequest } from 'next/server';

// Error Categories for comprehensive tracking
export enum ErrorCategory {
  API_TIMEOUT = 'API_TIMEOUT',
  DATABASE_CONNECTION = 'DATABASE_CONNECTION', 
  DATA_VALIDATION = 'DATA_VALIDATION',
  LOCK_CONFLICT = 'LOCK_CONFLICT',
  MEMORY_ISSUE = 'MEMORY_ISSUE',
  NETWORK_ERROR = 'NETWORK_ERROR',
  AUTHENTICATION = 'AUTHENTICATION',
  AUTHORIZATION = 'AUTHORIZATION',
  SYNC_ERROR = 'SYNC_ERROR',
  EXTERNAL_API = 'EXTERNAL_API',
  QUARTERLY_ERROR = 'QUARTERLY_ERROR',
  SESSION_ERROR = 'SESSION_ERROR',
  ROLLBACK_ERROR = 'ROLLBACK_ERROR',
  UNKNOWN = 'UNKNOWN'
}

export enum ErrorSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM', 
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL'
}

export enum ErrorRecoveryAction {
  RETRY = 'RETRY',
  ROLLBACK = 'ROLLBACK',
  SKIP = 'SKIP',
  MANUAL_INTERVENTION = 'MANUAL_INTERVENTION',
  NONE = 'NONE'
}

export interface EnhancedError extends Error {
  category: ErrorCategory;
  severity: ErrorSeverity;
  recoveryAction: ErrorRecoveryAction;
  metadata: Record<string, any>;
  timestamp: Date;
  requestId?: string;
  retryable: boolean;
  maxRetries?: number;
  retryDelay?: number;
}

export interface ErrorContext {
  operation: string;
  component: string;
  requestId?: string;
  userId?: string;
  sessionId?: string;
  apiEndpoint?: string;
  tableName?: string;
  recordCount?: number;
  memoryUsage?: number;
  environment: string;
}

export interface RecoveryResult {
  success: boolean;
  action: ErrorRecoveryAction;
  message: string;
  metadata?: Record<string, any>;
}

/**
 * Enhanced Error Handler with intelligent categorization and recovery
 */
export class ErrorHandler {
  private errorHistory: EnhancedError[] = [];
  private maxHistorySize = 1000;
  private recoveryStrategies = new Map<ErrorCategory, (error: EnhancedError, context: ErrorContext) => Promise<RecoveryResult>>();

  constructor() {
    this.initializeRecoveryStrategies();
  }

  /**
   * Create enhanced error from standard error
   */
  createEnhancedError(
    error: Error | string,
    context: ErrorContext,
    category?: ErrorCategory,
    severity?: ErrorSeverity
  ): EnhancedError {
    const baseError = typeof error === 'string' ? new Error(error) : error;
    const categorized = category || this.categorizeError(baseError, context);
    const severityLevel = severity || this.determineSeverity(categorized, context);
    const recoveryAction = this.determineRecoveryAction(categorized, context);
    
    const enhancedError: EnhancedError = {
      ...baseError,
      name: baseError.name,
      message: baseError.message,
      stack: baseError.stack,
      category: categorized,
      severity: severityLevel,
      recoveryAction,
      metadata: {
        context,
        originalError: {
          name: baseError.name,
          message: baseError.message,
          stack: process.env.NODE_ENV === 'development' ? baseError.stack : undefined
        }
      },
      timestamp: new Date(),
      requestId: context.requestId,
      retryable: this.isRetryable(categorized),
      maxRetries: this.getMaxRetries(categorized),
      retryDelay: this.getRetryDelay(categorized)
    };

    // Store in history
    this.addToHistory(enhancedError);

    return enhancedError;
  }

  /**
   * Handle error with automatic recovery attempt
   */
  async handleError(
    error: Error | string,
    context: ErrorContext,
    category?: ErrorCategory,
    severity?: ErrorSeverity
  ): Promise<RecoveryResult> {
    const enhancedError = this.createEnhancedError(error, context, category, severity);
    
    // Log the error
    this.logError(enhancedError, context);

    // Attempt automatic recovery if possible
    if (enhancedError.recoveryAction !== ErrorRecoveryAction.NONE) {
      const strategy = this.recoveryStrategies.get(enhancedError.category);
      if (strategy) {
        try {
          const result = await strategy(enhancedError, context);
          this.logRecoveryAttempt(enhancedError, result);
          return result;
        } catch (recoveryError) {
          const recoveryFailure: RecoveryResult = {
            success: false,
            action: ErrorRecoveryAction.MANUAL_INTERVENTION,
            message: `Recovery failed: ${recoveryError instanceof Error ? recoveryError.message : String(recoveryError)}`
          };
          this.logRecoveryAttempt(enhancedError, recoveryFailure);
          return recoveryFailure;
        }
      }
    }

    return {
      success: false,
      action: enhancedError.recoveryAction,
      message: enhancedError.message
    };
  }

  /**
   * Check if error pattern indicates a larger system issue
   */
  detectSystemIssues(timeWindowMinutes: number = 15): {
    isSystemIssue: boolean;
    issueType?: string;
    affectedOperations: string[];
    errorCount: number;
    recommendation: string;
  } {
    const cutoff = new Date(Date.now() - timeWindowMinutes * 60 * 1000);
    const recentErrors = this.errorHistory.filter(e => e.timestamp >= cutoff);

    // Database connection issues
    const dbErrors = recentErrors.filter(e => e.category === ErrorCategory.DATABASE_CONNECTION);
    if (dbErrors.length >= 5) {
      return {
        isSystemIssue: true,
        issueType: 'DATABASE_CONNECTIVITY',
        affectedOperations: Array.from(new Set(dbErrors.map(e => e.metadata.context.operation))),
        errorCount: dbErrors.length,
        recommendation: 'Check database connection pool, restart database service if needed'
      };
    }

    // Memory issues
    const memoryErrors = recentErrors.filter(e => e.category === ErrorCategory.MEMORY_ISSUE);
    if (memoryErrors.length >= 3) {
      return {
        isSystemIssue: true,
        issueType: 'MEMORY_PRESSURE',
        affectedOperations: Array.from(new Set(memoryErrors.map(e => e.metadata.context.operation))),
        errorCount: memoryErrors.length,
        recommendation: 'Scale up memory resources, optimize queries, restart application'
      };
    }

    // API timeouts
    const timeoutErrors = recentErrors.filter(e => e.category === ErrorCategory.API_TIMEOUT);
    if (timeoutErrors.length >= 10) {
      return {
        isSystemIssue: true,
        issueType: 'API_PERFORMANCE',
        affectedOperations: Array.from(new Set(timeoutErrors.map(e => e.metadata.context.operation))),
        errorCount: timeoutErrors.length,
        recommendation: 'Check external API status, increase timeout values, implement circuit breaker'
      };
    }

    return {
      isSystemIssue: false,
      affectedOperations: [],
      errorCount: recentErrors.length,
      recommendation: 'No system-wide issues detected'
    };
  }

  /**
   * Get error statistics for monitoring
   */
  getErrorStatistics(timeWindowMinutes: number = 60): {
    totalErrors: number;
    errorsByCategory: Record<ErrorCategory, number>;
    errorsBySeverity: Record<ErrorSeverity, number>;
    recoverySuccessRate: number;
    mostCommonErrors: Array<{ message: string; count: number; category: ErrorCategory }>;
    trendAnalysis: {
      increasing: boolean;
      changePercent: number;
    };
  } {
    const cutoff = new Date(Date.now() - timeWindowMinutes * 60 * 1000);
    const recentErrors = this.errorHistory.filter(e => e.timestamp >= cutoff);

    // Previous period for trend analysis
    const previousCutoff = new Date(Date.now() - (timeWindowMinutes * 2) * 60 * 1000);
    const previousErrors = this.errorHistory.filter(e => 
      e.timestamp >= previousCutoff && e.timestamp < cutoff
    );

    // Group by category
    const errorsByCategory = Object.values(ErrorCategory).reduce((acc, category) => {
      acc[category] = recentErrors.filter(e => e.category === category).length;
      return acc;
    }, {} as Record<ErrorCategory, number>);

    // Group by severity
    const errorsBySeverity = Object.values(ErrorSeverity).reduce((acc, severity) => {
      acc[severity] = recentErrors.filter(e => e.severity === severity).length;
      return acc;
    }, {} as Record<ErrorSeverity, number>);

    // Most common errors
    const errorCounts = new Map<string, { count: number; category: ErrorCategory }>();
    recentErrors.forEach(error => {
      const key = error.message.substring(0, 100); // Limit key length
      const existing = errorCounts.get(key) || { count: 0, category: error.category };
      errorCounts.set(key, { count: existing.count + 1, category: error.category });
    });

    const mostCommonErrors = Array.from(errorCounts.entries())
      .map(([message, data]) => ({ message, count: data.count, category: data.category }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // Calculate recovery success rate
    const errorsWithRecovery = recentErrors.filter(e => e.recoveryAction !== ErrorRecoveryAction.NONE);
    const recoverySuccessRate = errorsWithRecovery.length > 0 
      ? (errorsWithRecovery.filter(e => e.metadata.recoverySuccess).length / errorsWithRecovery.length) * 100
      : 0;

    // Trend analysis
    const changePercent = previousErrors.length > 0 
      ? ((recentErrors.length - previousErrors.length) / previousErrors.length) * 100
      : 0;

    return {
      totalErrors: recentErrors.length,
      errorsByCategory,
      errorsBySeverity,
      recoverySuccessRate,
      mostCommonErrors,
      trendAnalysis: {
        increasing: changePercent > 10, // 10% increase threshold
        changePercent
      }
    };
  }

  /**
   * Clear old errors to prevent memory leaks
   */
  cleanupOldErrors(maxAgeHours: number = 24): void {
    const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);
    const beforeCount = this.errorHistory.length;
    
    this.errorHistory = this.errorHistory.filter(error => error.timestamp >= cutoff);
    
    if (beforeCount !== this.errorHistory.length) {
      console.log(`🧹 Cleaned up ${beforeCount - this.errorHistory.length} old error entries`);
    }
  }

  private categorizeError(error: Error, context: ErrorContext): ErrorCategory {
    const message = error.message.toLowerCase();
    const name = error.name.toLowerCase();

    // Quarterly specific errors (highest priority)
    if (name === 'quarterlyerror' || message.includes('quarterly') || context.operation?.includes('quarterly')) {
      return ErrorCategory.QUARTERLY_ERROR;
    }

    // Session management errors
    if (message.includes('session') || context.sessionId || context.operation?.includes('session')) {
      return ErrorCategory.SESSION_ERROR;
    }

    // Rollback errors
    if (message.includes('rollback') || context.operation?.includes('rollback')) {
      return ErrorCategory.ROLLBACK_ERROR;
    }

    // Database connection errors
    if (message.includes('connection') && (message.includes('database') || message.includes('postgres'))) {
      return ErrorCategory.DATABASE_CONNECTION;
    }

    // API timeout errors
    if (message.includes('timeout') || message.includes('aborted') || name.includes('timeout')) {
      return ErrorCategory.API_TIMEOUT;
    }

    // Memory issues
    if (message.includes('memory') || message.includes('heap') || name.includes('memory')) {
      return ErrorCategory.MEMORY_ISSUE;
    }

    // Lock conflicts
    if (message.includes('deadlock') || message.includes('lock') || message.includes('conflict')) {
      return ErrorCategory.LOCK_CONFLICT;
    }

    // Data validation
    if (message.includes('validation') || message.includes('invalid') || message.includes('required')) {
      return ErrorCategory.DATA_VALIDATION;
    }

    // Network errors
    if (message.includes('network') || message.includes('fetch') || message.includes('socket')) {
      return ErrorCategory.NETWORK_ERROR;
    }

    // Authentication
    if (message.includes('authentication') || message.includes('unauthorized') || error.name === 'UnauthorizedError') {
      return ErrorCategory.AUTHENTICATION;
    }

    // Authorization
    if (message.includes('permission') || message.includes('forbidden') || message.includes('access')) {
      return ErrorCategory.AUTHORIZATION;
    }

    // Sync specific errors
    if (context.operation?.includes('sync') || context.tableName) {
      return ErrorCategory.SYNC_ERROR;
    }

    // External API errors
    if (context.apiEndpoint || message.includes('api')) {
      return ErrorCategory.EXTERNAL_API;
    }

    return ErrorCategory.UNKNOWN;
  }

  private determineSeverity(category: ErrorCategory, context: ErrorContext): ErrorSeverity {
    // Critical severity - data loss or system failure risks
    if (category === ErrorCategory.DATABASE_CONNECTION || 
        category === ErrorCategory.MEMORY_ISSUE ||
        category === ErrorCategory.ROLLBACK_ERROR ||
        (category === ErrorCategory.SYNC_ERROR && context.operation === 'manual_sync') ||
        (category === ErrorCategory.QUARTERLY_ERROR && context.operation?.includes('migration'))) {
      return ErrorSeverity.CRITICAL;
    }

    // High severity - significant impact on quarterly processing
    if (category === ErrorCategory.LOCK_CONFLICT ||
        category === ErrorCategory.AUTHENTICATION ||
        category === ErrorCategory.API_TIMEOUT ||
        category === ErrorCategory.SESSION_ERROR ||
        (category === ErrorCategory.QUARTERLY_ERROR && context.sessionId)) {
      return ErrorSeverity.HIGH;
    }

    // Medium severity - recoverable issues
    if (category === ErrorCategory.DATA_VALIDATION ||
        category === ErrorCategory.NETWORK_ERROR ||
        category === ErrorCategory.EXTERNAL_API ||
        (category === ErrorCategory.QUARTERLY_ERROR && !context.sessionId)) {
      return ErrorSeverity.MEDIUM;
    }

    // Default to low
    return ErrorSeverity.LOW;
  }

  private determineRecoveryAction(category: ErrorCategory, context: ErrorContext): ErrorRecoveryAction {
    switch (category) {
      case ErrorCategory.API_TIMEOUT:
      case ErrorCategory.NETWORK_ERROR:
      case ErrorCategory.EXTERNAL_API:
        return ErrorRecoveryAction.RETRY;

      case ErrorCategory.LOCK_CONFLICT:
        return ErrorRecoveryAction.RETRY;

      case ErrorCategory.SYNC_ERROR:
      case ErrorCategory.ROLLBACK_ERROR:
        return ErrorRecoveryAction.ROLLBACK;

      case ErrorCategory.QUARTERLY_ERROR:
        // Quarterly errors have their own sophisticated recovery logic
        return ErrorRecoveryAction.RETRY;

      case ErrorCategory.SESSION_ERROR:
        // Session errors may require manual intervention or automatic recovery
        return context.sessionId ? ErrorRecoveryAction.RETRY : ErrorRecoveryAction.MANUAL_INTERVENTION;

      case ErrorCategory.DATABASE_CONNECTION:
      case ErrorCategory.MEMORY_ISSUE:
        return ErrorRecoveryAction.MANUAL_INTERVENTION;

      case ErrorCategory.DATA_VALIDATION:
        return ErrorRecoveryAction.SKIP;

      default:
        return ErrorRecoveryAction.NONE;
    }
  }

  private isRetryable(category: ErrorCategory): boolean {
    return [
      ErrorCategory.API_TIMEOUT,
      ErrorCategory.NETWORK_ERROR, 
      ErrorCategory.EXTERNAL_API,
      ErrorCategory.LOCK_CONFLICT,
      ErrorCategory.QUARTERLY_ERROR,
      ErrorCategory.SESSION_ERROR
    ].includes(category);
  }

  private getMaxRetries(category: ErrorCategory): number {
    switch (category) {
      case ErrorCategory.API_TIMEOUT:
      case ErrorCategory.NETWORK_ERROR:
        return 3;
      case ErrorCategory.EXTERNAL_API:
        return 5;
      case ErrorCategory.LOCK_CONFLICT:
        return 10;
      case ErrorCategory.QUARTERLY_ERROR:
        return 3; // Quarterly errors have sophisticated retry logic
      case ErrorCategory.SESSION_ERROR:
        return 2; // Limited retries for session errors
      default:
        return 0;
    }
  }

  private getRetryDelay(category: ErrorCategory): number {
    switch (category) {
      case ErrorCategory.API_TIMEOUT:
        return 5000; // 5 seconds
      case ErrorCategory.NETWORK_ERROR:
        return 2000; // 2 seconds
      case ErrorCategory.EXTERNAL_API:
        return 1000; // 1 second
      case ErrorCategory.LOCK_CONFLICT:
        return 500; // 500ms
      case ErrorCategory.QUARTERLY_ERROR:
        return 3000; // 3 seconds for quarterly errors
      case ErrorCategory.SESSION_ERROR:
        return 10000; // 10 seconds for session errors
      default:
        return 1000;
    }
  }

  private initializeRecoveryStrategies(): void {
    // API Timeout recovery
    this.recoveryStrategies.set(ErrorCategory.API_TIMEOUT, async (error, context) => {
      // Implement exponential backoff retry
      const delay = error.retryDelay! * Math.pow(2, (error.metadata.retryCount || 0));
      await new Promise(resolve => setTimeout(resolve, delay));
      
      return {
        success: true,
        action: ErrorRecoveryAction.RETRY,
        message: `Retrying after ${delay}ms delay`
      };
    });

    // Lock conflict recovery
    this.recoveryStrategies.set(ErrorCategory.LOCK_CONFLICT, async (error, context) => {
      // Random jitter to avoid thundering herd
      const jitter = Math.random() * 1000;
      await new Promise(resolve => setTimeout(resolve, error.retryDelay! + jitter));
      
      return {
        success: true,
        action: ErrorRecoveryAction.RETRY,
        message: `Retrying with jitter after lock conflict`
      };
    });

    // Data validation recovery
    this.recoveryStrategies.set(ErrorCategory.DATA_VALIDATION, async (error, context) => {
      return {
        success: true,
        action: ErrorRecoveryAction.SKIP,
        message: `Skipping invalid data: ${error.message}`
      };
    });

    // Quarterly error recovery
    this.recoveryStrategies.set(ErrorCategory.QUARTERLY_ERROR, async (error, context) => {
      // Delegate to quarterly error handler for sophisticated recovery
      const delay = 3000 + (Math.random() * 2000); // 3-5 second delay with jitter
      await new Promise(resolve => setTimeout(resolve, delay));
      
      return {
        success: true,
        action: ErrorRecoveryAction.RETRY,
        message: `Quarterly error recovery: retrying after ${Math.round(delay)}ms`,
        metadata: { quarterlySpecific: true }
      };
    });

    // Session error recovery
    this.recoveryStrategies.set(ErrorCategory.SESSION_ERROR, async (error, context) => {
      const delay = 10000; // Fixed 10-second delay for session errors
      await new Promise(resolve => setTimeout(resolve, delay));
      
      return {
        success: true,
        action: ErrorRecoveryAction.RETRY,
        message: `Session error recovery: retrying after ${delay / 1000}s`,
        metadata: { sessionSpecific: true }
      };
    });

    // Rollback error recovery
    this.recoveryStrategies.set(ErrorCategory.ROLLBACK_ERROR, async (error, context) => {
      return {
        success: false,
        action: ErrorRecoveryAction.MANUAL_INTERVENTION,
        message: `Rollback error requires manual intervention: ${error.message}`,
        metadata: { criticalSystemError: true }
      };
    });
  }

  private addToHistory(error: EnhancedError): void {
    this.errorHistory.push(error);
    
    // Maintain max history size
    if (this.errorHistory.length > this.maxHistorySize) {
      this.errorHistory = this.errorHistory.slice(-this.maxHistorySize);
    }

    // Auto cleanup periodically
    if (this.errorHistory.length % 100 === 0) {
      this.cleanupOldErrors();
    }
  }

  private logError(error: EnhancedError, context: ErrorContext): void {
    const logPrefix = `[${error.timestamp.toISOString()}] [${error.category}] [${error.severity}]`;
    const contextInfo = `[${context.operation}${context.component ? `/${context.component}` : ''}]`;
    
    const message = `${logPrefix} ${contextInfo} ${error.message}`;
    
    switch (error.severity) {
      case ErrorSeverity.CRITICAL:
        console.error(`🚨 CRITICAL ERROR: ${message}`, {
          error: error.metadata.originalError,
          context,
          recoveryAction: error.recoveryAction
        });
        break;
      case ErrorSeverity.HIGH:
        console.error(`❌ HIGH: ${message}`, {
          context,
          recoveryAction: error.recoveryAction
        });
        break;
      case ErrorSeverity.MEDIUM:
        console.warn(`⚠️ MEDIUM: ${message}`, { context });
        break;
      default:
        console.log(`ℹ️ LOW: ${message}`);
    }
  }

  private logRecoveryAttempt(error: EnhancedError, result: RecoveryResult): void {
    const status = result.success ? '✅ SUCCESS' : '❌ FAILED';
    console.log(`🔄 Recovery attempt ${status}: ${error.category} - ${result.message}`, {
      action: result.action,
      metadata: result.metadata
    });
    
    // Update error metadata
    error.metadata.recoverySuccess = result.success;
    error.metadata.recoveryResult = result;
  }
}

// Global error handler instance
export const errorHandler = new ErrorHandler();

/**
 * Error handling middleware for API routes
 */
export function withErrorHandling<T extends any[]>(
  handler: (...args: T) => Promise<any>,
  operation: string,
  component?: string
) {
  return async (...args: T): Promise<any> => {
    const context: ErrorContext = {
      operation,
      component: component || 'unknown',
      environment: process.env.NODE_ENV || 'development'
    };

    // Try to extract request info if available
    if (args[0] && typeof args[0] === 'object' && 'headers' in args[0]) {
      const req = args[0] as NextRequest;
      context.requestId = req.headers.get('X-Request-ID') || undefined;
      context.apiEndpoint = new URL(req.url).pathname;
    }

    try {
      return await handler(...args);
    } catch (error) {
      const recoveryResult = await errorHandler.handleError(error as Error, context);
      
      if (recoveryResult.success && recoveryResult.action === ErrorRecoveryAction.RETRY) {
        // Attempt retry once
        try {
          return await handler(...args);
        } catch (retryError) {
          throw retryError;
        }
      }
      
      throw error;
    }
  };
}

export default errorHandler;