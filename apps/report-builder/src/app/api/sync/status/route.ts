/**
 * Sync Status API Route
 * GET /api/sync/status
 * 
 * FEATURES:
 * - Current sync progress information
 * - Real-time status without WebSocket
 * - Connection statistics
 * - Detailed progress breakdown
 */

import { NextRequest, NextResponse } from 'next/server';
import { syncService, SyncStatus } from '@/lib/sync-service';
import { websocketManager } from '@/lib/websocket-manager';
import { externalApiClient } from '@/lib/external-api-client';

export async function GET(request: NextRequest) {
  try {
    console.log('📊 Sync status request received');

    // Get current sync progress
    const currentProgress = syncService.getCurrentProgress();
    
    // Get WebSocket connection statistics
    const wsStats = websocketManager.getConnectionStats();
    
    // Get external API backoff status
    const apiBackoffStatus = externalApiClient.getBackoffStatus();

    // Base response structure
    const response = {
      timestamp: new Date().toISOString(),
      websocketStats: {
        totalConnected: wsStats.totalConnected,
        subscribedToSync: wsStats.subscribedToSync,
        serverAvailable: true,
      },
      externalApi: {
        backoffStatus: apiBackoffStatus,
        endpoint: 'http://10.12.15.4:8098/api',
        lastConnectionTest: null as Date | null,
      },
      sync: null as any,
    };

    // Add current sync information if available
    if (currentProgress) {
      const duration = currentProgress.endTime ? 
        currentProgress.endTime.getTime() - currentProgress.startTime.getTime() :
        Date.now() - currentProgress.startTime.getTime();

      response.sync = {
        sessionId: currentProgress.sessionId,
        status: currentProgress.status,
        stage: currentProgress.stage,
        
        // Timing information
        startTime: currentProgress.startTime,
        endTime: currentProgress.endTime,
        duration: duration,
        estimatedTimeRemaining: estimateTimeRemaining(currentProgress, duration),
        
        // Progress information
        currentTable: currentProgress.currentTable,
        totalTables: currentProgress.totalTables,
        completedTables: currentProgress.completedTables,
        
        // Detailed progress
        currentTableProgress: currentProgress.currentTableProgress,
        overallProgress: currentProgress.overallProgress,
        
        // Statistics
        statistics: currentProgress.statistics,
        
        // Issues
        errors: currentProgress.errors,
        warnings: currentProgress.warnings,
        
        // Formatted display values for UI
        display: {
          statusText: formatStatusText(currentProgress.status),
          stageText: formatStageText(currentProgress.stage),
          progressText: `${currentProgress.overallProgress.processed.toLocaleString('tr-TR')} / ${currentProgress.overallProgress.total.toLocaleString('tr-TR')} kayıt`,
          percentageText: `${currentProgress.overallProgress.percentage}%`,
          durationText: formatDuration(duration),
          currentTableText: currentProgress.currentTable ? 
            `${currentProgress.currentTable} (${currentProgress.currentTableProgress.processed}/${currentProgress.currentTableProgress.total})` :
            'Hazırlanıyor...',
        }
      };
    } else {
      response.sync = {
        status: SyncStatus.IDLE,
        message: 'No sync operation currently running',
        lastSyncTime: null, // This could be retrieved from sync history
        nextAutoSyncTime: null, // If auto-sync is enabled
        display: {
          statusText: 'Beklemede',
          stageText: 'Hazır',
          progressText: 'Sync işlemi başlatılmamış',
        }
      };
    }

    // Test external API connectivity if requested
    const testApi = request.nextUrl.searchParams.get('testApi') === 'true';
    if (testApi && !apiBackoffStatus.inBackoff) {
      try {
        const apiConnected = await externalApiClient.testConnection();
        response.externalApi.lastConnectionTest = new Date();
        console.log(`🔍 API connectivity test: ${apiConnected ? 'SUCCESS' : 'FAILED'}`);
      } catch (error) {
        console.warn('⚠️ API connectivity test failed:', error);
      }
    }

    console.log(`📊 Status response: ${response.sync?.status || 'IDLE'} - ${wsStats.subscribedToSync} WebSocket subscribers`);

    return NextResponse.json({
      success: true,
      data: response,
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Sync-Status': response.sync?.status || 'IDLE',
        'X-WebSocket-Subscribers': wsStats.subscribedToSync.toString(),
      }
    });

  } catch (error) {
    console.error('❌ Sync status API error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'INTERNAL_ERROR',
      message: 'Failed to retrieve sync status',
      details: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    }, { status: 500 });
  }
}

/**
 * Estimate remaining time based on current progress
 */
function estimateTimeRemaining(progress: any, currentDuration: number): string | null {
  if (progress.status !== SyncStatus.RUNNING) return null;
  if (progress.overallProgress.percentage <= 0) return null;
  
  const estimatedTotal = (currentDuration / progress.overallProgress.percentage) * 100;
  const remaining = estimatedTotal - currentDuration;
  
  if (remaining <= 0) return 'Completing...';
  
  return formatDuration(remaining);
}

/**
 * Format status for display
 */
function formatStatusText(status: SyncStatus): string {
  switch (status) {
    case SyncStatus.IDLE: return 'Beklemede';
    case SyncStatus.RUNNING: return 'Çalışıyor';
    case SyncStatus.COMPLETED: return 'Tamamlandı';
    case SyncStatus.FAILED: return 'Başarısız';
    case SyncStatus.ROLLING_BACK: return 'Geri Alınıyor';
    case SyncStatus.ROLLED_BACK: return 'Geri Alındı';
    default: return status;
  }
}

/**
 * Format stage for display
 */
function formatStageText(stage: string): string {
  const stageMap: Record<string, string> = {
    'STARTING': 'Başlatılıyor',
    'FETCHING_DATA': 'Veriler Alınıyor',
    'PROCESSING_TABLE': 'Tablo İşleniyor',
    'COMPLETING': 'Tamamlanıyor',
    'FAILED': 'Başarısız',
  };
  
  return stageMap[stage] || stage;
}

/**
 * Format duration in human-readable format
 */
function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  
  if (hours > 0) {
    return `${hours}sa ${minutes % 60}dk`;
  } else if (minutes > 0) {
    return `${minutes}dk ${seconds % 60}sn`;
  } else {
    return `${seconds}sn`;
  }
}

// Health check endpoint
export async function HEAD(request: NextRequest) {
  try {
    const currentProgress = syncService.getCurrentProgress();
    const isHealthy = !currentProgress || currentProgress.status !== SyncStatus.FAILED;
    
    return new NextResponse(null, {
      status: isHealthy ? 200 : 503,
      headers: {
        'X-Health': isHealthy ? 'healthy' : 'unhealthy',
        'X-Sync-Status': currentProgress?.status || 'IDLE',
      }
    });
  } catch (error) {
    return new NextResponse(null, { status: 503 });
  }
}