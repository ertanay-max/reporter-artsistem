/**
 * Quarterly Migration Pause API Route
 * POST /api/sync/quarterly/pause
 * 
 * Gracefully pause quarterly migration
 * - Allows current quarter to complete
 * - Saves state for resume capability
 * - Provides immediate feedback
 */

import { NextRequest, NextResponse } from 'next/server';

async function handleQuarterlyPause(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    const requestId = request.headers.get('X-Request-ID') || `req_${Date.now()}`;
    
    console.log(`⏸️ Quarterly pause request:`, {
      requestId,
      timestamp: new Date().toISOString()
    });

    // Import quarterly error handler
    const { quarterlyErrorHandler } = await import('@/lib/quarterly-error-handler');
    
    // Get current status
    const currentStatus = await quarterlyErrorHandler.getStatus();
    
    if (!currentStatus.isRunning) {
      console.log(`❌ No quarterly migration running to pause:`, {
        requestId,
        currentStatus: currentStatus.status
      });
      
      return NextResponse.json({
        success: false,
        error: 'NO_MIGRATION_RUNNING',
        message: 'No quarterly migration is currently running',
        currentStatus: {
          status: currentStatus.status,
          isRunning: currentStatus.isRunning,
          isPaused: currentStatus.isPaused,
        }
      }, { status: 400 });
    }

    if (currentStatus.isPaused) {
      console.log(`❌ Quarterly migration already paused:`, {
        requestId,
        sessionId: currentStatus.sessionId
      });
      
      return NextResponse.json({
        success: false,
        error: 'ALREADY_PAUSED',
        message: 'Quarterly migration is already paused',
        migration: {
          sessionId: currentStatus.sessionId,
          status: currentStatus.status,
          isPaused: currentStatus.isPaused,
          currentQuarter: currentStatus.currentQuarter,
          pausedAt: currentStatus.pausedAt,
        }
      }, { status: 400 });
    }

    // Parse optional pause reason from request body
    const body = await request.json().catch(() => ({}));
    const { 
      reason = 'User requested pause',
      graceful = true,
      forceImmediate = false 
    } = body;

    console.log(`⏸️ Pausing quarterly migration:`, {
      requestId,
      sessionId: currentStatus.sessionId,
      reason,
      graceful,
      forceImmediate,
      currentQuarter: currentStatus.currentQuarter
    });

    // Attempt to pause the migration
    const pauseResult = await quarterlyErrorHandler.pauseMigration({
      reason,
      graceful,
      forceImmediate,
      requestId
    });

    if (!pauseResult.success) {
      console.error(`❌ Failed to pause quarterly migration:`, {
        requestId,
        sessionId: currentStatus.sessionId,
        error: pauseResult.error
      });
      
      return NextResponse.json({
        success: false,
        error: 'PAUSE_FAILED',
        message: 'Failed to pause quarterly migration',
        details: pauseResult.error,
        migration: {
          sessionId: currentStatus.sessionId,
          status: currentStatus.status,
          currentQuarter: currentStatus.currentQuarter,
        }
      }, { status: 500 });
    }

    // Get updated status after pause
    const updatedStatus = await quarterlyErrorHandler.getStatus();
    const processingTime = Math.round(performance.now() - startTime);
    
    console.log(`✅ Quarterly migration paused successfully:`, {
      requestId,
      sessionId: updatedStatus.sessionId,
      processingTime,
      pauseType: graceful ? 'graceful' : 'immediate',
      completedQuarters: updatedStatus.completedQuarters,
      totalQuarters: updatedStatus.totalQuarters
    });

    return NextResponse.json({
      success: true,
      message: graceful ? 
        'Quarterly migration paused gracefully (current quarter will complete)' :
        'Quarterly migration paused immediately',
      migration: {
        sessionId: updatedStatus.sessionId,
        status: updatedStatus.status,
        isPaused: updatedStatus.isPaused,
        pausedAt: updatedStatus.pausedAt,
        pauseReason: reason,
        currentQuarter: updatedStatus.currentQuarter,
        currentTable: updatedStatus.currentTable,
        progress: {
          completedQuarters: updatedStatus.completedQuarters,
          totalQuarters: updatedStatus.totalQuarters,
          percentage: Math.round((updatedStatus.completedQuarters / updatedStatus.totalQuarters) * 100)
        }
      },
      resumeInstructions: {
        endpoint: '/api/sync/quarterly/resume',
        method: 'POST',
        sessionRequired: updatedStatus.sessionId,
        note: 'Migration can be resumed at any time with full state preservation'
      },
      performance: {
        processingTime,
        requestId,
        pauseType: graceful ? 'graceful' : 'immediate'
      }
    }, {
      headers: {
        'X-Processing-Time': processingTime.toString(),
        'X-Request-ID': requestId,
        'X-Migration-Session': updatedStatus.sessionId,
        'X-Pause-Type': graceful ? 'graceful' : 'immediate',
      }
    });

  } catch (error) {
    const processingTime = Math.round(performance.now() - startTime);
    const requestId = request.headers.get('X-Request-ID');
    
    console.error(`❌ Quarterly pause API error (${processingTime}ms):`, {
      error: error instanceof Error ? error.message : String(error),
      requestId
    });
    
    return NextResponse.json({
      success: false,
      error: 'PAUSE_API_ERROR',
      message: 'Failed to process quarterly migration pause request',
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
        'X-Error-Code': 'PAUSE_API_ERROR',
      }
    });
  }
}

export const POST = handleQuarterlyPause;

// Method not allowed for other HTTP methods
export async function GET() {
  return NextResponse.json({
    error: 'METHOD_NOT_ALLOWED',
    message: 'Use POST to pause quarterly migration',
    requestBody: {
      reason: 'string (optional) - Reason for pausing',
      graceful: 'boolean (optional, default: true) - Allow current quarter to complete',
      forceImmediate: 'boolean (optional, default: false) - Force immediate pause'
    },
    availableEndpoints: {
      'POST /api/sync/quarterly/pause': 'Pause quarterly migration',
      'POST /api/sync/quarterly/resume': 'Resume quarterly migration',
      'GET /api/sync/quarterly/status': 'Get quarterly migration status',
      'POST /api/sync/quarterly/start': 'Start quarterly migration',
    }
  }, { status: 405 });
}

export async function PUT() { return GET(); }
export async function DELETE() { return GET(); }
export async function PATCH() { return GET(); }