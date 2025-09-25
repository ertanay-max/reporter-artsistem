/**
 * Table Sync History API Route
 * GET /api/sync/table-history/[tableName]
 * 
 * FEATURES:
 * - Table-specific sync history
 * - Filterable by date range and status
 * - Detailed operation logs per table
 */

import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface RouteParams {
  params: {
    tableName: string;
  };
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { tableName } = params;
    const { searchParams } = request.nextUrl;
    
    const days = parseInt(searchParams.get('days') || '7');
    const status = searchParams.get('status'); // 'SUCCESS', 'FAILED', etc.
    const limit = parseInt(searchParams.get('limit') || '20');

    console.log(`📊 Table sync history request for ${tableName}: ${days} days, status=${status}, limit=${limit}`);

    // Validate table name
    const validTables = ['raw_stoklar', 'raw_cariler', 'raw_envanter', 'raw_satislar', 'raw_alislar'];
    if (!validTables.includes(tableName)) {
      return NextResponse.json({
        success: false,
        error: 'INVALID_TABLE',
        message: `Table ${tableName} not found`,
        validTables,
      }, { status: 404 });
    }

    // Get sync logs that include this table
    let historyQuery = `
      SELECT 
        sl.id,
        sl."sessionId",
        sl.status,
        sl."startTime",
        sl."endTime", 
        sl.duration,
        sl."recordsProcessed",
        sl.statistics,
        sl."tableResults",
        sl.errors,
        sl.warnings,
        CASE 
          WHEN sl.status = 'COMPLETED' AND (sl.errors IS NULL OR array_length(sl.errors, 1) = 0) THEN 'SUCCESS'
          WHEN sl.status = 'FAILED' THEN 'FAILED'
          WHEN sl.status = 'RUNNING' THEN 'RUNNING'
          ELSE 'UNKNOWN'
        END as status_category
      FROM sync_logs sl
      WHERE sl."startTime" >= (CURRENT_TIMESTAMP - INTERVAL '${days} days')
        AND (
          sl."tableResults" @> '[{"tableName": "${tableName}"}]'
          OR sl."tableResults"::text LIKE '%"${tableName}"%'
        )
    `;

    const queryParams: any[] = [];

    if (status) {
      historyQuery += ` AND CASE 
        WHEN sl.status = 'COMPLETED' AND (sl.errors IS NULL OR array_length(sl.errors, 1) = 0) THEN 'SUCCESS'
        WHEN sl.status = 'FAILED' THEN 'FAILED'
        WHEN sl.status = 'RUNNING' THEN 'RUNNING'
        ELSE 'UNKNOWN'
      END = $${queryParams.length + 1}`;
      queryParams.push(status);
    }

    historyQuery += ` ORDER BY sl."startTime" DESC LIMIT $${queryParams.length + 1}`;
    queryParams.push(limit);

    const { rows: historyLogs } = await executeQuery<{
      id: string;
      sessionId: string;
      status: string;
      startTime: string;
      endTime: string | null;
      duration: number;
      recordsProcessed: number;
      statistics: any;
      tableResults: any[];
      errors: string[];
      warnings: string[];
      status_category: string;
    }>(historyQuery, queryParams);

    // Extract table-specific information from each log
    const tableSpecificHistory = historyLogs.map(log => {
      // Find this table's results in the log
      const tableResult = log.tableResults?.find((tr: any) => tr.tableName === tableName);
      
      return {
        sessionId: log.sessionId,
        timestamp: log.startTime,
        endTime: log.endTime,
        duration: log.duration,
        status: log.status_category,
        
        // Table-specific data
        recordsProcessed: tableResult?.recordsProcessed || 0,
        recordsInserted: tableResult?.recordsInserted || 0,
        recordsUpdated: tableResult?.recordsUpdated || 0,
        recordsDeleted: tableResult?.recordsDeleted || 0,
        operationType: tableResult?.operationType || 'UNKNOWN',
        tableDuration: tableResult?.duration || 0,
        
        // Errors specific to this table
        tableErrors: tableResult?.error ? [tableResult.error] : [],
        success: tableResult?.success || false,
        
        // Overall sync context
        totalTablesProcessed: log.statistics?.tablesProcessed || 0,
        totalRecordsProcessed: log.recordsProcessed || 0,
        overallErrors: log.errors || [],
        overallWarnings: log.warnings || [],
      };
    });

    // Get latest status for this specific table
    const { rows: currentStatus } = await executeQuery<{
      table_name: string;
      last_successful_sync: string | null;
      last_sync_attempt: string | null;
      last_record_count: number;
      last_success: boolean;
      consecutive_failures: number;
      status_category: string;
    }>(`
      SELECT 
        table_name,
        last_successful_sync,
        last_sync_attempt,
        last_record_count,
        last_success,
        consecutive_failures,
        status_category
      FROM v_table_sync_status 
      WHERE table_name = $1
    `, [tableName]);

    const status_info = currentStatus[0] || {
      table_name: tableName,
      last_successful_sync: null,
      last_sync_attempt: null,
      last_record_count: 0,
      last_success: false,
      consecutive_failures: 0,
      status_category: 'NEVER_SYNCED',
    };

    // Calculate some statistics
    const successfulSyncs = tableSpecificHistory.filter(h => h.success).length;
    const failedSyncs = tableSpecificHistory.filter(h => !h.success).length;
    const avgDuration = tableSpecificHistory.length > 0 
      ? tableSpecificHistory.reduce((sum, h) => sum + h.tableDuration, 0) / tableSpecificHistory.length 
      : 0;

    const response = {
      success: true,
      data: {
        tableName,
        displayName: getTableDisplayName(tableName),
        
        // Current status
        currentStatus: status_info.status_category,
        lastSuccessfulSync: status_info.last_successful_sync,
        lastSyncAttempt: status_info.last_sync_attempt,
        lastRecordCount: status_info.last_record_count,
        consecutiveFailures: status_info.consecutive_failures,
        
        // History
        history: tableSpecificHistory,
        
        // Statistics
        statistics: {
          totalSyncs: tableSpecificHistory.length,
          successfulSyncs,
          failedSyncs,
          successRate: tableSpecificHistory.length > 0 ? (successfulSyncs / tableSpecificHistory.length * 100) : 0,
          averageDuration: Math.round(avgDuration),
          daysRequested: days,
        },
        
        timestamp: new Date().toISOString(),
      },
    };

    console.log(`📊 Table history response for ${tableName}: ${tableSpecificHistory.length} entries, ${successfulSyncs} successful`);

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });

  } catch (error: any) {
    console.error(`❌ Table sync history error for ${params.tableName}:`, error);

    return NextResponse.json({
      success: false,
      error: 'INTERNAL_ERROR',
      message: `Failed to get sync history for table ${params.tableName}`,
      details: error.message,
    }, { status: 500 });
  }
}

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