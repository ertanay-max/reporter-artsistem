/**
 * Quarterly Monitor for Real-time Tracking
 * Comprehensive monitoring and alerting for 144 quarterly API calls
 * 
 * CRITICAL: Real-time monitoring with intelligent alerting and performance tracking
 */

import { quarterlyErrorHandler, QuarterlyMetrics, QuarterlyContext } from './quarterly-error-handler';
import { retryManager } from './retry-manager';
import { errorHandler } from './error-handling';

export interface QuarterlyMonitor {
  sessionId: string;
  currentQuarter?: string;        // "2015Q3"
  currentTable?: string;          // "satislar" | "alislar"
  processingStatus: ProcessingStatus;
  lastError?: string;
  consecutiveErrors: number;
  processingSpeed: number;       // quarters/minute
  memoryUsage: number;          // MB
  estimatedCompletion?: Date;
  startTime?: Date;
  lastUpdateTime: Date;
}

export enum ProcessingStatus {
  IDLE = 'IDLE',
  PROCESSING = 'PROCESSING',
  WAITING = 'WAITING',
  RETRYING = 'RETRYING',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED'
}

export interface AlertCondition {
  id: string;
  name: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  condition: (monitor: QuarterlyMonitor, metrics: QuarterlyMetrics) => boolean;
  cooldown: number; // milliseconds
  lastTriggered?: Date;
}

export interface SystemHealth {
  overallStatus: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  apiConnectivity: boolean;
  databaseConnectivity: boolean;
  memoryUsage: number;
  diskSpace: number;
  activeCircuitBreakers: number;
  errorRate: number;
  processingSpeed: number;
  recommendations: string[];
}

export interface PerformanceMetrics {
  currentSession: {
    quartersProcessed: number;
    quartersRemaining: number;
    progressPercentage: number;
    processingSpeed: number; // quarters/minute
    estimatedCompletion?: Date;
    averageResponseTime: number;
    errorRate: number;
  };
  historical: {
    totalSessions: number;
    averageSessionDuration: number;
    bestPerformanceSpeed: number;
    worstPerformanceSpeed: number;
    mostCommonErrors: Array<{ type: string; count: number }>;
    reliabilityScore: number; // 0-100
  };
  realtime: {
    memoryUsage: number;
    cpuUsage?: number;
    networkLatency: number;
    databaseResponseTime: number;
  };
}

/**
 * Quarterly Monitoring System with Real-time Tracking and Alerting
 */
export class QuarterlyMonitoringSystem {
  private monitors = new Map<string, QuarterlyMonitor>();
  private alertConditions: AlertCondition[] = [];
  private sessionHistory = new Map<string, QuarterlyMonitor[]>();
  private performanceHistory: PerformanceMetrics[] = [];
  private alertHistory: Array<{ condition: AlertCondition; triggeredAt: Date; monitor: QuarterlyMonitor }> = [];

  constructor() {
    this.initializeAlertConditions();
    this.startMonitoring();
  }

  /**
   * Create a new monitoring session
   */
  createSession(sessionId: string): QuarterlyMonitor {
    const monitor: QuarterlyMonitor = {
      sessionId,
      processingStatus: ProcessingStatus.IDLE,
      consecutiveErrors: 0,
      processingSpeed: 0,
      memoryUsage: this.getMemoryUsage(),
      lastUpdateTime: new Date()
    };

    this.monitors.set(sessionId, monitor);
    console.log(`📊 Created monitoring session: ${sessionId}`);
    
    return monitor;
  }

  /**
   * Update session status
   */
  updateSession(
    sessionId: string,
    updates: Partial<QuarterlyMonitor>
  ): QuarterlyMonitor | null {
    const monitor = this.monitors.get(sessionId);
    if (!monitor) {
      console.error(`❌ Monitor session not found: ${sessionId}`);
      return null;
    }

    // Update the monitor
    Object.assign(monitor, {
      ...updates,
      lastUpdateTime: new Date()
    });

    // Calculate processing speed if we have start time
    if (monitor.startTime && updates.processingStatus === ProcessingStatus.PROCESSING) {
      const elapsed = Date.now() - monitor.startTime.getTime();
      const metrics = quarterlyErrorHandler.getMetrics();
      if (elapsed > 0 && metrics.processedQuarters > 0) {
        monitor.processingSpeed = (metrics.processedQuarters * 60000) / elapsed; // quarters per minute
      }
    }

    // Estimate completion time
    if (monitor.processingSpeed > 0) {
      const metrics = quarterlyErrorHandler.getMetrics();
      const remainingQuarters = metrics.totalQuarters - metrics.processedQuarters;
      const remainingMinutes = remainingQuarters / monitor.processingSpeed;
      monitor.estimatedCompletion = new Date(Date.now() + remainingMinutes * 60000);
    }

    // Check alert conditions
    this.checkAlertConditions(monitor);

    // Store in history for this session
    const history = this.sessionHistory.get(sessionId) || [];
    history.push({ ...monitor });
    this.sessionHistory.set(sessionId, history);

    console.log(`📊 Updated monitor session: ${sessionId}`, {
      status: monitor.processingStatus,
      currentQuarter: monitor.currentQuarter,
      speed: monitor.processingSpeed?.toFixed(2),
      errors: monitor.consecutiveErrors
    });

    return monitor;
  }

  /**
   * Start processing a quarter
   */
  startQuarterProcessing(sessionId: string, context: QuarterlyContext): void {
    const quarter = `${context.year}Q${context.quarter}`;
    
    this.updateSession(sessionId, {
      processingStatus: ProcessingStatus.PROCESSING,
      currentQuarter: quarter,
      currentTable: context.tableName,
      startTime: new Date()
    });
  }

  /**
   * Complete processing a quarter
   */
  completeQuarterProcessing(
    sessionId: string,
    context: QuarterlyContext,
    success: boolean,
    error?: string
  ): void {
    const monitor = this.monitors.get(sessionId);
    if (!monitor) return;

    if (success) {
      this.updateSession(sessionId, {
        processingStatus: ProcessingStatus.PROCESSING,
        consecutiveErrors: 0,
        lastError: undefined
      });
    } else {
      this.updateSession(sessionId, {
        processingStatus: ProcessingStatus.RETRYING,
        consecutiveErrors: monitor.consecutiveErrors + 1,
        lastError: error
      });
    }
  }

  /**
   * Complete entire session
   */
  completeSession(sessionId: string, success: boolean): void {
    this.updateSession(sessionId, {
      processingStatus: success ? ProcessingStatus.COMPLETED : ProcessingStatus.FAILED,
      estimatedCompletion: undefined
    });

    console.log(`📊 Session completed: ${sessionId} (${success ? 'SUCCESS' : 'FAILED'})`);
  }

  /**
   * Get current session monitor
   */
  getSession(sessionId: string): QuarterlyMonitor | null {
    return this.monitors.get(sessionId) || null;
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): QuarterlyMonitor[] {
    return Array.from(this.monitors.values()).filter(
      monitor => ![ProcessingStatus.COMPLETED, ProcessingStatus.FAILED, ProcessingStatus.CANCELLED].includes(monitor.processingStatus)
    );
  }

  /**
   * Get system health status
   */
  async getSystemHealth(): Promise<SystemHealth> {
    const metrics = quarterlyErrorHandler.getMetrics();
    const retryStats = retryManager.getRetryStatistics();
    const activeSessions = this.getActiveSessions();
    
    // Check API connectivity
    const apiConnectivity = await this.checkApiConnectivity();
    
    // Check database connectivity
    const databaseConnectivity = await this.checkDatabaseConnectivity();
    
    // Get system resources
    const memoryUsage = this.getMemoryUsage();
    const diskSpace = await this.getDiskSpace();
    
    // Calculate overall status
    let overallStatus: 'HEALTHY' | 'WARNING' | 'CRITICAL' = 'HEALTHY';
    const recommendations: string[] = [];

    if (!apiConnectivity) {
      overallStatus = 'CRITICAL';
      recommendations.push('External API is not accessible - check network connectivity');
    }

    if (!databaseConnectivity) {
      overallStatus = 'CRITICAL';
      recommendations.push('Database connectivity issues detected');
    }

    if (metrics.errorRate > 15) {
      if (overallStatus !== 'CRITICAL') overallStatus = 'WARNING';
      recommendations.push(`High error rate detected: ${metrics.errorRate.toFixed(1)}%`);
    }

    if (retryStats.circuitBreakersTripped.length > 0) {
      if (overallStatus !== 'CRITICAL') overallStatus = 'WARNING';
      recommendations.push(`${retryStats.circuitBreakersTripped.length} circuit breakers are active`);
    }

    if (memoryUsage > 1024) { // 1GB
      if (overallStatus !== 'CRITICAL') overallStatus = 'WARNING';
      recommendations.push(`High memory usage: ${memoryUsage}MB`);
    }

    if (diskSpace < 1024) { // Less than 1GB free
      overallStatus = 'CRITICAL';
      recommendations.push(`Low disk space: ${diskSpace}MB free`);
    }

    // Check processing speed
    const avgSpeed = activeSessions.reduce((sum, session) => sum + (session.processingSpeed || 0), 0) / (activeSessions.length || 1);
    if (avgSpeed < 1 && activeSessions.length > 0) { // Less than 1 quarter per minute
      if (overallStatus !== 'CRITICAL') overallStatus = 'WARNING';
      recommendations.push(`Slow processing speed: ${avgSpeed.toFixed(2)} quarters/minute`);
    }

    if (overallStatus === 'HEALTHY') {
      recommendations.push('All systems operating normally');
    }

    return {
      overallStatus,
      apiConnectivity,
      databaseConnectivity,
      memoryUsage,
      diskSpace,
      activeCircuitBreakers: retryStats.circuitBreakersTripped.length,
      errorRate: metrics.errorRate,
      processingSpeed: avgSpeed,
      recommendations
    };
  }

  /**
   * Get detailed performance metrics
   */
  getPerformanceMetrics(): PerformanceMetrics {
    const metrics = quarterlyErrorHandler.getMetrics();
    const activeSessions = this.getActiveSessions();
    const currentSession = activeSessions[0]; // Assume single active session for now

    // Calculate current session metrics
    const currentSessionMetrics = {
      quartersProcessed: metrics.processedQuarters,
      quartersRemaining: metrics.totalQuarters - metrics.processedQuarters,
      progressPercentage: (metrics.processedQuarters / metrics.totalQuarters) * 100,
      processingSpeed: currentSession?.processingSpeed || 0,
      estimatedCompletion: currentSession?.estimatedCompletion,
      averageResponseTime: metrics.averageProcessingTime,
      errorRate: metrics.errorRate
    };

    // Calculate historical metrics
    const allSessions = Array.from(this.sessionHistory.values()).flat();
    const completedSessions = allSessions.filter(s => 
      s.processingStatus === ProcessingStatus.COMPLETED || s.processingStatus === ProcessingStatus.FAILED
    );

    const historicalMetrics = {
      totalSessions: this.sessionHistory.size,
      averageSessionDuration: this.calculateAverageSessionDuration(completedSessions),
      bestPerformanceSpeed: Math.max(...allSessions.map(s => s.processingSpeed || 0)),
      worstPerformanceSpeed: Math.min(...allSessions.filter(s => s.processingSpeed).map(s => s.processingSpeed || Infinity)),
      mostCommonErrors: this.getMostCommonErrors(),
      reliabilityScore: this.calculateReliabilityScore(metrics)
    };

    // Real-time metrics
    const realtimeMetrics = {
      memoryUsage: this.getMemoryUsage(),
      networkLatency: 0, // Could be measured with ping
      databaseResponseTime: 0 // Could be measured with test query
    };

    return {
      currentSession: currentSessionMetrics,
      historical: historicalMetrics,
      realtime: realtimeMetrics
    };
  }

  /**
   * Get alert history
   */
  getAlertHistory(hours: number = 24): Array<{ condition: AlertCondition; triggeredAt: Date; monitor: QuarterlyMonitor }> {
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);
    return this.alertHistory.filter(alert => alert.triggeredAt >= cutoff);
  }

  private initializeAlertConditions(): void {
    this.alertConditions = [
      {
        id: 'consecutive_errors',
        name: 'Consecutive Errors',
        description: '5+ consecutive quarter failures',
        severity: 'HIGH',
        cooldown: 300000, // 5 minutes
        condition: (monitor, metrics) => monitor.consecutiveErrors >= 5
      },
      {
        id: 'slow_processing',
        name: 'Slow Processing Speed',
        description: 'Processing speed < 1 quarter/minute',
        severity: 'MEDIUM',
        cooldown: 600000, // 10 minutes
        condition: (monitor, metrics) => monitor.processingSpeed < 1 && monitor.processingSpeed > 0
      },
      {
        id: 'high_memory',
        name: 'High Memory Usage',
        description: 'Memory usage > 1GB',
        severity: 'HIGH',
        cooldown: 300000, // 5 minutes
        condition: (monitor, metrics) => monitor.memoryUsage > 1024
      },
      {
        id: 'high_error_rate',
        name: 'High Error Rate',
        description: 'Total error rate > 15%',
        severity: 'MEDIUM',
        cooldown: 600000, // 10 minutes
        condition: (monitor, metrics) => metrics.errorRate > 15
      },
      {
        id: 'circuit_breaker',
        name: 'Circuit Breaker Active',
        description: 'Circuit breaker activation',
        severity: 'CRITICAL',
        cooldown: 180000, // 3 minutes
        condition: (monitor, metrics) => metrics.circuitBreakerTrips > 0
      },
      {
        id: 'api_timeout',
        name: 'API Response Time',
        description: 'API response time > 30 seconds',
        severity: 'HIGH',
        cooldown: 300000, // 5 minutes
        condition: (monitor, metrics) => metrics.averageProcessingTime > 30000
      }
    ];
  }

  private checkAlertConditions(monitor: QuarterlyMonitor): void {
    const metrics = quarterlyErrorHandler.getMetrics();
    const now = new Date();

    this.alertConditions.forEach(condition => {
      // Check cooldown period
      if (condition.lastTriggered && 
          now.getTime() - condition.lastTriggered.getTime() < condition.cooldown) {
        return;
      }

      // Check if condition is met
      if (condition.condition(monitor, metrics)) {
        // Trigger alert
        this.triggerAlert(condition, monitor);
        condition.lastTriggered = now;
      }
    });
  }

  private triggerAlert(condition: AlertCondition, monitor: QuarterlyMonitor): void {
    const alertEntry = {
      condition,
      triggeredAt: new Date(),
      monitor: { ...monitor }
    };

    this.alertHistory.push(alertEntry);

    // Log the alert
    const severityIcon = {
      LOW: 'ℹ️',
      MEDIUM: '⚠️',
      HIGH: '❌',
      CRITICAL: '🚨'
    }[condition.severity];

    console.log(`${severityIcon} ALERT [${condition.severity}]: ${condition.name}`, {
      description: condition.description,
      sessionId: monitor.sessionId,
      currentQuarter: monitor.currentQuarter,
      processingStatus: monitor.processingStatus,
      consecutiveErrors: monitor.consecutiveErrors,
      processingSpeed: monitor.processingSpeed
    });

    // Keep alert history manageable (last 1000 alerts)
    if (this.alertHistory.length > 1000) {
      this.alertHistory = this.alertHistory.slice(-1000);
    }
  }

  private startMonitoring(): void {
    // Start background monitoring loop
    setInterval(() => {
      this.performPeriodicChecks();
    }, 30000); // Check every 30 seconds

    console.log('📊 Quarterly monitoring system started');
  }

  private performPeriodicChecks(): void {
    // Update memory usage for all active sessions
    const memoryUsage = this.getMemoryUsage();
    
    this.getActiveSessions().forEach(monitor => {
      this.updateSession(monitor.sessionId, {
        memoryUsage
      });
    });

    // Cleanup old sessions and alerts
    this.cleanupOldData();
  }

  private cleanupOldData(): void {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago

    // Remove old completed/failed sessions from active monitoring
    const toRemove: string[] = [];
    this.monitors.forEach((monitor, sessionId) => {
      if ((monitor.processingStatus === ProcessingStatus.COMPLETED || 
           monitor.processingStatus === ProcessingStatus.FAILED) &&
          monitor.lastUpdateTime < cutoff) {
        toRemove.push(sessionId);
      }
    });

    toRemove.forEach(sessionId => {
      this.monitors.delete(sessionId);
      console.log(`🧹 Cleaned up old session: ${sessionId}`);
    });

    // Clean up old alert history
    const beforeCount = this.alertHistory.length;
    this.alertHistory = this.alertHistory.filter(alert => alert.triggeredAt >= cutoff);
    if (beforeCount !== this.alertHistory.length) {
      console.log(`🧹 Cleaned up ${beforeCount - this.alertHistory.length} old alerts`);
    }
  }

  private async checkApiConnectivity(): Promise<boolean> {
    try {
      // Quick connectivity test using external API client
      const { externalApiClient } = await import('./external-api-client');
      return await externalApiClient.testConnection();
    } catch (error) {
      console.error('API connectivity check failed:', error);
      return false;
    }
  }

  private async checkDatabaseConnectivity(): Promise<boolean> {
    try {
      // Simple database connectivity test
      // This would be implemented based on your database client
      // For now, assume it's working unless we can't import db modules
      return true;
    } catch (error) {
      console.error('Database connectivity check failed:', error);
      return false;
    }
  }

  private getMemoryUsage(): number {
    try {
      if (typeof process !== 'undefined' && process.memoryUsage) {
        const usage = process.memoryUsage();
        return Math.round(usage.heapUsed / 1024 / 1024); // MB
      }
    } catch (error) {
      console.warn('Unable to get memory usage:', error);
    }
    return 0;
  }

  private async getDiskSpace(): Promise<number> {
    try {
      // This would typically use fs.statSync or a disk usage library
      // For now, return a default value
      return 10000; // 10GB (mock value)
    } catch (error) {
      console.warn('Unable to get disk space:', error);
      return 0;
    }
  }

  private calculateAverageSessionDuration(sessions: QuarterlyMonitor[]): number {
    if (sessions.length === 0) return 0;
    
    const durations = sessions
      .filter(s => s.startTime)
      .map(s => s.lastUpdateTime.getTime() - s.startTime!.getTime());
    
    if (durations.length === 0) return 0;
    
    return durations.reduce((sum, duration) => sum + duration, 0) / durations.length;
  }

  private getMostCommonErrors(): Array<{ type: string; count: number }> {
    const errorAnalysis = quarterlyErrorHandler.getErrorAnalysis();
    
    return Object.entries(errorAnalysis.errorsByType)
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }

  private calculateReliabilityScore(metrics: QuarterlyMetrics): number {
    if (metrics.processedQuarters === 0) return 100;
    
    const successRate = (metrics.successfulQuarters / metrics.processedQuarters) * 100;
    const emptyDataBonus = (metrics.emptyQuarters / metrics.processedQuarters) * 50; // Empty data is acceptable
    const retryPenalty = (metrics.retryCount / metrics.processedQuarters) * 5; // Each retry reduces score slightly
    
    const score = Math.max(0, Math.min(100, successRate + emptyDataBonus - retryPenalty));
    return Math.round(score);
  }
}

// Global quarterly monitoring instance
export const quarterlyMonitor = new QuarterlyMonitoringSystem();

export default quarterlyMonitor;