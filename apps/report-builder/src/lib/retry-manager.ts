/**
 * Retry Manager with Exponential Backoff
 * Advanced retry logic with circuit breaker pattern and intelligent backoff strategies
 */

export interface RetryOptions {
  maxAttempts: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
  jitter: boolean;
  retryCondition?: (error: any) => boolean;
  onRetry?: (attempt: number, error: any, delay: number) => void;
  circuitBreakerThreshold?: number;
  circuitBreakerResetTime?: number;
}

export interface RetryResult<T> {
  success: boolean;
  result?: T;
  error?: Error;
  attempts: number;
  totalDuration: number;
  circuitBreakerTripped?: boolean;
}

export interface CircuitBreakerState {
  isOpen: boolean;
  failureCount: number;
  lastFailureTime: Date | null;
  nextAttemptTime: Date | null;
}

/**
 * Advanced Retry Manager with Circuit Breaker
 */
export class RetryManager {
  private circuitBreakers = new Map<string, CircuitBreakerState>();
  private defaultOptions: RetryOptions = {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    backoffFactor: 2,
    jitter: true,
    circuitBreakerThreshold: 5,
    circuitBreakerResetTime: 60000 // 1 minute
  };

  /**
   * Execute operation with retry logic and circuit breaker
   */
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    operationId: string,
    options?: Partial<RetryOptions>
  ): Promise<RetryResult<T>> {
    const config = { ...this.defaultOptions, ...options };
    const startTime = Date.now();
    let lastError: Error | undefined;

    // Check circuit breaker
    if (this.isCircuitBreakerOpen(operationId, config)) {
      const circuitState = this.circuitBreakers.get(operationId);
      return {
        success: false,
        error: new Error(`Circuit breaker is open. Next attempt at: ${circuitState?.nextAttemptTime?.toISOString()}`),
        attempts: 0,
        totalDuration: 0,
        circuitBreakerTripped: true
      };
    }

    for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
      try {
        const result = await operation();
        
        // Success - reset circuit breaker
        this.resetCircuitBreaker(operationId);
        
        return {
          success: true,
          result,
          attempts: attempt,
          totalDuration: Date.now() - startTime
        };

      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        // Check if error is retryable
        if (config.retryCondition && !config.retryCondition(error)) {
          this.recordFailure(operationId, config);
          return {
            success: false,
            error: lastError,
            attempts: attempt,
            totalDuration: Date.now() - startTime
          };
        }

        // Record failure for circuit breaker
        this.recordFailure(operationId, config);

        // If this was the last attempt, don't delay
        if (attempt === config.maxAttempts) {
          break;
        }

        // Calculate delay with exponential backoff
        const delay = this.calculateDelay(attempt, config);
        
        // Call retry callback if provided
        if (config.onRetry) {
          config.onRetry(attempt, error, delay);
        }

        // Log retry attempt
        console.log(`🔄 Retry attempt ${attempt}/${config.maxAttempts} for ${operationId} after ${delay}ms delay`, {
          error: lastError.message,
          delay
        });

        // Wait before retry
        await this.delay(delay);
      }
    }

    return {
      success: false,
      error: lastError || new Error('Unknown error'),
      attempts: config.maxAttempts,
      totalDuration: Date.now() - startTime
    };
  }

  /**
   * Specialized retry for API calls with timeout handling
   */
  async retryApiCall<T>(
    apiCall: () => Promise<T>,
    endpoint: string,
    timeoutMs: number = 30000
  ): Promise<RetryResult<T>> {
    const operationId = `api_${endpoint}`;
    
    return this.executeWithRetry(
      () => this.withTimeout(apiCall, timeoutMs),
      operationId,
      {
        maxAttempts: 5,
        baseDelay: 2000,
        maxDelay: 15000,
        backoffFactor: 1.5,
        jitter: true,
        retryCondition: (error) => {
          // Retry on network errors, timeouts, and 5xx status codes
          const message = error?.message?.toLowerCase() || '';
          return (
            message.includes('timeout') ||
            message.includes('network') ||
            message.includes('fetch') ||
            message.includes('aborted') ||
            (error?.status >= 500 && error?.status < 600)
          );
        },
        onRetry: (attempt, error, delay) => {
          console.warn(`⚠️ API call failed for ${endpoint}, retrying in ${delay}ms (attempt ${attempt})`, {
            error: error?.message,
            status: error?.status
          });
        }
      }
    );
  }

  /**
   * Specialized retry for database operations
   */
  async retryDatabaseOperation<T>(
    dbOperation: () => Promise<T>,
    operationName: string,
    tableName?: string
  ): Promise<RetryResult<T>> {
    const operationId = `db_${operationName}_${tableName || 'unknown'}`;
    
    return this.executeWithRetry(
      dbOperation,
      operationId,
      {
        maxAttempts: 10,
        baseDelay: 500,
        maxDelay: 5000,
        backoffFactor: 1.2,
        jitter: true,
        retryCondition: (error) => {
          const message = error?.message?.toLowerCase() || '';
          // Retry on deadlocks, connection issues, and temporary failures
          return (
            message.includes('deadlock') ||
            message.includes('lock') ||
            message.includes('connection') ||
            message.includes('timeout') ||
            message.includes('temporary')
          );
        },
        onRetry: (attempt, error, delay) => {
          console.warn(`🔄 Database operation retry for ${operationName} in ${delay}ms (attempt ${attempt})`, {
            error: error?.message,
            tableName
          });
        },
        circuitBreakerThreshold: 10,
        circuitBreakerResetTime: 30000 // 30 seconds for DB
      }
    );
  }

  /**
   * Specialized retry for sync operations with progressive backoff
   */
  async retrySyncOperation<T>(
    syncOperation: () => Promise<T>,
    tableName: string,
    recordCount?: number
  ): Promise<RetryResult<T>> {
    const operationId = `sync_${tableName}`;
    
    return this.executeWithRetry(
      syncOperation,
      operationId,
      {
        maxAttempts: 3, // Fewer attempts for sync operations
        baseDelay: 10000, // 10 seconds base delay
        maxDelay: 300000, // 5 minutes max
        backoffFactor: 3, // Aggressive backoff
        jitter: false, // No jitter for sync operations
        retryCondition: (error) => {
          const message = error?.message?.toLowerCase() || '';
          // Only retry on network/connection issues, not data integrity errors
          return (
            message.includes('timeout') ||
            message.includes('network') ||
            message.includes('connection') ||
            message.includes('temporary')
          );
        },
        onRetry: (attempt, error, delay) => {
          console.error(`🔄 Sync operation retry for ${tableName} in ${Math.round(delay/1000)}s (attempt ${attempt})`, {
            error: error?.message,
            recordCount,
            nextAttemptIn: new Date(Date.now() + delay).toISOString()
          });
        },
        circuitBreakerThreshold: 3,
        circuitBreakerResetTime: 600000 // 10 minutes for sync operations
      }
    );
  }

  /**
   * Batch retry for multiple operations with coordinated backoff
   */
  async retryBatch<T>(
    operations: Array<{ id: string; operation: () => Promise<T> }>,
    options?: Partial<RetryOptions>
  ): Promise<Array<RetryResult<T>>> {
    const results: Array<RetryResult<T>> = [];
    
    // Execute operations in sequence to avoid overwhelming the system
    for (const op of operations) {
      const result = await this.executeWithRetry(op.operation, `batch_${op.id}`, options);
      results.push(result);
      
      // If an operation fails and circuit breaker is triggered, 
      // add a cooling-off period before next operation
      if (!result.success && result.circuitBreakerTripped) {
        console.log(`⏳ Cooling off after circuit breaker trip: 30s`);
        await this.delay(30000);
      }
    }
    
    return results;
  }

  /**
   * Get circuit breaker status for monitoring
   */
  getCircuitBreakerStatus(): Record<string, CircuitBreakerState> {
    const status: Record<string, CircuitBreakerState> = {};
    
    this.circuitBreakers.forEach((state, operationId) => {
      status[operationId] = { ...state };
    });
    
    return status;
  }

  /**
   * Manually reset circuit breaker for specific operation
   */
  resetCircuitBreaker(operationId: string): void {
    this.circuitBreakers.delete(operationId);
    console.log(`🔄 Circuit breaker reset for: ${operationId}`);
  }

  /**
   * Get retry statistics for monitoring
   */
  getRetryStatistics(): {
    activeCircuitBreakers: number;
    circuitBreakersTripped: Array<{
      operationId: string;
      failureCount: number;
      lastFailureTime: Date;
      nextAttemptTime: Date;
    }>;
  } {
    const tripped = Array.from(this.circuitBreakers.entries())
      .filter(([_, state]) => state.isOpen)
      .map(([operationId, state]) => ({
        operationId,
        failureCount: state.failureCount,
        lastFailureTime: state.lastFailureTime!,
        nextAttemptTime: state.nextAttemptTime!
      }));

    return {
      activeCircuitBreakers: this.circuitBreakers.size,
      circuitBreakersTripped: tripped
    };
  }

  private calculateDelay(attempt: number, options: RetryOptions): number {
    // Exponential backoff: delay = baseDelay * (backoffFactor ^ (attempt - 1))
    const exponentialDelay = options.baseDelay * Math.pow(options.backoffFactor, attempt - 1);
    
    // Cap at maximum delay
    let delay = Math.min(exponentialDelay, options.maxDelay);
    
    // Add jitter to prevent thundering herd
    if (options.jitter) {
      // Add ±25% random jitter
      const jitterRange = delay * 0.25;
      const jitterAmount = (Math.random() * 2 - 1) * jitterRange;
      delay = Math.max(0, delay + jitterAmount);
    }
    
    return Math.round(delay);
  }

  private isCircuitBreakerOpen(operationId: string, options: RetryOptions): boolean {
    const state = this.circuitBreakers.get(operationId);
    
    if (!state || !state.isOpen) {
      return false;
    }
    
    // Check if enough time has passed to try resetting the circuit breaker
    if (state.nextAttemptTime && Date.now() >= state.nextAttemptTime.getTime()) {
      // Reset circuit breaker for trial attempt
      state.isOpen = false;
      state.nextAttemptTime = null;
      console.log(`🔄 Circuit breaker half-open for: ${operationId}`);
      return false;
    }
    
    return true;
  }

  private recordFailure(operationId: string, options: RetryOptions): void {
    const state = this.circuitBreakers.get(operationId) || {
      isOpen: false,
      failureCount: 0,
      lastFailureTime: null,
      nextAttemptTime: null
    };
    
    state.failureCount++;
    state.lastFailureTime = new Date();
    
    // Trip circuit breaker if threshold exceeded
    if (state.failureCount >= (options.circuitBreakerThreshold || 5)) {
      state.isOpen = true;
      state.nextAttemptTime = new Date(Date.now() + (options.circuitBreakerResetTime || 60000));
      
      console.error(`🚨 Circuit breaker OPEN for: ${operationId}`, {
        failureCount: state.failureCount,
        nextAttemptTime: state.nextAttemptTime.toISOString()
      });
    }
    
    this.circuitBreakers.set(operationId, state);
  }

  private async withTimeout<T>(operation: () => Promise<T>, timeoutMs: number): Promise<T> {
    return Promise.race([
      operation(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Operation timeout after ${timeoutMs}ms`)), timeoutMs)
      )
    ]);
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Cleanup old circuit breaker states to prevent memory leaks
   */
  cleanupCircuitBreakers(maxAgeHours: number = 24): void {
    const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);
    let cleaned = 0;

    this.circuitBreakers.forEach((state, operationId) => {
      if (state.lastFailureTime && state.lastFailureTime < cutoff) {
        this.circuitBreakers.delete(operationId);
        cleaned++;
      }
    });

    if (cleaned > 0) {
      console.log(`🧹 Cleaned up ${cleaned} old circuit breaker states`);
    }
  }
}

// Global retry manager instance
export const retryManager = new RetryManager();

/**
 * Decorator for automatic retry on methods
 */
export function withRetry<T extends any[], R>(
  options?: Partial<RetryOptions>
) {
  return function (target: any, propertyName: string, descriptor: TypedPropertyDescriptor<(...args: T) => Promise<R>>) {
    const method = descriptor.value!;
    
    descriptor.value = async function (...args: T): Promise<R> {
      const operationId = `${target.constructor.name}.${propertyName}`;
      
      const result = await retryManager.executeWithRetry(
        () => method.apply(this, args),
        operationId,
        options
      );
      
      if (!result.success) {
        throw result.error;
      }
      
      return result.result as R;
    };
    
    return descriptor;
  };
}

export default retryManager;