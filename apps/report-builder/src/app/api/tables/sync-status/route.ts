/**
 * Tables Sync Status API Route
 * GET /api/tables/sync-status
 * 
 * FEATURES:
 * - Table-specific sync status tracking
 * - Last sync timestamps and record counts
 * - Sync duration and error information
 * - Status categorization (SUCCESS, FAILED, STALE, etc.)
 */

import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';
import { withSecurity, APIKeyLevel, RequestSchemas, sanitizeQueryParams } from '@/lib/api-security';

async function handleSyncStatus(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    // Get and sanitize query parameters
    const { searchParams } = request.nextUrl;
    const rawParams = Object.fromEntries(searchParams.entries());
    const params = sanitizeQueryParams(rawParams);
    
    const tableNames = params.tables?.split(',').filter(Boolean);
    const detailed = params.detailed === 'true';

    console.log(`📊 Table sync status request:`, {
      tables: tableNames ? tableNames.join(', ') : 'all tables',
      detailed,
      requestId: request.headers.get('X-Request-ID')
    });

    // Get current table record counts for comparison
    const tableCountsQuery = `
      SELECT 
        'raw_stoklar' as table_name, COUNT(*) as current_count FROM raw_stoklar
      UNION ALL
      SELECT 'raw_cariler', COUNT(*) FROM raw_cariler
      UNION ALL  
      SELECT 'raw_envanter', COUNT(*) FROM raw_envanter
      UNION ALL
      SELECT 'raw_satislar', COUNT(*) FROM raw_satislar
      UNION ALL
      SELECT 'raw_alislar', COUNT(*) FROM raw_alislar
    `;

    const { rows: currentCounts } = await executeQuery<{
      table_name: string;
      current_count: number;
    }>(tableCountsQuery);

    // Get sync status from our tracking table
    let syncStatusQuery = `
      SELECT 
        table_name,
        last_successful_sync,
        last_sync_attempt,
        last_record_count,
        last_sync_duration,
        sync_type,
        last_error,
        last_success,
        consecutive_failures,
        metadata,
        status_category,
        seconds_since_last_sync
      FROM v_table_sync_status
    `;

    const queryParams: any[] = [];
    if (tableNames && tableNames.length > 0) {
      syncStatusQuery += ` WHERE table_name = ANY($1)`;
      queryParams.push(tableNames);
    }

    syncStatusQuery += ` ORDER BY (metadata->>'priority')::INTEGER`;

    const { rows: syncStatuses } = await executeQuery<{
      table_name: string;
      last_successful_sync: string | null;
      last_sync_attempt: string | null;
      last_record_count: number;
      last_sync_duration: number;
      sync_type: string;
      last_error: string | null;
      last_success: boolean;
      consecutive_failures: number;
      metadata: any;
      status_category: string;
      seconds_since_last_sync: number | null;
    }>(syncStatusQuery, queryParams);

    // Combine sync status with current counts
    const enrichedData = syncStatuses.map(status => {
      const currentCount = currentCounts.find(c => c.table_name === status.table_name);
      
      return {
        tableName: status.table_name,
        displayName: getTableDisplayName(status.table_name),
        description: status.metadata?.description || '',
        syncType: status.sync_type,
        
        // Current status
        status: status.status_category,
        lastSuccess: status.last_success,
        consecutiveFailures: status.consecutive_failures,
        
        // Timing information
        lastSuccessfulSync: status.last_successful_sync,
        lastSyncAttempt: status.last_sync_attempt,
        secondsSinceLastSync: status.seconds_since_last_sync,
        syncDuration: status.last_sync_duration,
        
        // Record information
        currentRecordCount: currentCount?.current_count || 0,
        lastSyncRecordCount: status.last_record_count,
        recordCountDelta: (currentCount?.current_count || 0) - status.last_record_count,
        
        // Error information
        lastError: status.last_error,
        
        // Metadata
        priority: status.metadata?.priority || 99,
        dateRange: status.metadata?.date_range,
      };
    });

    // Get dashboard summary stats
    const { rows: dashboardStats } = await executeQuery<{
      total_tables: number;
      successful_tables: number;
      failed_tables: number;
      never_synced_tables: number;
      average_sync_duration: number;
      oldest_successful_sync: string | null;
    }>('SELECT * FROM get_sync_dashboard_stats()');

    const stats = dashboardStats[0];

    // Check if sync is currently running
    const isRunningSync = await checkIfSyncRunning();

    const response = {
      success: true,
      data: {
        tables: enrichedData,
        summary: {
          totalTables: stats.total_tables,
          successfulTables: stats.successful_tables,
          failedTables: stats.failed_tables,
          neverSyncedTables: stats.never_synced_tables,
          averageSyncDuration: Math.round(stats.average_sync_duration || 0),
          oldestSuccessfulSync: stats.oldest_successful_sync,
          isRunningSync,
        },
        timestamp: new Date().toISOString(),
      },
    };

    const queryTime = Math.round(performance.now() - startTime);
    console.log(`📊 Table sync status response (${queryTime}ms):`, {
      tables: enrichedData.length,
      successful: stats.successful_tables,
      failed: stats.failed_tables,
      requestId: request.headers.get('X-Request-ID')
    });

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
        'X-Query-Time': queryTime.toString(),
        'X-Tables-Count': enrichedData.length.toString(),
        'X-Sync-Success-Rate': ((stats.successful_tables / stats.total_tables) * 100).toFixed(1),
      },
    });

  } catch (error: any) {
    const queryTime = Math.round(performance.now() - startTime);
    console.error(`❌ Table sync status error (${queryTime}ms):`, {
      error: error.message,
      requestId: request.headers.get('X-Request-ID')
    });

    return NextResponse.json({
      success: false,
      error: 'SYNC_STATUS_ERROR',
      message: 'Failed to get table sync status',
      details: error.message,
      timestamp: new Date().toISOString(),
      performance: {
        queryTime,
        failed: true
      }
    }, { 
      status: 500,
      headers: {
        'X-Query-Time': queryTime.toString(),
        'X-Error-Code': 'SYNC_STATUS_ERROR',
      }
    });
  }
}

// Apply security middleware
export const GET = withSecurity(handleSyncStatus, {
  requiresAuth: APIKeyLevel.READONLY,
  schema: RequestSchemas.syncStatus,
  rateLimit: { windowMs: 60 * 1000, maxRequests: 120 } // 120 requests per minute (for polling)
});

/**
 * Get display name for table
 */
function getTableDisplayName(tableName: string): string {
  const displayNames: Record<string, string> = {
    'raw_stoklar': 'Stoklar',
    'raw_cariler': 'Cariler', 
    'raw_envanter': 'Envanter',
    'raw_satislar': 'Satışlar',
    'raw_alislar': 'Alışlar',
  };
  
  return displayNames[tableName] || tableName;
}

/**
 * Check if sync is currently running
 */
async function checkIfSyncRunning(): Promise<boolean> {
  try {
    // Import sync service dynamically to avoid circular dependencies
    const { syncService } = await import('@/lib/sync-service');
    const progress = syncService.getCurrentProgress();
    return progress?.status === 'RUNNING';
  } catch (error) {
    console.warn('Could not check sync running status:', error);
    return false;
  }
}