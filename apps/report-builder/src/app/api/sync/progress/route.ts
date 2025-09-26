/**
 * Sync Progress API Route
 * GET /api/sync/progress
 * 
 * Provides real-time progress updates for sync operations
 * Used by frontend components for progress tracking
 */

import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

export async function GET(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    const { searchParams } = request.nextUrl;
    const table = searchParams.get('table');
    
    console.log(`📊 Progress request for table: ${table}`);
    
    // Get current sync operation status
    let progressQuery = `
      SELECT 
        table_name,
        status,
        started_at,
        completed_at,
        last_record_count,
        total_records,
        processed_records,
        progress_percent,
        error_message,
        EXTRACT(EPOCH FROM (NOW() - started_at))::INTEGER as duration_seconds
      FROM sync_operations 
      WHERE 1=1
    `;
    
    const queryParams: any[] = [];
    
    if (table) {
      progressQuery += ` AND table_name = $1`;
      queryParams.push(table);
    }
    
    progressQuery += ` ORDER BY started_at DESC LIMIT 1`;
    
    const { rows: operations } = await executeQuery<{
      table_name: string;
      status: string;
      started_at: string;
      completed_at: string | null;
      last_record_count: number;
      total_records: number;
      processed_records: number;
      progress_percent: number;
      error_message: string | null;
      duration_seconds: number;
    }>(progressQuery, queryParams);
    
    if (operations.length === 0) {
      return NextResponse.json({
        success: true,
        progress: null,
        message: 'No active sync operations found',
        timestamp: new Date().toISOString(),
      });
    }
    
    const operation = operations[0];
    
    const response = {
      success: true,
      progress: {
        tableName: operation.table_name,
        status: operation.status,
        recordCount: operation.last_record_count,
        totalRecords: operation.total_records,
        processedRecords: operation.processed_records,
        progressPercent: operation.progress_percent,
        durationSeconds: operation.duration_seconds,
        errorMessage: operation.error_message,
        startedAt: operation.started_at,
        completedAt: operation.completed_at,
        isRunning: operation.status === 'RUNNING',
        isCompleted: operation.status === 'COMPLETED',
        isFailed: operation.status === 'FAILED',
      },
      timestamp: new Date().toISOString(),
    };

    const queryTime = Math.round(performance.now() - startTime);
    console.log(`📊 Progress response (${queryTime}ms):`, {
      table: operation.table_name,
      status: operation.status,
      progress: `${operation.processed_records}/${operation.total_records} (${operation.progress_percent}%)`
    });

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Query-Time': queryTime.toString(),
      },
    });

  } catch (error: any) {
    const queryTime = Math.round(performance.now() - startTime);
    console.error(`❌ Progress API error (${queryTime}ms):`, error.message);

    return NextResponse.json({
      success: false,
      error: 'PROGRESS_ERROR',
      message: 'Failed to get sync progress',
      details: error.message,
      timestamp: new Date().toISOString(),
    }, { 
      status: 500,
      headers: {
        'X-Query-Time': queryTime.toString(),
      }
    });
  }
}