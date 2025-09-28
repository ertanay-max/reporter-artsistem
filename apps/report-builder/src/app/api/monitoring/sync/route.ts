/**
 * Sync Metrics Monitoring API
 * Provides detailed sync operation analytics and trends
 */

import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, APIKeyLevel } from '@/lib/api-security';
import { apiLogger } from '@/lib/api-logger';
import { withErrorHandling } from '@/lib/error-handling';
import { syncService } from '@/lib/sync-service';

async function handleSyncMetrics(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    apiLogger.logInfo(context, 'Sync metrics requested');
    
    // Get current sync status
    const currentProgress = syncService.getCurrentProgress();
    
    // Since getSyncHistory is not available, use empty array for now
    // This would need database integration to get historical data
    const syncHistory: any[] = [];
    
    // Calculate sync metrics
    const completedSyncs = syncHistory.filter(sync => sync.success).length;
    const failedSyncs = syncHistory.filter(sync => !sync.success).length;
    
    const syncDurations = syncHistory
      .filter(sync => sync.duration)
      .map(sync => sync.duration);
    
    const averageSyncDuration = syncDurations.length > 0 
      ? syncDurations.reduce((sum, duration) => sum + duration, 0) / syncDurations.length
      : 0;
    
    const totalRecordsProcessed = syncHistory
      .reduce((sum, sync) => sum + (sync.records_inserted || 0), 0);
    
    const totalTablesProcessed = syncHistory
      .reduce((sum, sync) => sum + (sync.tables_processed || 0), 0);
    
    // Get recent sync operations from logs
    const recentSyncLogs = apiLogger.getRecentLogs(60, undefined, '/api/sync')
      .filter(log => log.metadata?.phase === 'sync_operation');
    
    // Last successful sync
    const lastSuccessfulSync = syncHistory
      .filter(sync => sync.success)
      .sort((a, b) => new Date(b.end_time).getTime() - new Date(a.end_time).getTime())[0];
    
    const syncMetrics = {
      currentStatus: currentProgress?.status || 'IDLE',
      lastSyncTime: lastSuccessfulSync?.end_time,
      completedSyncs,
      failedSyncs,
      averageSyncDuration,
      tablesProcessed: totalTablesProcessed,
      recordsProcessed: totalRecordsProcessed,
      currentProgress: currentProgress ? {
        sessionId: currentProgress.sessionId,
        stage: currentProgress.stage,
        currentTable: currentProgress.currentTable,
        overallProgress: currentProgress.overallProgress,
        startTime: currentProgress.startTime,
        errors: currentProgress.errors,
        warnings: currentProgress.warnings
      } : null,
      recentOperations: recentSyncLogs.slice(0, 10).map(log => ({
        timestamp: log.timestamp,
        operation: log.metadata?.operation,
        tableName: log.metadata?.tableName,
        recordsAffected: log.metadata?.recordsAffected,
        duration: log.performance?.duration
      })),
      trends: {
        successRate: completedSyncs + failedSyncs > 0 
          ? (completedSyncs / (completedSyncs + failedSyncs)) * 100 
          : 100,
        avgDurationTrend: calculateTrend(syncHistory, 'duration'),
        volumeTrend: calculateTrend(syncHistory, 'records_inserted')
      }
    };
    
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logInfo(context, `Sync metrics completed`, {
      currentStatus: syncMetrics.currentStatus,
      completedSyncs,
      failedSyncs,
      responseTime
    });

    return NextResponse.json({
      success: true,
      data: syncMetrics,
      performance: {
        responseTime
      }
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Response-Time': responseTime.toString()
      }
    });

  } catch (error) {
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logError(context, error as Error, 500, {
      syncMetrics: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      error: 'SYNC_METRICS_ERROR',
      message: 'Failed to retrieve sync metrics',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { 
      status: 500,
      headers: {
        'X-Error-Code': 'SYNC_METRICS_ERROR',
        'X-Response-Time': responseTime.toString()
      }
    });
  }
}

/**
 * Calculate trend for a specific metric
 */
function calculateTrend(history: any[], field: string): {
  direction: 'increasing' | 'decreasing' | 'stable';
  changePercent: number;
} {
  if (history.length < 2) {
    return { direction: 'stable', changePercent: 0 };
  }
  
  const recent = history.slice(0, Math.ceil(history.length / 2));
  const older = history.slice(Math.ceil(history.length / 2));
  
  const recentAvg = recent.reduce((sum, item) => sum + (item[field] || 0), 0) / recent.length;
  const olderAvg = older.reduce((sum, item) => sum + (item[field] || 0), 0) / older.length;
  
  if (olderAvg === 0) {
    return { direction: 'stable', changePercent: 0 };
  }
  
  const changePercent = ((recentAvg - olderAvg) / olderAvg) * 100;
  
  return {
    direction: changePercent > 5 ? 'increasing' : changePercent < -5 ? 'decreasing' : 'stable',
    changePercent
  };
}

export const GET = withSecurity(
  withErrorHandling(handleSyncMetrics, 'sync_metrics', 'monitoring'),
  {
    requiresAuth: APIKeyLevel.READONLY,
    rateLimit: { windowMs: 60 * 1000, maxRequests: 30 } // 30 requests per minute
  }
);