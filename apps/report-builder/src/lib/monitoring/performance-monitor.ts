/**
 * Performance Monitoring Utility
 * Tracks API response times, component render performance, and user interactions
 */

interface PerformanceMetric {
  name: string;
  value: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

interface APIPerformanceMetric extends PerformanceMetric {
  endpoint: string;
  method: string;
  statusCode?: number;
  errorMessage?: string;
}

interface ComponentPerformanceMetric extends PerformanceMetric {
  componentName: string;
  renderTime: number;
  propsSize?: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];
  private thresholds = {
    apiResponse: 1000, // 1 second
    componentRender: 100, // 100ms
    databaseQuery: 500, // 500ms
    memoryGrowth: 10 * 1024 * 1024, // 10MB
  };

  private alerts: Array<{
    type: string;
    message: string;
    timestamp: Date;
    severity: 'low' | 'medium' | 'high' | 'critical';
  }> = [];

  /**
   * Track API performance
   */
  async trackAPICall<T>(
    endpoint: string,
    apiCall: () => Promise<T>,
    metadata?: Record<string, any>
  ): Promise<T> {
    const startTime = performance.now();
    const startMemory = this.getMemoryUsage();
    
    try {
      const result = await apiCall();
      const duration = performance.now() - startTime;
      
      this.recordMetric({
        name: 'api_response_time',
        endpoint,
        method: 'GET',
        value: duration,
        timestamp: new Date(),
        metadata: {
          ...metadata,
          memoryDelta: this.getMemoryUsage() - startMemory,
          success: true,
        },
      } as APIPerformanceMetric);

      // Check thresholds
      if (duration > this.thresholds.apiResponse) {
        this.createAlert({
          type: 'performance',
          message: `Slow API response: ${endpoint} took ${duration.toFixed(2)}ms`,
          timestamp: new Date(),
          severity: duration > 2000 ? 'high' : 'medium',
        });
      }

      return result;
    } catch (error) {
      const duration = performance.now() - startTime;
      
      this.recordMetric({
        name: 'api_response_time',
        endpoint,
        method: 'GET',
        value: duration,
        timestamp: new Date(),
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
        metadata: {
          ...metadata,
          success: false,
        },
      } as APIPerformanceMetric);

      this.createAlert({
        type: 'error',
        message: `API Error: ${endpoint} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
        severity: 'high',
      });

      throw error;
    }
  }

  /**
   * Track component render performance
   */
  trackComponentRender(
    componentName: string,
    renderFn: () => void,
    propsSize?: number
  ): void {
    const startTime = performance.now();
    
    try {
      renderFn();
      const renderTime = performance.now() - startTime;
      
      this.recordMetric({
        name: 'component_render_time',
        componentName,
        renderTime,
        value: renderTime,
        timestamp: new Date(),
        propsSize,
      } as ComponentPerformanceMetric);

      if (renderTime > this.thresholds.componentRender) {
        this.createAlert({
          type: 'performance',
          message: `Slow component render: ${componentName} took ${renderTime.toFixed(2)}ms`,
          timestamp: new Date(),
          severity: renderTime > 200 ? 'medium' : 'low',
        });
      }
    } catch (error) {
      this.createAlert({
        type: 'error',
        message: `Component render error: ${componentName} - ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
        severity: 'high',
      });
      throw error;
    }
  }

  /**
   * Track user interactions
   */
  trackUserInteraction(
    action: string,
    element: string,
    metadata?: Record<string, any>
  ): void {
    this.recordMetric({
      name: 'user_interaction',
      value: 1,
      timestamp: new Date(),
      metadata: {
        action,
        element,
        ...metadata,
      },
    });
  }

  /**
   * Monitor progress bar animations
   */
  trackProgressBarPerformance(
    tableId: string,
    animationDuration: number,
    framesDropped?: number
  ): void {
    this.recordMetric({
      name: 'progress_bar_performance',
      value: animationDuration,
      timestamp: new Date(),
      metadata: {
        tableId,
        framesDropped: framesDropped || 0,
        fps: framesDropped ? 60 - framesDropped : 60,
      },
    });

    if (framesDropped && framesDropped > 5) {
      this.createAlert({
        type: 'performance',
        message: `Progress bar animation dropped ${framesDropped} frames for ${tableId}`,
        timestamp: new Date(),
        severity: 'low',
      });
    }
  }

  /**
   * Monitor tooltip accessibility
   */
  trackTooltipAccessibility(
    tooltipId: string,
    isKeyboardAccessible: boolean,
    isScreenReaderCompatible: boolean,
    showDuration: number
  ): void {
    this.recordMetric({
      name: 'tooltip_accessibility',
      value: showDuration,
      timestamp: new Date(),
      metadata: {
        tooltipId,
        isKeyboardAccessible,
        isScreenReaderCompatible,
        accessibilityScore: (isKeyboardAccessible ? 0.5 : 0) + (isScreenReaderCompatible ? 0.5 : 0),
      },
    });

    if (!isKeyboardAccessible || !isScreenReaderCompatible) {
      this.createAlert({
        type: 'accessibility',
        message: `Tooltip accessibility issue: ${tooltipId} - Keyboard: ${isKeyboardAccessible}, Screen Reader: ${isScreenReaderCompatible}`,
        timestamp: new Date(),
        severity: 'medium',
      });
    }
  }

  /**
   * Monitor WebSocket fallback effectiveness
   */
  trackWebSocketFallback(
    connectionAttempts: number,
    fallbackToPolling: boolean,
    pollingInterval: number,
    dataFreshness: number
  ): void {
    this.recordMetric({
      name: 'websocket_fallback',
      value: dataFreshness,
      timestamp: new Date(),
      metadata: {
        connectionAttempts,
        fallbackToPolling,
        pollingInterval,
        effectiveness: fallbackToPolling ? dataFreshness / pollingInterval : 1,
      },
    });
  }

  /**
   * Get current performance summary
   */
  getPerformanceSummary(timeWindow: number = 300000): {
    averageAPIResponseTime: number;
    averageComponentRenderTime: number;
    errorRate: number;
    totalInteractions: number;
    memoryUsage: number;
    alerts: typeof this.alerts;
  } {
    const now = new Date();
    const windowStart = new Date(now.getTime() - timeWindow);
    
    const recentMetrics = this.metrics.filter(
      m => m.timestamp >= windowStart
    );

    const apiMetrics = recentMetrics.filter(m => m.name === 'api_response_time') as APIPerformanceMetric[];
    const componentMetrics = recentMetrics.filter(m => m.name === 'component_render_time') as ComponentPerformanceMetric[];
    const interactionMetrics = recentMetrics.filter(m => m.name === 'user_interaction');
    const errorMetrics = recentMetrics.filter(m => 'errorMessage' in m && m.errorMessage);

    return {
      averageAPIResponseTime: apiMetrics.length > 0 
        ? apiMetrics.reduce((sum, m) => sum + m.value, 0) / apiMetrics.length 
        : 0,
      averageComponentRenderTime: componentMetrics.length > 0
        ? componentMetrics.reduce((sum, m) => sum + m.renderTime, 0) / componentMetrics.length
        : 0,
      errorRate: recentMetrics.length > 0 ? (errorMetrics.length / recentMetrics.length) * 100 : 0,
      totalInteractions: interactionMetrics.length,
      memoryUsage: this.getMemoryUsage(),
      alerts: this.alerts.filter(a => a.timestamp >= windowStart),
    };
  }

  /**
   * Clear old metrics to prevent memory leaks
   */
  cleanupOldMetrics(maxAge: number = 3600000): void { // 1 hour
    const cutoffTime = new Date(Date.now() - maxAge);
    this.metrics = this.metrics.filter(m => m.timestamp >= cutoffTime);
    this.alerts = this.alerts.filter(a => a.timestamp >= cutoffTime);
  }

  private recordMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric);
    
    // Log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`📊 Performance: ${metric.name} - ${metric.value}ms`, metric.metadata);
    }
    
    // Auto-cleanup old metrics
    if (this.metrics.length > 1000) {
      this.cleanupOldMetrics();
    }
  }

  private createAlert(alert: typeof this.alerts[0]): void {
    this.alerts.push(alert);
    
    // Log alerts based on severity
    if (alert.severity === 'critical' || alert.severity === 'high') {
      console.error(`🚨 ${alert.type.toUpperCase()}: ${alert.message}`);
    } else if (alert.severity === 'medium') {
      console.warn(`⚠️ ${alert.type.toUpperCase()}: ${alert.message}`);
    } else {
      console.log(`ℹ️ ${alert.type.toUpperCase()}: ${alert.message}`);
    }
  }

  private getMemoryUsage(): number {
    if (typeof window !== 'undefined' && 'performance' in window && 'memory' in (window.performance as any)) {
      return (window.performance as any).memory.usedJSHeapSize;
    }
    return 0;
  }
}

export const performanceMonitor = new PerformanceMonitor();