/**
 * Quarterly System Integration Example
 * Complete demonstration of comprehensive error handling and monitoring
 * for 144 quarterly API calls
 * 
 * This file shows how all the quarterly components work together:
 * - QuarterlyErrorHandler: Error classification and recovery
 * - QuarterlyMonitor: Real-time monitoring and alerting  
 * - QuarterlySessionManager: Session management with persistence
 * - Enhanced error handling integration
 */

import { 
  quarterlyErrorHandler,
  QuarterlyContext,
  QuarterlyErrorType
} from './quarterly-error-handler';
import { 
  quarterlyMonitor,
  ProcessingStatus 
} from './quarterly-monitor';
import {
  quarterlySessionManager,
  SessionConfig,
  SessionStatus
} from './quarterly-session-manager';
import { externalApiClient } from './external-api-client';
import { errorHandler, ErrorCategory } from './error-handling';

/**
 * Complete Quarterly Processing System
 * Demonstrates the full 144 API call workflow with comprehensive error handling
 */
export class QuarterlyProcessingSystem {
  
  /**
   * Execute complete 144 quarterly migration with comprehensive monitoring
   */
  async executeCompleteQuarterlyMigration(
    startYear: number = 2007,
    endYear: number = 2025,
    tableName: 'satislar' | 'alislar' | 'both' = 'both',
    options: {
      dryRun?: boolean;
      skipKnownEmpty?: boolean;
      enableRollback?: boolean;
      maxConcurrentRequests?: number;
    } = {}
  ): Promise<{
    sessionId: string;
    success: boolean;
    summary: {
      totalQuarters: number;
      successful: number;
      failed: number;
      skipped: number;
      duration: number;
      errorRate: number;
    };
    errors: Array<{ quarter: string; error: string; retries: number }>;
  }> {
    const sessionId = `quarterly_migration_${Date.now()}`;
    
    console.log(`🚀 Starting Complete Quarterly Migration: ${sessionId}`);
    console.log(`📅 Year Range: ${startYear}-${endYear}`);
    console.log(`📊 Table(s): ${tableName}`);
    console.log(`🔧 Options:`, options);

    try {
      // Step 1: Create session configuration
      const sessionConfig: SessionConfig = {
        sessionId,
        tableName,
        startYear,
        endYear,
        skipKnownEmpty: options.skipKnownEmpty ?? true,
        maxConcurrentRequests: options.maxConcurrentRequests ?? 1,
        delayBetweenQuarters: 1000, // 1 second delay
        timeoutPerQuarter: 300000, // 5 minutes per quarter
        enableRollback: options.enableRollback ?? true,
        dryRun: options.dryRun ?? false
      };

      // Step 2: Create and validate session
      console.log(`📋 Creating session: ${sessionId}`);
      const sessionState = await quarterlySessionManager.createSession(sessionConfig);
      
      console.log(`✅ Session created successfully`, {
        totalQuarters: sessionState.totalQuarters,
        rollbackEnabled: !!sessionState.rollbackData
      });

      // Step 3: Pre-flight system checks
      console.log(`🔍 Performing pre-flight checks...`);
      const systemHealth = await quarterlyMonitor.getSystemHealth();
      
      if (systemHealth.overallStatus === 'CRITICAL') {
        throw new Error(`System health check failed: ${systemHealth.recommendations.join(', ')}`);
      }
      
      if (systemHealth.overallStatus === 'WARNING') {
        console.warn(`⚠️ System health warnings detected:`, systemHealth.recommendations);
      }

      // Step 4: Execute the session
      console.log(`▶️ Executing quarterly migration session...`);
      const startTime = Date.now();
      
      const result = await quarterlySessionManager.executeSession(sessionId);
      const duration = Date.now() - startTime;

      // Step 5: Collect final metrics and analysis
      const finalMetrics = quarterlyErrorHandler.getMetrics();
      const errorAnalysis = quarterlyErrorHandler.getErrorAnalysis();
      const performanceMetrics = quarterlyMonitor.getPerformanceMetrics();

      console.log(`🎉 Quarterly migration completed!`);
      console.log(`📊 Final Results:`, {
        status: result.finalStatus,
        successful: result.successful,
        failed: result.failed,
        skipped: result.skipped,
        duration: `${Math.round(duration / 1000)}s`,
        errorRate: `${finalMetrics.errorRate.toFixed(1)}%`
      });

      // Step 6: Generate comprehensive summary
      const summary = {
        totalQuarters: finalMetrics.totalQuarters,
        successful: result.successful,
        failed: result.failed,
        skipped: result.skipped,
        duration: Math.round(duration / 1000), // seconds
        errorRate: finalMetrics.errorRate
      };

      const errors = result.errors.map(error => ({
        quarter: `${error.context.year}Q${error.context.quarter}_${error.context.tableName}`,
        error: error.message,
        retries: error.context.attemptNumber - 1
      }));

      // Step 7: Generate final report
      this.generateFinalReport(sessionId, summary, errorAnalysis, performanceMetrics);

      return {
        sessionId,
        success: result.finalStatus === SessionStatus.COMPLETED,
        summary,
        errors
      };

    } catch (error) {
      console.error(`💥 Quarterly migration failed: ${sessionId}`, error);
      
      // Handle session-level failure
      const enhancedError = errorHandler.createEnhancedError(
        error as Error,
        {
          operation: 'quarterly_migration',
          component: 'quarterly_processing_system',
          sessionId,
          environment: process.env.NODE_ENV || 'development'
        },
        ErrorCategory.SESSION_ERROR
      );

      // Attempt recovery or cleanup
      try {
        await quarterlySessionManager.cancelSession(sessionId);
      } catch (cleanupError) {
        console.error(`❌ Failed to cleanup session: ${sessionId}`, cleanupError);
      }

      throw enhancedError;
    }
  }

  /**
   * Execute specific quarter with full error handling demonstration
   */
  async executeSingleQuarterWithErrorHandling(
    year: number,
    quarter: number,
    tableName: 'satislar' | 'alislar'
  ): Promise<{
    success: boolean;
    recordCount?: number;
    errorType?: QuarterlyErrorType;
    retries: number;
    processingTime: number;
  }> {
    const sessionId = `single_quarter_${Date.now()}`;
    const startTime = Date.now();
    
    const context: QuarterlyContext = {
      year,
      quarter,
      tableName,
      beginDate: `${year}-${(quarter * 3 - 2).toString().padStart(2, '0')}-01`,
      endDate: `${year}-${(quarter * 3).toString().padStart(2, '0')}-${quarter === 4 ? '31' : '30'}`,
      sessionId,
      attemptNumber: 1,
      totalQuarters: 1,
      processedQuarters: 0
    };

    console.log(`🎯 Executing single quarter: ${year}Q${quarter} ${tableName}`);
    
    // Create monitoring session
    const monitor = quarterlyMonitor.createSession(sessionId);
    quarterlyMonitor.startQuarterProcessing(sessionId, context);
    
    let retries = 0;
    let lastError: any;

    try {
      const maxRetries = 3;
      
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        context.attemptNumber = attempt;
        
        try {
          // Execute API call with comprehensive error handling
          const apiResult = await quarterlyErrorHandler.executeQuarterlyCall(
            async () => {
              if (tableName === 'satislar') {
                return await externalApiClient.getSatislar(context.beginDate, context.endDate);
              } else {
                return await externalApiClient.getAlislar(context.beginDate, context.endDate);
              }
            },
            context
          );

          if (apiResult.success && apiResult.data) {
            const recordCount = apiResult.data[tableName]?.length || 0;
            const processingTime = Date.now() - startTime;
            
            quarterlyMonitor.completeQuarterProcessing(sessionId, context, true);
            quarterlyMonitor.completeSession(sessionId, true);
            
            console.log(`✅ Single quarter completed successfully: ${recordCount} records in ${processingTime}ms`);
            
            return {
              success: true,
              recordCount,
              retries: retries,
              processingTime
            };
          } else if (apiResult.error) {
            lastError = apiResult.error;
            retries++;
            
            // Attempt error recovery
            const recoveryResult = await quarterlyErrorHandler.handleQuarterlyError(
              apiResult.error,
              context,
              apiResult.error.type
            );
            
            if (recoveryResult.success && recoveryResult.action === 'retry' && attempt < maxRetries) {
              console.log(`🔄 Retrying quarter after recovery: attempt ${attempt + 1}/${maxRetries}`);
              if (recoveryResult.delay) {
                await this.delay(recoveryResult.delay);
              }
              continue;
            } else if (recoveryResult.action === 'skip') {
              const processingTime = Date.now() - startTime;
              
              quarterlyMonitor.completeQuarterProcessing(sessionId, context, true);
              quarterlyMonitor.completeSession(sessionId, true);
              
              console.log(`⏭️ Quarter skipped: ${recoveryResult.message}`);
              
              return {
                success: true,
                recordCount: 0,
                retries: retries,
                processingTime
              };
            }
            
            break; // Exit retry loop if recovery failed
          }
          
        } catch (error) {
          lastError = error;
          retries++;
          
          console.error(`❌ Quarter execution failed (attempt ${attempt}/${maxRetries}):`, error);
          
          if (attempt === maxRetries) {
            break;
          }
          
          // Wait before retry
          const delay = 1000 * Math.pow(2, attempt - 1); // Exponential backoff
          await this.delay(delay);
        }
      }

      // All retries exhausted - quarter failed
      const processingTime = Date.now() - startTime;
      
      const quarterlyError = quarterlyErrorHandler.createQuarterlyError(
        lastError || new Error('Unknown quarter execution error'),
        context
      );
      
      quarterlyMonitor.completeQuarterProcessing(sessionId, context, false, quarterlyError.message);
      quarterlyMonitor.completeSession(sessionId, false);
      
      console.error(`💥 Single quarter failed after ${retries} retries`);
      
      return {
        success: false,
        errorType: quarterlyError.type,
        retries: retries,
        processingTime
      };

    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      quarterlyMonitor.completeQuarterProcessing(sessionId, context, false, String(error));
      quarterlyMonitor.completeSession(sessionId, false);
      
      console.error(`💥 Unexpected error in single quarter execution:`, error);
      
      throw error;
    }
  }

  /**
   * Demonstrate error pattern analysis and system health monitoring
   */
  async demonstrateMonitoringAndAlerting(): Promise<{
    systemHealth: any;
    performanceMetrics: any;
    errorAnalysis: any;
    alerts: any[];
  }> {
    console.log(`📊 Demonstrating Monitoring and Alerting System...`);

    // Get current system health
    const systemHealth = await quarterlyMonitor.getSystemHealth();
    console.log(`🏥 System Health:`, systemHealth);

    // Get performance metrics
    const performanceMetrics = quarterlyMonitor.getPerformanceMetrics();
    console.log(`📈 Performance Metrics:`, {
      currentSession: performanceMetrics.currentSession,
      reliabilityScore: performanceMetrics.historical.reliabilityScore
    });

    // Get error analysis
    const errorAnalysis = quarterlyErrorHandler.getErrorAnalysis();
    console.log(`🔍 Error Analysis:`, {
      totalErrors: Object.values(errorAnalysis.errorsByType).reduce((sum, count) => sum + count, 0),
      patterns: errorAnalysis.patterns.length,
      recentErrors: errorAnalysis.recentErrors.length
    });

    // Get recent alerts
    const alerts = quarterlyMonitor.getAlertHistory(24);
    console.log(`🚨 Recent Alerts (24h):`, alerts.length);

    return {
      systemHealth,
      performanceMetrics,
      errorAnalysis,
      alerts
    };
  }

  /**
   * Generate comprehensive final report
   */
  private generateFinalReport(
    sessionId: string,
    summary: any,
    errorAnalysis: any,
    performanceMetrics: any
  ): void {
    console.log(`\n📋 ========== QUARTERLY MIGRATION REPORT ==========`);
    console.log(`Session ID: ${sessionId}`);
    console.log(`Timestamp: ${new Date().toISOString()}`);
    console.log(`\n📊 EXECUTION SUMMARY:`);
    console.log(`  • Total Quarters: ${summary.totalQuarters}`);
    console.log(`  • Successful: ${summary.successful} (${((summary.successful / summary.totalQuarters) * 100).toFixed(1)}%)`);
    console.log(`  • Failed: ${summary.failed} (${((summary.failed / summary.totalQuarters) * 100).toFixed(1)}%)`);
    console.log(`  • Skipped: ${summary.skipped} (${((summary.skipped / summary.totalQuarters) * 100).toFixed(1)}%)`);
    console.log(`  • Duration: ${summary.duration}s`);
    console.log(`  • Error Rate: ${summary.errorRate.toFixed(1)}%`);
    
    console.log(`\n🔍 ERROR ANALYSIS:`);
    const totalErrors = Object.values(errorAnalysis.errorsByType).reduce((sum: number, count) => sum + (count as number), 0);
    console.log(`  • Total Errors: ${totalErrors}`);
    
    Object.entries(errorAnalysis.errorsByType).forEach(([type, count]) => {
      if (typeof count === 'number' && count > 0) {
        console.log(`  • ${type}: ${count}`);
      }
    });
    
    if (errorAnalysis.patterns.length > 0) {
      console.log(`\n🔮 ERROR PATTERNS:`);
      errorAnalysis.patterns.forEach((pattern: any, index: number) => {
        console.log(`  ${index + 1}. ${pattern.pattern} (${pattern.count} occurrences)`);
        console.log(`     Recommendation: ${pattern.recommendation}`);
      });
    }
    
    console.log(`\n⚡ PERFORMANCE:`);
    console.log(`  • Reliability Score: ${performanceMetrics.historical.reliabilityScore}%`);
    console.log(`  • Average Processing Speed: ${performanceMetrics.currentSession.processingSpeed.toFixed(2)} quarters/min`);
    console.log(`  • Memory Usage: ${performanceMetrics.realtime.memoryUsage}MB`);
    
    console.log(`\n========================================\n`);
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export main instance for use
export const quarterlyProcessingSystem = new QuarterlyProcessingSystem();

/**
 * Usage Examples:
 * 
 * // Complete migration
 * const result = await quarterlyProcessingSystem.executeCompleteQuarterlyMigration(
 *   2007, 2025, 'both', { dryRun: false, skipKnownEmpty: true }
 * );
 * 
 * // Single quarter test
 * const singleResult = await quarterlyProcessingSystem.executeSingleQuarterWithErrorHandling(
 *   2015, 3, 'satislar'
 * );
 * 
 * // System monitoring
 * const monitoring = await quarterlyProcessingSystem.demonstrateMonitoringAndAlerting();
 */

export default quarterlyProcessingSystem;