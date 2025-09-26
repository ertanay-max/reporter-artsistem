/**
 * Quarterly Migration Resume API Route
 * POST /api/sync/quarterly/resume
 * 
 * Resume paused quarterly migration
 * - Restores previous state and progress
 * - Continues from last completed quarter
 * - Maintains all error tracking and statistics
 */

import { NextRequest, NextResponse } from 'next/server';

async function handleQuarterlyResume(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    const requestId = request.headers.get('X-Request-ID') || `req_${Date.now()}`;
    
    console.log(`▶️ Quarterly resume request:`, {
      requestId,
      timestamp: new Date().toISOString()
    });

    // Import quarterly error handler
    const { quarterlyErrorHandler } = await import('@/lib/quarterly-error-handler');
    
    // Get current status
    const currentStatus = await quarterlyErrorHandler.getStatus();
    
    if (!currentStatus.isPaused) {
      console.log(`❌ No paused quarterly migration to resume:`, {
        requestId,
        currentStatus: currentStatus.status,
        isRunning: currentStatus.isRunning
      });
      
      if (currentStatus.isRunning) {
        return NextResponse.json({
          success: false,
          error: 'ALREADY_RUNNING',
          message: 'Quarterly migration is already running',
          currentMigration: {
            sessionId: currentStatus.sessionId,
            status: currentStatus.status,
            isRunning: currentStatus.isRunning,
            currentQuarter: currentStatus.currentQuarter,
            progress: {
              completedQuarters: currentStatus.completedQuarters,
              totalQuarters: currentStatus.totalQuarters,
              percentage: Math.round((currentStatus.completedQuarters / currentStatus.totalQuarters) * 100)
            }
          }
        }, { status: 400 });
      }
      
      return NextResponse.json({
        success: false,
        error: 'NO_PAUSED_MIGRATION',
        message: 'No paused quarterly migration found to resume',
        currentStatus: {
          status: currentStatus.status,
          isRunning: currentStatus.isRunning,
          isPaused: currentStatus.isPaused,
        }
      }, { status: 400 });
    }

    // Parse optional resume options from request body
    const body = await request.json().catch(() => ({}));
    const { 
      reason = 'User requested resume',
      retryFailedQuarters = false,
      skipCurrentQuarter = false 
    } = body;

    console.log(`▶️ Resuming quarterly migration:`, {
      requestId,
      sessionId: currentStatus.sessionId,
      reason,
      retryFailedQuarters,
      skipCurrentQuarter,
      pausedAt: currentStatus.pausedAt,
      currentQuarter: currentStatus.currentQuarter,
      completedQuarters: currentStatus.completedQuarters
    });

    // Validate external API connectivity before resuming
    console.log('🔍 Validating external API connectivity before resume...');
    
    const apiConnected = await fetch('http://10.12.15.4:8098/api/satis/get-quarterly-data', {
      method: 'GET',
      timeout: 10000,
      headers: {
        'Authorization': `Basic ${Buffer.from('apiuser_local:x6TZluUgNl3zlMyt').toString('base64')}`,
      }
    }).then(res => res.ok).catch(() => false);
    
    if (!apiConnected) {
      console.error(`❌ External API unavailable for resume:`, {
        requestId,
        sessionId: currentStatus.sessionId,
        endpoint: 'http://10.12.15.4:8098/api/satis/get-quarterly-data'
      });
      
      return NextResponse.json({
        success: false,
        error: 'API_UNAVAILABLE',
        message: 'External API is not available for resuming quarterly migration. Please try again later.',
        details: {
          apiEndpoint: 'http://10.12.15.4:8098/api/satis/get-quarterly-data',
          connectivity: false,
          timestamp: new Date().toISOString(),
        }
      }, { status: 503 });
    }

    // Attempt to resume the migration
    const resumeResult = await quarterlyErrorHandler.resumeMigration({
      reason,
      retryFailedQuarters,
      skipCurrentQuarter,
      requestId
    });

    if (!resumeResult.success) {
      console.error(`❌ Failed to resume quarterly migration:`, {
        requestId,
        sessionId: currentStatus.sessionId,
        error: resumeResult.error
      });
      
      return NextResponse.json({
        success: false,
        error: 'RESUME_FAILED',
        message: 'Failed to resume quarterly migration',
        details: resumeResult.error,
        migration: {
          sessionId: currentStatus.sessionId,
          status: currentStatus.status,
          currentQuarter: currentStatus.currentQuarter,
        }
      }, { status: 500 });
    }

    // Get updated status after resume
    const updatedStatus = await quarterlyErrorHandler.getStatus();
    const processingTime = Math.round(performance.now() - startTime);
    
    console.log(`✅ Quarterly migration resumed successfully:`, {
      requestId,
      sessionId: updatedStatus.sessionId,
      processingTime,
      resumeOptions: { retryFailedQuarters, skipCurrentQuarter },
      completedQuarters: updatedStatus.completedQuarters,
      totalQuarters: updatedStatus.totalQuarters,
      currentQuarter: updatedStatus.currentQuarter
    });

    // Calculate resume statistics
    const pauseDuration = currentStatus.pausedAt ? 
      Date.now() - new Date(currentStatus.pausedAt).getTime() : 0;
    const remainingQuarters = updatedStatus.totalQuarters - updatedStatus.completedQuarters;
    
    // Start the resumed migration process (async background process)
    quarterlyErrorHandler.continueMigration()
      .then((result) => {
        console.log(`✅ Resumed quarterly migration completed:`, {
          sessionId: result.sessionId,
          requestId,
          resumeFromQuarter: currentStatus.currentQuarter,
          finalCompletedQuarters: result.processedQuarters,
          newEmptyQuarters: result.emptyQuarters.length,
          newFailedQuarters: result.failedQuarters.length
        });
      })
      .catch((error) => {
        console.error(`❌ Resumed quarterly migration failed:`, {
          error: error.message,
          requestId,
          sessionId: updatedStatus.sessionId
        });
      });

    return NextResponse.json({
      success: true,
      message: 'Quarterly migration resumed successfully',
      migration: {
        sessionId: updatedStatus.sessionId,
        status: updatedStatus.status,
        isRunning: updatedStatus.isRunning,
        isPaused: updatedStatus.isPaused,
        resumedAt: new Date().toISOString(),
        resumeReason: reason,
        currentQuarter: updatedStatus.currentQuarter,
        currentTable: updatedStatus.currentTable,
        progress: {
          completedQuarters: updatedStatus.completedQuarters,
          totalQuarters: updatedStatus.totalQuarters,
          remainingQuarters,
          percentage: Math.round((updatedStatus.completedQuarters / updatedStatus.totalQuarters) * 100)
        }
      },
      resumeDetails: {
        pauseDurationMs: pauseDuration,
        pauseDurationMinutes: Math.round(pauseDuration / 1000 / 60),
        resumeOptions: {
          retryFailedQuarters,
          skipCurrentQuarter,
          preservedState: true
        },
        estimatedRemainingTime: remainingQuarters > 0 ? 
          `${Math.round(remainingQuarters / 2)}-${Math.round(remainingQuarters / 1.5)} minutes` : 
          'Nearly complete'
      },
      monitoringEndpoints: {
        status: '/api/sync/quarterly/status',
        pause: '/api/sync/quarterly/pause',
        logs: '/api/sync/logs'
      },
      performance: {
        processingTime,
        requestId,
        apiConnectivityVerified: true
      }
    }, {
      headers: {
        'X-Processing-Time': processingTime.toString(),
        'X-Request-ID': requestId,
        'X-Migration-Session': updatedStatus.sessionId,
        'X-Resume-Success': 'true',
        'X-Remaining-Quarters': remainingQuarters.toString(),
      }
    });

  } catch (error) {
    const processingTime = Math.round(performance.now() - startTime);
    const requestId = request.headers.get('X-Request-ID');
    
    console.error(`❌ Quarterly resume API error (${processingTime}ms):`, {
      error: error instanceof Error ? error.message : String(error),
      requestId
    });
    
    return NextResponse.json({
      success: false,
      error: 'RESUME_API_ERROR',
      message: 'Failed to process quarterly migration resume request',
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
        'X-Error-Code': 'RESUME_API_ERROR',
      }
    });
  }
}

export const POST = handleQuarterlyResume;

// Method not allowed for other HTTP methods
export async function GET() {
  return NextResponse.json({
    error: 'METHOD_NOT_ALLOWED',
    message: 'Use POST to resume quarterly migration',
    requestBody: {
      reason: 'string (optional) - Reason for resuming',
      retryFailedQuarters: 'boolean (optional, default: false) - Retry previously failed quarters',
      skipCurrentQuarter: 'boolean (optional, default: false) - Skip the current quarter and move to next'
    },
    availableEndpoints: {
      'POST /api/sync/quarterly/resume': 'Resume quarterly migration',
      'POST /api/sync/quarterly/pause': 'Pause quarterly migration',
      'GET /api/sync/quarterly/status': 'Get quarterly migration status',
      'POST /api/sync/quarterly/start': 'Start quarterly migration',
    }
  }, { status: 405 });
}

export async function PUT() { return GET(); }
export async function DELETE() { return GET(); }
export async function PATCH() { return GET(); }