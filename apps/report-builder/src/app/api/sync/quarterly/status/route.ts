/**
 * Quarterly Migration Status API Route
 * GET /api/sync/quarterly/status
 * 
 * Real-time status monitoring for quarterly migration
 * - Current progress and processing speed
 * - Detailed quarter-by-quarter status
 * - Error tracking and empty data reports
 * - Performance metrics and ETA calculations
 */

import { NextRequest, NextResponse } from 'next/server';

async function handleQuarterlyStatus(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    const requestId = request.headers.get('X-Request-ID') || `req_${Date.now()}`;
    
    console.log(`📊 Quarterly status request:`, {
      requestId,
      timestamp: new Date().toISOString()
    });

    // Import quarterly error handler
    const { quarterlyErrorHandler } = await import('@/lib/quarterly-error-handler');
    
    // Get comprehensive status
    const status = await quarterlyErrorHandler.getStatus();
    const progress = await quarterlyErrorHandler.getProgress();
    const performanceMetrics = await quarterlyErrorHandler.getPerformanceMetrics();
    
    // Calculate additional metrics
    const completionRate = status.totalQuarters > 0 ? 
      (status.completedQuarters / status.totalQuarters) * 100 : 0;
    
    const processingSpeed = performanceMetrics.averageQuarterProcessingTime > 0 ?
      60000 / performanceMetrics.averageQuarterProcessingTime : 0; // quarters per minute
    
    const remainingQuarters = status.totalQuarters - status.completedQuarters;
    const estimatedCompletionTime = processingSpeed > 0 && remainingQuarters > 0 ?
      new Date(Date.now() + (remainingQuarters / processingSpeed) * 60000) : null;

    // Get recent activity
    const recentErrors = progress.failedQuarters.slice(-5); // Last 5 failures
    const recentEmpty = progress.emptyQuarters.slice(-10); // Last 10 empty quarters
    
    // Performance assessment
    const performanceGrade = getPerformanceGrade(completionRate, performanceMetrics.errorRate);
    
    const processingTime = Math.round(performance.now() - startTime);
    
    return NextResponse.json({
      success: true,
      migration: {
        sessionId: status.sessionId,
        status: status.status,
        isRunning: status.isRunning,
        isPaused: status.isPaused,
        startTime: status.startTime,
        lastUpdateTime: status.lastUpdateTime,
        currentQuarter: status.currentQuarter,
        currentTable: status.currentTable,
      },
      progress: {
        completedQuarters: status.completedQuarters,
        totalQuarters: status.totalQuarters,
        completionRate: Math.round(completionRate * 100) / 100,
        remainingQuarters,
        currentPhase: getCurrentPhase(status.completedQuarters, status.totalQuarters),
      },
      performance: {
        processingSpeed: Math.round(processingSpeed * 100) / 100, // quarters per minute
        averageQuarterTime: performanceMetrics.averageQuarterProcessingTime,
        averageResponseTime: performanceMetrics.averageResponseTime,
        errorRate: performanceMetrics.errorRate,
        successRate: 100 - performanceMetrics.errorRate,
        grade: performanceGrade,
        estimatedCompletion: estimatedCompletionTime?.toISOString() || null,
      },
      data: {
        emptyQuarters: {
          count: progress.emptyQuarters.length,
          percentage: status.totalQuarters > 0 ? 
            Math.round((progress.emptyQuarters.length / status.totalQuarters) * 100) : 0,
          recent: recentEmpty.map(eq => ({
            quarter: `${eq.year}Q${eq.quarter}`,
            table: eq.tableName,
            recordCount: eq.recordCount,
            timestamp: eq.timestamp
          }))
        },
        failedQuarters: {
          count: progress.failedQuarters.length,
          percentage: status.totalQuarters > 0 ? 
            Math.round((progress.failedQuarters.length / status.totalQuarters) * 100) : 0,
          recent: recentErrors.map(fq => ({
            quarter: `${fq.year}Q${fq.quarter}`,
            table: fq.tableName,
            error: fq.error,
            retryCount: fq.retryCount || 0,
            timestamp: fq.timestamp
          }))
        },
        successfulQuarters: {
          count: status.completedQuarters - progress.emptyQuarters.length - progress.failedQuarters.length,
          percentage: status.totalQuarters > 0 ? 
            Math.round(((status.completedQuarters - progress.emptyQuarters.length - progress.failedQuarters.length) / status.totalQuarters) * 100) : 0
        }
      },
      yearBreakdown: generateYearBreakdown(progress),
      tableComparison: generateTableComparison(progress),
      apiHealth: {
        lastSuccessfulCall: performanceMetrics.lastSuccessfulCall,
        consecutiveFailures: performanceMetrics.consecutiveFailures,
        averageResponseTime: performanceMetrics.averageResponseTime,
        isHealthy: performanceMetrics.consecutiveFailures < 3 && performanceMetrics.averageResponseTime < 5000
      },
      debug: {
        processingTime,
        requestId,
        timestamp: new Date().toISOString()
      }
    }, {
      headers: {
        'X-Processing-Time': processingTime.toString(),
        'X-Request-ID': requestId,
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Migration-Status': status.status,
        'X-Completion-Rate': completionRate.toString(),
      }
    });

  } catch (error) {
    const processingTime = Math.round(performance.now() - startTime);
    const requestId = request.headers.get('X-Request-ID');
    
    console.error(`❌ Quarterly status API error (${processingTime}ms):`, {
      error: error instanceof Error ? error.message : String(error),
      requestId
    });
    
    return NextResponse.json({
      success: false,
      error: 'STATUS_FETCH_ERROR',
      message: 'Failed to fetch quarterly migration status',
      details: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
      performance: {
        processingTime,
        failed: true
      }
    }, { 
      status: 500,
      headers: {
        'X-Processing-Time': processingTime.toString(),
        'X-Error-Code': 'STATUS_FETCH_ERROR',
      }
    });
  }
}

/**
 * Get performance grade based on completion rate and error rate
 */
function getPerformanceGrade(completionRate: number, errorRate: number) {
  if (completionRate >= 95 && errorRate <= 2) return { grade: 'A+', color: 'success' };
  if (completionRate >= 90 && errorRate <= 5) return { grade: 'A', color: 'success' };
  if (completionRate >= 80 && errorRate <= 10) return { grade: 'B', color: 'warning' };
  if (completionRate >= 70 && errorRate <= 15) return { grade: 'C', color: 'warning' };
  return { grade: 'D', color: 'error' };
}

/**
 * Determine current processing phase
 */
function getCurrentPhase(completed: number, total: number) {
  const percentage = (completed / total) * 100;
  if (percentage < 25) return 'initialization';
  if (percentage < 50) return 'early_years';
  if (percentage < 75) return 'middle_years';
  if (percentage < 95) return 'recent_years';
  return 'finalization';
}

/**
 * Generate year-by-year breakdown
 */
function generateYearBreakdown(progress: any) {
  const yearStats = new Map();
  
  // Process empty quarters
  progress.emptyQuarters.forEach((eq: any) => {
    if (!yearStats.has(eq.year)) {
      yearStats.set(eq.year, { year: eq.year, empty: 0, failed: 0, completed: 0 });
    }
    yearStats.get(eq.year).empty++;
  });
  
  // Process failed quarters
  progress.failedQuarters.forEach((fq: any) => {
    if (!yearStats.has(fq.year)) {
      yearStats.set(fq.year, { year: fq.year, empty: 0, failed: 0, completed: 0 });
    }
    yearStats.get(fq.year).failed++;
  });
  
  return Array.from(yearStats.values()).sort((a: any, b: any) => a.year - b.year);
}

/**
 * Generate table comparison stats
 */
function generateTableComparison(progress: any) {
  const tableStats = {
    satislar: { empty: 0, failed: 0, completed: 0 },
    alislar: { empty: 0, failed: 0, completed: 0 }
  };
  
  progress.emptyQuarters.forEach((eq: any) => {
    if (tableStats[eq.tableName as keyof typeof tableStats]) {
      tableStats[eq.tableName as keyof typeof tableStats].empty++;
    }
  });
  
  progress.failedQuarters.forEach((fq: any) => {
    if (tableStats[fq.tableName as keyof typeof tableStats]) {
      tableStats[fq.tableName as keyof typeof tableStats].failed++;
    }
  });
  
  return tableStats;
}

export const GET = handleQuarterlyStatus;

// Method not allowed for other HTTP methods
export async function POST() {
  return NextResponse.json({
    error: 'METHOD_NOT_ALLOWED',
    message: 'Use GET to fetch quarterly migration status',
    availableEndpoints: {
      'GET /api/sync/quarterly/status': 'Get quarterly migration status',
      'POST /api/sync/quarterly/start': 'Start quarterly migration',
      'POST /api/sync/quarterly/pause': 'Pause quarterly migration',
      'POST /api/sync/quarterly/resume': 'Resume quarterly migration',
    }
  }, { status: 405 });
}

export async function PUT() { return POST(); }
export async function DELETE() { return POST(); }
export async function PATCH() { return POST(); }