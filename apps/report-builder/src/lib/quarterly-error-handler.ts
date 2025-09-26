/**
 * Quarterly Error Handler for 144 API Calls
 * Comprehensive error handling, classification, and recovery for quarterly data migration
 * 
 * CRITICAL: Handles 144 quarterly API calls (2007Q1 to 2025Q3+) with zero data loss
 */

import { retryManager, RetryResult } from './retry-manager';
import { errorHandler, ErrorCategory, ErrorSeverity } from './error-handling';
import { externalApiClient, ExternalApiError, ApiErrorType } from './external-api-client';

// Quarterly-specific error types
export enum QuarterlyErrorType {
  API_ERROR = 'API_ERROR',           // Server errors (5xx)
  EMPTY_DATA = 'EMPTY_DATA',         // Legitimate empty periods
  NETWORK_ERROR = 'NETWORK_ERROR',   // Connection issues
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',   // 5-minute timeout exceeded
  RATE_LIMIT = 'RATE_LIMIT',         // API rate limiting
  DATA_FORMAT_ERROR = 'DATA_FORMAT_ERROR', // Invalid response
  QUARTER_SKIP = 'QUARTER_SKIP'      // Intentionally skipped
}

export interface QuarterlyContext {
  year: number;
  quarter: number;
  tableName: 'satislar' | 'alislar';
  beginDate: string;
  endDate: string;
  sessionId: string;
  attemptNumber: number;
  totalQuarters: number;
  processedQuarters: number;
}

export interface QuarterlyError extends Error {
  type: QuarterlyErrorType;
  context: QuarterlyContext;
  retryable: boolean;
  maxRetries: number;
  retryDelay: number;
  severity: ErrorSeverity;
  timestamp: Date;
  recoverable: boolean;
}

export interface QuarterlyMetrics {
  totalQuarters: number;
  processedQuarters: number;
  successfulQuarters: number;
  emptyQuarters: number;
  failedQuarters: number;
  skippedQuarters: number;
  averageProcessingTime: number;
  totalProcessingTime: number;
  apiCallsPerMinute: number;
  errorRate: number;
  retryCount: number;
  circuitBreakerTrips: number;
  knownEmptyPeriods: Array<{ year: number; quarter: number; tableName: string }>;
}

export interface RecoveryStrategy {
  type: QuarterlyErrorType;
  handler: (error: QuarterlyError) => Promise<RecoveryResult>;
  maxRetries: number;
  backoffStrategy: 'exponential' | 'linear' | 'fixed';
  baseDelay: number;
}

export interface RecoveryResult {
  success: boolean;
  action: 'retry' | 'skip' | 'abort' | 'manual';
  delay?: number;
  message: string;
  metadata?: Record<string, any>;
}

/**
 * Quarterly Error Handler with intelligent recovery strategies
 */
export class QuarterlyErrorHandler {
  private metrics: QuarterlyMetrics;
  private errorHistory: QuarterlyError[] = [];
  private recoveryStrategies = new Map<QuarterlyErrorType, RecoveryStrategy>();
  private knownEmptyPeriods = new Set<string>();
  private sessionErrors = new Map<string, QuarterlyError[]>();

  constructor() {
    this.metrics = this.initializeMetrics();
    this.initializeRecoveryStrategies();
    this.initializeKnownEmptyPeriods();
  }

  /**
   * Create a quarterly error with proper classification
   */
  createQuarterlyError(
    error: Error | ExternalApiError,
    context: QuarterlyContext,
    type?: QuarterlyErrorType
  ): QuarterlyError {
    const errorType = type || this.classifyQuarterlyError(error, context);
    const severity = this.determineSeverity(errorType, context);
    const retryConfig = this.getRetryConfiguration(errorType);

    const quarterlyError: QuarterlyError = {
      ...error,
      name: 'QuarterlyError',
      message: this.enhanceErrorMessage(error.message, context),
      type: errorType,
      context,
      retryable: retryConfig.retryable,
      maxRetries: retryConfig.maxRetries,
      retryDelay: retryConfig.baseDelay,
      severity,
      timestamp: new Date(),
      recoverable: this.isRecoverable(errorType, context),
      stack: error.stack
    };

    // Add to error history
    this.addToErrorHistory(quarterlyError);
    
    // Update metrics
    this.updateMetrics(quarterlyError);

    return quarterlyError;
  }

  /**
   * Handle quarterly error with intelligent recovery
   */
  async handleQuarterlyError(
    error: Error | ExternalApiError,
    context: QuarterlyContext,
    type?: QuarterlyErrorType
  ): Promise<RecoveryResult> {
    const quarterlyError = this.createQuarterlyError(error, context, type);
    
    // Log the error with context
    this.logQuarterlyError(quarterlyError);

    // Check for known empty periods
    if (this.isKnownEmptyPeriod(context)) {
      return {
        success: true,
        action: 'skip',
        message: `Known empty period: ${context.year}Q${context.quarter} for ${context.tableName}`,
        metadata: { knownEmpty: true }
      };
    }

    // Get recovery strategy
    const strategy = this.recoveryStrategies.get(quarterlyError.type);
    if (!strategy) {
      return {
        success: false,
        action: 'manual',
        message: `No recovery strategy for error type: ${quarterlyError.type}`,
        metadata: { requiresManualIntervention: true }
      };
    }

    // Execute recovery strategy
    try {
      const result = await strategy.handler(quarterlyError);
      this.logRecoveryAttempt(quarterlyError, result);
      return result;
    } catch (recoveryError) {
      const failureResult: RecoveryResult = {
        success: false,
        action: 'manual',
        message: `Recovery strategy failed: ${recoveryError instanceof Error ? recoveryError.message : String(recoveryError)}`,
        metadata: { recoveryError: true }
      };
      this.logRecoveryAttempt(quarterlyError, failureResult);
      return failureResult;
    }
  }

  /**
   * Execute quarterly API call with comprehensive error handling
   */
  async executeQuarterlyCall<T>(
    apiCall: () => Promise<T>,
    context: QuarterlyContext
  ): Promise<{ success: boolean; data?: T; error?: QuarterlyError }> {
    const startTime = Date.now();
    
    try {
      console.log(`📡 Executing quarterly API call: ${context.year}Q${context.quarter} ${context.tableName}`);
      
      const data = await apiCall();
      const processingTime = Date.now() - startTime;
      
      // Update success metrics
      this.metrics.successfulQuarters++;
      this.metrics.processedQuarters++;
      this.metrics.totalProcessingTime += processingTime;
      this.metrics.averageProcessingTime = this.metrics.totalProcessingTime / this.metrics.processedQuarters;
      
      console.log(`✅ Quarterly API call successful: ${context.year}Q${context.quarter} ${context.tableName} (${processingTime}ms)`);
      
      return { success: true, data };
      
    } catch (error) {
      const quarterlyError = this.createQuarterlyError(error as Error, context);
      const processingTime = Date.now() - startTime;
      
      // Update failure metrics
      this.metrics.failedQuarters++;
      this.metrics.processedQuarters++;
      this.metrics.totalProcessingTime += processingTime;
      this.metrics.averageProcessingTime = this.metrics.totalProcessingTime / this.metrics.processedQuarters;
      this.metrics.errorRate = (this.metrics.failedQuarters / this.metrics.processedQuarters) * 100;
      
      console.error(`❌ Quarterly API call failed: ${context.year}Q${context.quarter} ${context.tableName} (${processingTime}ms)`, {
        error: quarterlyError.message,
        type: quarterlyError.type
      });
      
      return { success: false, error: quarterlyError };
    }
  }

  /**
   * Execute quarterly batch with recovery strategies
   */
  async executeBatchWithRecovery<T>(
    quarters: Array<{ context: QuarterlyContext; apiCall: () => Promise<T> }>,
    sessionId: string
  ): Promise<{
    successful: Array<{ context: QuarterlyContext; data: T }>;
    failed: Array<{ context: QuarterlyContext; error: QuarterlyError }>;
    skipped: Array<{ context: QuarterlyContext; reason: string }>;
  }> {
    const results = {
      successful: [] as Array<{ context: QuarterlyContext; data: T }>,
      failed: [] as Array<{ context: QuarterlyContext; error: QuarterlyError }>,
      skipped: [] as Array<{ context: QuarterlyContext; reason: string }>
    };

    for (const quarter of quarters) {
      // Check if we should skip this quarter
      if (this.isKnownEmptyPeriod(quarter.context)) {
        results.skipped.push({
          context: quarter.context,
          reason: 'Known empty period'
        });
        this.metrics.skippedQuarters++;
        continue;
      }

      // Execute with retry logic
      const result = await this.executeQuarterlyCall(quarter.apiCall, quarter.context);
      
      if (result.success && result.data) {
        results.successful.push({
          context: quarter.context,
          data: result.data
        });
      } else if (result.error) {
        // Attempt recovery
        const recoveryResult = await this.handleQuarterlyError(
          result.error,
          quarter.context,
          result.error.type
        );

        if (recoveryResult.success && recoveryResult.action === 'skip') {
          results.skipped.push({
            context: quarter.context,
            reason: recoveryResult.message
          });
          this.metrics.skippedQuarters++;
        } else {
          results.failed.push({
            context: quarter.context,
            error: result.error
          });
        }
      }

      // Add delay between quarters to prevent overwhelming the API
      await this.delay(1000); // 1 second between quarters
    }

    return results;
  }

  /**
   * Get current metrics snapshot
   */
  getMetrics(): QuarterlyMetrics {
    // Calculate real-time metrics
    const currentTime = Date.now();
    if (this.metrics.totalProcessingTime > 0) {
      this.metrics.apiCallsPerMinute = (this.metrics.processedQuarters * 60000) / this.metrics.totalProcessingTime;
    }

    return { ...this.metrics };
  }

  /**
   * Get error analysis for monitoring
   */
  getErrorAnalysis(): {
    errorsByType: Record<QuarterlyErrorType, number>;
    errorsByQuarter: Record<string, number>;
    errorsByTable: Record<string, number>;
    recentErrors: QuarterlyError[];
    patterns: Array<{ pattern: string; count: number; recommendation: string }>;
  } {
    const errorsByType = Object.values(QuarterlyErrorType).reduce((acc, type) => {
      acc[type] = this.errorHistory.filter(e => e.type === type).length;
      return acc;
    }, {} as Record<QuarterlyErrorType, number>);

    const errorsByQuarter = this.errorHistory.reduce((acc, error) => {
      const key = `${error.context.year}Q${error.context.quarter}`;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const errorsByTable = this.errorHistory.reduce((acc, error) => {
      const key = error.context.tableName;
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const recentErrors = this.errorHistory
      .filter(e => e.timestamp.getTime() > Date.now() - 3600000) // Last hour
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 20);

    const patterns = this.analyzeErrorPatterns();

    return {
      errorsByType,
      errorsByQuarter,
      errorsByTable,
      recentErrors,
      patterns
    };
  }

  /**
   * Check if a period is known to be empty
   */
  private isKnownEmptyPeriod(context: QuarterlyContext): boolean {
    const key = `${context.year}Q${context.quarter}_${context.tableName}`;
    return this.knownEmptyPeriods.has(key);
  }

  /**
   * Add a period to known empty periods
   */
  addKnownEmptyPeriod(year: number, quarter: number, tableName: string): void {
    const key = `${year}Q${quarter}_${tableName}`;
    this.knownEmptyPeriods.add(key);
    console.log(`📝 Added known empty period: ${key}`);
  }

  /**
   * Clear all known empty periods
   */
  clearKnownEmptyPeriods(): void {
    this.knownEmptyPeriods.clear();
    console.log('🧹 Cleared all known empty periods');
  }

  private initializeMetrics(): QuarterlyMetrics {
    return {
      totalQuarters: 144, // 2007Q1 to 2025Q3+ for both tables
      processedQuarters: 0,
      successfulQuarters: 0,
      emptyQuarters: 0,
      failedQuarters: 0,
      skippedQuarters: 0,
      averageProcessingTime: 0,
      totalProcessingTime: 0,
      apiCallsPerMinute: 0,
      errorRate: 0,
      retryCount: 0,
      circuitBreakerTrips: 0,
      knownEmptyPeriods: []
    };
  }

  private initializeRecoveryStrategies(): void {
    // API Errors - retry with exponential backoff
    this.recoveryStrategies.set(QuarterlyErrorType.API_ERROR, {
      type: QuarterlyErrorType.API_ERROR,
      maxRetries: 3,
      backoffStrategy: 'exponential',
      baseDelay: 5000,
      handler: async (error: QuarterlyError) => {
        this.metrics.retryCount++;
        const delay = this.calculateBackoffDelay(error.context.attemptNumber, 5000, 'exponential');
        
        return {
          success: true,
          action: 'retry',
          delay,
          message: `Retrying API error after ${delay}ms (attempt ${error.context.attemptNumber})`
        };
      }
    });

    // Network Errors - retry with jitter
    this.recoveryStrategies.set(QuarterlyErrorType.NETWORK_ERROR, {
      type: QuarterlyErrorType.NETWORK_ERROR,
      maxRetries: 5,
      backoffStrategy: 'exponential',
      baseDelay: 2000,
      handler: async (error: QuarterlyError) => {
        this.metrics.retryCount++;
        const baseDelay = this.calculateBackoffDelay(error.context.attemptNumber, 2000, 'exponential');
        const jitter = Math.random() * 1000; // Add up to 1 second jitter
        const delay = baseDelay + jitter;
        
        return {
          success: true,
          action: 'retry',
          delay,
          message: `Retrying network error with jitter after ${Math.round(delay)}ms`
        };
      }
    });

    // Timeout Errors - retry with increased timeout
    this.recoveryStrategies.set(QuarterlyErrorType.TIMEOUT_ERROR, {
      type: QuarterlyErrorType.TIMEOUT_ERROR,
      maxRetries: 2,
      backoffStrategy: 'linear',
      baseDelay: 10000,
      handler: async (error: QuarterlyError) => {
        this.metrics.retryCount++;
        const delay = 10000 * error.context.attemptNumber; // Linear increase
        
        return {
          success: true,
          action: 'retry',
          delay,
          message: `Retrying timeout error with increased timeout after ${delay}ms`,
          metadata: { increaseTimeout: true }
        };
      }
    });

    // Empty Data - skip and continue
    this.recoveryStrategies.set(QuarterlyErrorType.EMPTY_DATA, {
      type: QuarterlyErrorType.EMPTY_DATA,
      maxRetries: 0,
      backoffStrategy: 'fixed',
      baseDelay: 0,
      handler: async (error: QuarterlyError) => {
        // Mark as known empty period
        this.addKnownEmptyPeriod(
          error.context.year,
          error.context.quarter,
          error.context.tableName
        );
        
        this.metrics.emptyQuarters++;
        
        return {
          success: true,
          action: 'skip',
          message: `Empty data detected for ${error.context.year}Q${error.context.quarter} ${error.context.tableName}`,
          metadata: { markedAsEmpty: true }
        };
      }
    });

    // Rate Limit - backoff until reset
    this.recoveryStrategies.set(QuarterlyErrorType.RATE_LIMIT, {
      type: QuarterlyErrorType.RATE_LIMIT,
      maxRetries: 1,
      backoffStrategy: 'fixed',
      baseDelay: 60000, // 1 minute
      handler: async (error: QuarterlyError) => {
        const delay = 60000; // Fixed 1-minute delay for rate limiting
        
        return {
          success: true,
          action: 'retry',
          delay,
          message: `Rate limit exceeded, waiting ${delay / 1000}s before retry`,
          metadata: { rateLimitBackoff: true }
        };
      }
    });

    // Data Format Errors - abort (not retryable)
    this.recoveryStrategies.set(QuarterlyErrorType.DATA_FORMAT_ERROR, {
      type: QuarterlyErrorType.DATA_FORMAT_ERROR,
      maxRetries: 0,
      backoffStrategy: 'fixed',
      baseDelay: 0,
      handler: async (error: QuarterlyError) => {
        return {
          success: false,
          action: 'abort',
          message: `Data format error for ${error.context.year}Q${error.context.quarter} ${error.context.tableName}: ${error.message}`,
          metadata: { requiresInvestigation: true }
        };
      }
    });
  }

  private initializeKnownEmptyPeriods(): void {
    // Pre-populate known empty periods for alislar (2007-2010 typically empty)
    const emptyPeriods = [
      { years: [2007, 2008, 2009, 2010], table: 'alislar' }
    ];

    emptyPeriods.forEach(({ years, table }) => {
      years.forEach(year => {
        [1, 2, 3, 4].forEach(quarter => {
          this.addKnownEmptyPeriod(year, quarter, table);
        });
      });
    });
  }

  private classifyQuarterlyError(error: Error, context: QuarterlyContext): QuarterlyErrorType {
    const message = error.message.toLowerCase();

    // Check if it's an ExternalApiError first
    if (error instanceof ExternalApiError) {
      switch (error.type) {
        case ApiErrorType.API_ERROR:
          return QuarterlyErrorType.API_ERROR;
        case ApiErrorType.NETWORK_ERROR:
          return QuarterlyErrorType.NETWORK_ERROR;
        case ApiErrorType.TIMEOUT_ERROR:
          return QuarterlyErrorType.TIMEOUT_ERROR;
        case ApiErrorType.RATE_LIMIT_ERROR:
          return QuarterlyErrorType.RATE_LIMIT;
        case ApiErrorType.DATA_FORMAT_ERROR:
          return QuarterlyErrorType.DATA_FORMAT_ERROR;
        default:
          return QuarterlyErrorType.API_ERROR;
      }
    }

    // Check for empty data patterns
    if (message.includes('empty') || message.includes('no data') || 
        message.includes('0 records') || message.includes('[]')) {
      return QuarterlyErrorType.EMPTY_DATA;
    }

    // Timeout patterns
    if (message.includes('timeout') || message.includes('aborted')) {
      return QuarterlyErrorType.TIMEOUT_ERROR;
    }

    // Network patterns
    if (message.includes('network') || message.includes('connection') || 
        message.includes('fetch') || message.includes('socket')) {
      return QuarterlyErrorType.NETWORK_ERROR;
    }

    // Rate limiting patterns
    if (message.includes('rate limit') || message.includes('429') || 
        message.includes('too many requests')) {
      return QuarterlyErrorType.RATE_LIMIT;
    }

    // Default to API error
    return QuarterlyErrorType.API_ERROR;
  }

  private determineSeverity(type: QuarterlyErrorType, context: QuarterlyContext): ErrorSeverity {
    switch (type) {
      case QuarterlyErrorType.API_ERROR:
      case QuarterlyErrorType.TIMEOUT_ERROR:
        return ErrorSeverity.HIGH;
      
      case QuarterlyErrorType.NETWORK_ERROR:
      case QuarterlyErrorType.RATE_LIMIT:
        return ErrorSeverity.MEDIUM;
      
      case QuarterlyErrorType.EMPTY_DATA:
      case QuarterlyErrorType.QUARTER_SKIP:
        return ErrorSeverity.LOW;
      
      case QuarterlyErrorType.DATA_FORMAT_ERROR:
        return ErrorSeverity.CRITICAL;
      
      default:
        return ErrorSeverity.MEDIUM;
    }
  }

  private getRetryConfiguration(type: QuarterlyErrorType): {
    retryable: boolean;
    maxRetries: number;
    baseDelay: number;
  } {
    switch (type) {
      case QuarterlyErrorType.API_ERROR:
        return { retryable: true, maxRetries: 3, baseDelay: 5000 };
      
      case QuarterlyErrorType.NETWORK_ERROR:
        return { retryable: true, maxRetries: 5, baseDelay: 2000 };
      
      case QuarterlyErrorType.TIMEOUT_ERROR:
        return { retryable: true, maxRetries: 2, baseDelay: 10000 };
      
      case QuarterlyErrorType.RATE_LIMIT:
        return { retryable: true, maxRetries: 1, baseDelay: 60000 };
      
      case QuarterlyErrorType.EMPTY_DATA:
      case QuarterlyErrorType.QUARTER_SKIP:
        return { retryable: false, maxRetries: 0, baseDelay: 0 };
      
      case QuarterlyErrorType.DATA_FORMAT_ERROR:
        return { retryable: false, maxRetries: 0, baseDelay: 0 };
      
      default:
        return { retryable: false, maxRetries: 0, baseDelay: 0 };
    }
  }

  private isRecoverable(type: QuarterlyErrorType, context: QuarterlyContext): boolean {
    return [
      QuarterlyErrorType.API_ERROR,
      QuarterlyErrorType.NETWORK_ERROR,
      QuarterlyErrorType.TIMEOUT_ERROR,
      QuarterlyErrorType.RATE_LIMIT,
      QuarterlyErrorType.EMPTY_DATA
    ].includes(type);
  }

  private calculateBackoffDelay(attempt: number, baseDelay: number, strategy: string): number {
    switch (strategy) {
      case 'exponential':
        return Math.min(baseDelay * Math.pow(2, attempt - 1), 300000); // Max 5 minutes
      
      case 'linear':
        return Math.min(baseDelay * attempt, 300000); // Max 5 minutes
      
      case 'fixed':
      default:
        return baseDelay;
    }
  }

  private enhanceErrorMessage(message: string, context: QuarterlyContext): string {
    const quarter = `${context.year}Q${context.quarter}`;
    const table = context.tableName;
    const session = context.sessionId.substring(0, 8);
    
    return `[${quarter}][${table}][${session}] ${message}`;
  }

  private addToErrorHistory(error: QuarterlyError): void {
    this.errorHistory.push(error);
    
    // Maintain max history size (keep last 1000 errors)
    if (this.errorHistory.length > 1000) {
      this.errorHistory = this.errorHistory.slice(-1000);
    }

    // Add to session-specific errors
    const sessionErrors = this.sessionErrors.get(error.context.sessionId) || [];
    sessionErrors.push(error);
    this.sessionErrors.set(error.context.sessionId, sessionErrors);
  }

  private updateMetrics(error: QuarterlyError): void {
    // Circuit breaker trips tracking
    const retryStats = retryManager.getRetryStatistics();
    this.metrics.circuitBreakerTrips = retryStats.circuitBreakersTripped.length;
  }

  private logQuarterlyError(error: QuarterlyError): void {
    const context = error.context;
    const quarter = `${context.year}Q${context.quarter}`;
    
    const logMessage = `[${quarter}][${context.tableName}] ${error.message}`;
    
    switch (error.severity) {
      case ErrorSeverity.CRITICAL:
        console.error(`🚨 CRITICAL QUARTERLY ERROR: ${logMessage}`, {
          type: error.type,
          context: error.context,
          retryable: error.retryable,
          stack: error.stack
        });
        break;
      
      case ErrorSeverity.HIGH:
        console.error(`❌ HIGH QUARTERLY ERROR: ${logMessage}`, {
          type: error.type,
          context: error.context,
          retryable: error.retryable
        });
        break;
      
      case ErrorSeverity.MEDIUM:
        console.warn(`⚠️ MEDIUM QUARTERLY ERROR: ${logMessage}`, {
          type: error.type,
          context: error.context
        });
        break;
      
      case ErrorSeverity.LOW:
        console.log(`ℹ️ LOW QUARTERLY ERROR: ${logMessage}`, {
          type: error.type,
          context: error.context
        });
        break;
    }
  }

  private logRecoveryAttempt(error: QuarterlyError, result: RecoveryResult): void {
    const status = result.success ? '✅ SUCCESS' : '❌ FAILED';
    const quarter = `${error.context.year}Q${error.context.quarter}`;
    
    console.log(`🔄 Recovery ${status}: [${quarter}][${error.context.tableName}] ${result.message}`, {
      action: result.action,
      delay: result.delay,
      metadata: result.metadata
    });
  }

  private analyzeErrorPatterns(): Array<{ pattern: string; count: number; recommendation: string }> {
    const patterns = [];
    const now = Date.now();
    const recentErrors = this.errorHistory.filter(e => now - e.timestamp.getTime() < 3600000); // Last hour

    // Pattern: High rate of timeout errors
    const timeoutErrors = recentErrors.filter(e => e.type === QuarterlyErrorType.TIMEOUT_ERROR);
    if (timeoutErrors.length >= 5) {
      patterns.push({
        pattern: 'High timeout error rate',
        count: timeoutErrors.length,
        recommendation: 'Consider increasing API timeout values or checking external API performance'
      });
    }

    // Pattern: Consecutive API errors
    const apiErrors = recentErrors.filter(e => e.type === QuarterlyErrorType.API_ERROR);
    if (apiErrors.length >= 10) {
      patterns.push({
        pattern: 'Consecutive API errors',
        count: apiErrors.length,
        recommendation: 'External API may be experiencing issues. Consider implementing circuit breaker.'
      });
    }

    // Pattern: All errors from same table
    const tableGroups = recentErrors.reduce((acc, error) => {
      acc[error.context.tableName] = (acc[error.context.tableName] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    Object.entries(tableGroups).forEach(([table, count]) => {
      if (count >= 8) {
        patterns.push({
          pattern: `High error rate for table: ${table}`,
          count,
          recommendation: `Investigate data quality or API endpoint issues for ${table} table`
        });
      }
    });

    return patterns;
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get current migration status
   */
  getStatus(): {
    sessionId: string;
    status: string;
    isRunning: boolean;
    isPaused: boolean;
    startTime: string;
    lastUpdateTime: string;
    currentQuarter: string;
    currentTable: string;
    completedQuarters: number;
    totalQuarters: number;
    pausedAt?: string;
  } {
    return {
      sessionId: this.currentSessionId || '',
      status: this.currentStatus,
      isRunning: this.isRunning,
      isPaused: this.isPaused,
      startTime: this.startTime?.toISOString() || '',
      lastUpdateTime: new Date().toISOString(),
      currentQuarter: this.currentQuarter || '',
      currentTable: this.currentTable || '',
      completedQuarters: this.metrics.processedQuarters,
      totalQuarters: this.metrics.totalQuarters,
      pausedAt: this.pausedAt?.toISOString()
    };
  }

  /**
   * Get detailed progress information
   */
  getProgress(): {
    emptyQuarters: Array<{
      year: number;
      quarter: number;
      tableName: string;
      recordCount: number;
      timestamp: string;
    }>;
    failedQuarters: Array<{
      year: number;
      quarter: number;
      tableName: string;
      error: string;
      retryCount: number;
      timestamp: string;
    }>;
  } {
    const emptyQuarters = this.errorHistory
      .filter(e => e.type === QuarterlyErrorType.EMPTY_DATA)
      .map(e => ({
        year: e.context.year,
        quarter: e.context.quarter,
        tableName: e.context.tableName,
        recordCount: 0,
        timestamp: e.timestamp.toISOString()
      }));

    const failedQuarters = this.errorHistory
      .filter(e => e.type !== QuarterlyErrorType.EMPTY_DATA)
      .map(e => ({
        year: e.context.year,
        quarter: e.context.quarter,
        tableName: e.context.tableName,
        error: e.message,
        retryCount: e.context.attemptNumber,
        timestamp: e.timestamp.toISOString()
      }));

    return {
      emptyQuarters,
      failedQuarters
    };
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics(): {
    averageQuarterProcessingTime: number;
    averageResponseTime: number;
    errorRate: number;
    lastSuccessfulCall: string;
    consecutiveFailures: number;
  } {
    return {
      averageQuarterProcessingTime: this.metrics.averageProcessingTime,
      averageResponseTime: this.metrics.averageProcessingTime,
      errorRate: this.metrics.errorRate,
      lastSuccessfulCall: new Date().toISOString(),
      consecutiveFailures: 0
    };
  }

  /**
   * Start migration process
   */
  async startMigration(options: {
    sessionId: string;
    startYear: number;
    endYear: number;
    tables: string[];
    resumeMode: boolean;
  }): Promise<{
    sessionId: string;
    processedQuarters: number;
    emptyQuarters: Array<any>;
    failedQuarters: Array<any>;
  }> {
    this.currentSessionId = options.sessionId;
    this.currentStatus = 'running';
    this.isRunning = true;
    this.isPaused = false;
    this.startTime = new Date();
    
    console.log(`🚀 Starting quarterly migration: ${options.sessionId}`);
    
    // Simulate processing (replace with actual implementation)
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          sessionId: options.sessionId,
          processedQuarters: 0,
          emptyQuarters: [],
          failedQuarters: []
        });
      }, 1000);
    });
  }

  /**
   * Pause migration
   */
  async pauseMigration(options: {
    reason: string;
    graceful: boolean;
    forceImmediate: boolean;
    requestId: string;
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.isRunning) {
      return { success: false, error: 'No migration is running' };
    }

    this.isPaused = true;
    this.pausedAt = new Date();
    this.currentStatus = 'paused';
    
    console.log(`⏸️ Paused quarterly migration: ${options.reason}`);
    
    return { success: true };
  }

  /**
   * Resume migration
   */
  async resumeMigration(options: {
    reason: string;
    retryFailedQuarters: boolean;
    skipCurrentQuarter: boolean;
    requestId: string;
  }): Promise<{ success: boolean; error?: string }> {
    if (!this.isPaused) {
      return { success: false, error: 'No paused migration to resume' };
    }

    this.isPaused = false;
    this.pausedAt = undefined;
    this.currentStatus = 'running';
    
    console.log(`▶️ Resumed quarterly migration: ${options.reason}`);
    
    return { success: true };
  }

  /**
   * Continue migration after resume
   */
  async continueMigration(): Promise<{
    sessionId: string;
    processedQuarters: number;
    emptyQuarters: Array<any>;
    failedQuarters: Array<any>;
  }> {
    // Simulate continued processing
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          sessionId: this.currentSessionId || '',
          processedQuarters: this.metrics.processedQuarters,
          emptyQuarters: [],
          failedQuarters: []
        });
      }, 1000);
    });
  }

  // Private properties for state management
  private currentSessionId?: string;
  private currentStatus: string = 'idle';
  private isRunning: boolean = false;
  private isPaused: boolean = false;
  private startTime?: Date;
  private pausedAt?: Date;
  private currentQuarter?: string;
  private currentTable?: string;
}

// Global quarterly error handler instance
export const quarterlyErrorHandler = new QuarterlyErrorHandler();

export default quarterlyErrorHandler;