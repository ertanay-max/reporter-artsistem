/**
 * Sync Scheduler Management API
 * 
 * Provides endpoints to control the background sync scheduler
 */

import { NextRequest, NextResponse } from 'next/server';
import { syncScheduler } from '@/lib/sync-scheduler';

/**
 * GET /api/sync/scheduler
 * Get scheduler status and information
 */
export async function GET() {
  try {
    const status = syncScheduler.getStatus();
    const retryStats = syncScheduler.getRetryStats();

    return NextResponse.json({
      success: true,
      scheduler: status,
      retryStats,
      configuration: {
        syncInterval: '2 hours',
        retryAttempts: 3,
        retryDelay: '10 minutes'
      }
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('💥 Scheduler status error:', errorMessage);

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sync/scheduler
 * Control scheduler operations
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, ...options } = body;

    switch (action) {
      case 'start':
        syncScheduler.start();
        return NextResponse.json({
          success: true,
          message: 'Scheduler started successfully',
          status: syncScheduler.getStatus()
        });

      case 'stop':
        syncScheduler.stop();
        return NextResponse.json({
          success: true,
          message: 'Scheduler stopped successfully',
          status: syncScheduler.getStatus()
        });

      case 'force-sync':
        const result = await syncScheduler.forceSync();
        return NextResponse.json({
          success: result.success,
          message: result.success ? 'Force sync completed successfully' : 'Force sync failed',
          syncResult: result
        });

      case 'reset-retry':
        syncScheduler.resetRetryState();
        return NextResponse.json({
          success: true,
          message: 'Retry state reset successfully',
          status: syncScheduler.getStatus()
        });

      default:
        return NextResponse.json(
          { 
            success: false, 
            error: `Unknown action: ${action}. Valid actions: start, stop, force-sync, reset-retry` 
          },
          { status: 400 }
        );
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('💥 Scheduler control error:', errorMessage);

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}