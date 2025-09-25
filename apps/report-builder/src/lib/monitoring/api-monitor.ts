/**
 * API Monitoring Middleware and Utilities
 * Provides comprehensive API monitoring, rate limiting detection, and performance tracking
 */

interface APIMonitorConfig {
  enableLogging: boolean;
  enablePerformanceTracking: boolean;
  enableRetryLogic: boolean;
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  timeoutMs: number;
}

interface APICallMetrics {
  url: string;
  method: string;
  duration: number;
  statusCode: number | null;
  success: boolean;
  errorType?: 'network' | 'timeout' | 'server' | 'client' | 'rate_limit';
  retryCount: number;
  timestamp: Date;
  responseSize?: number;
}

interface RateLimitInfo {
  endpoint: string;
  isRateLimited: boolean;
  backoffMinutes: number;
  lastAttempt: Date;
  attemptCount: number;
}

class APIMonitor {
  private config: APIMonitorConfig = {
    enableLogging: process.env.NODE_ENV === 'development',
    enablePerformanceTracking: true,
    enableRetryLogic: true,
    maxRetries: 3,
    baseDelay: 1000,
    maxDelay: 30000,
    timeoutMs: 30000,
  };

  private metrics: APICallMetrics[] = [];
  private rateLimits: Map<string, RateLimitInfo> = new Map();
  private activeRequests: Map<string, AbortController> = new Map();

  /**
   * Enhanced fetch with monitoring, retries, and rate limit handling
   */
  async monitoredFetch(
    url: string,
    options: RequestInit = {},
    customConfig?: Partial<APIMonitorConfig>
  ): Promise<Response> {
    const config = { ...this.config, ...customConfig };
    const method = options.method || 'GET';
    const requestId = `${method}:${url}:${Date.now()}`;
    
    // Check for active rate limits
    const rateLimitInfo = this.checkRateLimit(url);
    if (rateLimitInfo.isRateLimited) {
      throw new Error(
        `Rate limited: ${url} - Wait ${rateLimitInfo.backoffMinutes} more minutes`
      );
    }

    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
      const startTime = performance.now();
      const abortController = new AbortController();
      
      // Store abort controller for potential cancellation
      this.activeRequests.set(requestId, abortController);
      
      // Set up timeout
      const timeoutId = setTimeout(() => {
        abortController.abort();
      }, config.timeoutMs);

      try {
        const response = await fetch(url, {
          ...options,
          signal: abortController.signal,
        });

        clearTimeout(timeoutId);
        this.activeRequests.delete(requestId);

        const duration = performance.now() - startTime;
        const responseSize = this.getResponseSize(response);

        // Handle rate limiting
        if (response.status === 429) {
          const backoffMinutes = this.parseRateLimitHeader(response) || 60;
          this.setRateLimit(url, backoffMinutes);
          
          this.recordMetric({
            url,
            method,
            duration,
            statusCode: response.status,
            success: false,
            errorType: 'rate_limit',
            retryCount: attempt,
            timestamp: new Date(),
            responseSize,
          });

          if (attempt < config.maxRetries && config.enableRetryLogic) {
            await this.delay(this.calculateBackoffDelay(attempt, config));
            continue;
          }
          
          throw new Error(`Rate limited: ${response.status} ${response.statusText}`);
        }

        // Record successful metrics
        this.recordMetric({
          url,
          method,
          duration,
          statusCode: response.status,
          success: response.ok,
          errorType: response.ok ? undefined : (response.status >= 500 ? 'server' : 'client'),
          retryCount: attempt,
          timestamp: new Date(),
          responseSize,
        });

        // Clear rate limit on successful response
        if (response.ok) {
          this.clearRateLimit(url);
        }

        return response;

      } catch (error) {
        clearTimeout(timeoutId);
        this.activeRequests.delete(requestId);

        const duration = performance.now() - startTime;
        lastError = error as Error;

        let errorType: APICallMetrics['errorType'] = 'network';
        if (error instanceof Error) {
          if (error.name === 'AbortError') {
            errorType = 'timeout';
          } else if (error.message.includes('Rate limited')) {
            errorType = 'rate_limit';
          }
        }

        this.recordMetric({
          url,
          method,
          duration,
          statusCode: null,
          success: false,
          errorType,
          retryCount: attempt,
          timestamp: new Date(),
        });

        // Don't retry on certain error types
        if (errorType === 'rate_limit' || !config.enableRetryLogic) {
          throw error;
        }

        // Wait before retrying
        if (attempt < config.maxRetries) {
          await this.delay(this.calculateBackoffDelay(attempt, config));
        }
      }
    }

    throw lastError || new Error(`Failed after ${config.maxRetries + 1} attempts`);
  }

  /**
   * Monitor specific table sync status endpoints
   */
  async monitorTableSyncStatus(tableNames?: string[]): Promise<any> {
    const url = tableNames 
      ? `/api/tables/sync-status?tables=${tableNames.join(',')}`
      : '/api/tables/sync-status';

    return this.monitoredFetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    }).then(response => {
      if (!response.ok) {
        throw new Error(`Sync status error: ${response.status} ${response.statusText}`);
      }
      return response.json();
    });
  }

  /**
   * Monitor system tables endpoint
   */
  async monitorSystemTables(): Promise<any> {
    return this.monitoredFetch('/api/tables/system-tables', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    }).then(response => {
      if (!response.ok) {
        throw new Error(`System tables error: ${response.status} ${response.statusText}`);
      }
      return response.json();
    });
  }

  /**
   * Get performance summary for specific endpoints
   */
  getEndpointPerformance(timeWindow: number = 300000): {
    [endpoint: string]: {
      averageResponseTime: number;
      successRate: number;
      totalRequests: number;
      errorBreakdown: { [errorType: string]: number };
      rateLimitStatus: RateLimitInfo | null;
    };
  } {
    const now = new Date();
    const windowStart = new Date(now.getTime() - timeWindow);
    
    const recentMetrics = this.metrics.filter(
      m => m.timestamp >= windowStart
    );

    const groupedMetrics = recentMetrics.reduce((acc, metric) => {
      if (!acc[metric.url]) {
        acc[metric.url] = [];
      }
      acc[metric.url].push(metric);
      return acc;
    }, {} as { [url: string]: APICallMetrics[] });

    return Object.entries(groupedMetrics).reduce((summary, [url, metrics]) => {
      const successfulRequests = metrics.filter(m => m.success);
      const errorBreakdown = metrics.reduce((errors, metric) => {
        if (!metric.success && metric.errorType) {
          errors[metric.errorType] = (errors[metric.errorType] || 0) + 1;
        }
        return errors;
      }, {} as { [errorType: string]: number });

      summary[url] = {
        averageResponseTime: metrics.reduce((sum, m) => sum + m.duration, 0) / metrics.length,
        successRate: (successfulRequests.length / metrics.length) * 100,
        totalRequests: metrics.length,
        errorBreakdown,
        rateLimitStatus: this.rateLimits.get(url) || null,
      };

      return summary;
    }, {} as any);
  }

  /**
   * Get current rate limit status
   */
  getRateLimitStatus(): { [endpoint: string]: RateLimitInfo } {
    const status: { [endpoint: string]: RateLimitInfo } = {};
    this.rateLimits.forEach((info, endpoint) => {
      status[endpoint] = { ...info };
    });
    return status;
  }

  /**
   * Cancel all active requests
   */
  cancelAllRequests(): void {
    this.activeRequests.forEach((controller) => {
      controller.abort();
    });
    this.activeRequests.clear();
  }

  /**
   * Clear performance metrics older than specified age
   */
  cleanupMetrics(maxAge: number = 3600000): void { // 1 hour
    const cutoffTime = new Date(Date.now() - maxAge);
    this.metrics = this.metrics.filter(m => m.timestamp >= cutoffTime);
    
    // Clean up expired rate limits
    const now = new Date();
    this.rateLimits.forEach((info, endpoint) => {
      if (info.isRateLimited) {
        const minutesSinceLastAttempt = (now.getTime() - info.lastAttempt.getTime()) / (1000 * 60);
        if (minutesSinceLastAttempt >= info.backoffMinutes) {
          this.clearRateLimit(endpoint);
        }
      }
    });
  }

  private checkRateLimit(url: string): RateLimitInfo {
    const rateLimitInfo = this.rateLimits.get(url);
    if (!rateLimitInfo) {
      return {
        endpoint: url,
        isRateLimited: false,
        backoffMinutes: 0,
        lastAttempt: new Date(),
        attemptCount: 0,
      };
    }

    // Check if rate limit has expired
    const now = new Date();
    const minutesSinceLastAttempt = (now.getTime() - rateLimitInfo.lastAttempt.getTime()) / (1000 * 60);
    
    if (rateLimitInfo.isRateLimited && minutesSinceLastAttempt >= rateLimitInfo.backoffMinutes) {
      this.clearRateLimit(url);
      return {
        ...rateLimitInfo,
        isRateLimited: false,
      };
    }

    return rateLimitInfo;
  }

  private setRateLimit(url: string, backoffMinutes: number): void {
    const existing = this.rateLimits.get(url);
    this.rateLimits.set(url, {
      endpoint: url,
      isRateLimited: true,
      backoffMinutes,
      lastAttempt: new Date(),
      attemptCount: (existing?.attemptCount || 0) + 1,
    });

    if (this.config.enableLogging) {
      console.warn(`⚠️ API Rate limited: ${url} - Backoff ${backoffMinutes} minutes`);
    }
  }

  private clearRateLimit(url: string): void {
    const existing = this.rateLimits.get(url);
    if (existing?.isRateLimited) {
      this.rateLimits.set(url, {
        ...existing,
        isRateLimited: false,
      });
      
      if (this.config.enableLogging) {
        console.log(`✅ API Rate limit cleared: ${url}`);
      }
    }
  }

  private parseRateLimitHeader(response: Response): number | null {
    const retryAfter = response.headers.get('retry-after');
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      return Math.ceil(seconds / 60); // Convert to minutes
    }
    
    const resetHeader = response.headers.get('x-ratelimit-reset');
    if (resetHeader) {
      const resetTime = parseInt(resetHeader, 10) * 1000; // Convert to milliseconds
      const now = Date.now();
      const minutesUntilReset = Math.ceil((resetTime - now) / (1000 * 60));
      return Math.max(1, minutesUntilReset);
    }
    
    return null;
  }

  private calculateBackoffDelay(attempt: number, config: APIMonitorConfig): number {
    const exponentialDelay = config.baseDelay * Math.pow(2, attempt);
    const jitter = Math.random() * 0.1 * exponentialDelay; // Add 10% jitter
    return Math.min(exponentialDelay + jitter, config.maxDelay);
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private getResponseSize(response: Response): number {
    const contentLength = response.headers.get('content-length');
    return contentLength ? parseInt(contentLength, 10) : 0;
  }

  private recordMetric(metric: APICallMetrics): void {
    this.metrics.push(metric);
    
    if (this.config.enableLogging) {
      const statusIcon = metric.success ? '✅' : '❌';
      const retryInfo = metric.retryCount > 0 ? ` (retry ${metric.retryCount})` : '';
      console.log(
        `${statusIcon} API ${metric.method} ${metric.url} - ${metric.duration.toFixed(2)}ms${retryInfo}`,
        {
          statusCode: metric.statusCode,
          errorType: metric.errorType,
          responseSize: metric.responseSize,
        }
      );
    }

    // Auto-cleanup old metrics
    if (this.metrics.length > 1000) {
      this.cleanupMetrics();
    }
  }
}

export const apiMonitor = new APIMonitor();