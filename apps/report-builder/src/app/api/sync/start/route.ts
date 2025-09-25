/**
 * Sync Start API Route
 * POST /api/sync/start
 * 
 * CRITICAL: Manual sync trigger with rate limiting
 * - Only one sync can run at a time
 * - Rate limiting: Max 1 sync per 5 minutes
 * - Complete transaction safety
 * - Real-time progress via WebSocket
 */

import { NextRequest, NextResponse } from 'next/server';
import { syncService, SyncStatus, SyncStage } from '@/lib/sync-service';
import { websocketManager } from '@/lib/websocket-manager';
import { withSecurity, APIKeyLevel, RequestSchemas, sanitizeQueryParams } from '@/lib/api-security';

// Rate limiting store (in production, use Redis)
const rateLimitStore = new Map<string, number>();
const RATE_LIMIT_WINDOW = 5 * 60 * 1000; // 5 minutes
const MAX_REQUESTS_PER_WINDOW = 1;

/**
 * Rate limiting check
 */
function checkRateLimit(clientId: string): { allowed: boolean; remainingTime?: number } {
  const now = Date.now();
  const windowStart = rateLimitStore.get(clientId) || 0;
  
  if (now - windowStart < RATE_LIMIT_WINDOW) {
    const remainingTime = RATE_LIMIT_WINDOW - (now - windowStart);
    return { allowed: false, remainingTime };
  }
  
  rateLimitStore.set(clientId, now);
  return { allowed: true };
}

/**
 * Get client identifier for rate limiting
 */
function getClientId(request: NextRequest): string {
  // In production, use proper client identification
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0] : 
            request.headers.get('x-real-ip') ||
            'unknown';
  
  return `sync_${ip}`;
}

async function handleSyncStart(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    const clientId = getClientId(request);
    const requestId = request.headers.get('X-Request-ID');
    
    console.log(`🔄 Sync start request:`, {
      clientId,
      requestId,
      timestamp: new Date().toISOString()
    });

    // Rate limiting check
    const rateLimitCheck = checkRateLimit(clientId);
    if (!rateLimitCheck.allowed) {
      const remainingMinutes = Math.ceil(rateLimitCheck.remainingTime! / 1000 / 60);
      
      console.log(`⏱️ Rate limit exceeded:`, {
        clientId,
        requestId,
        remainingMinutes,
        currentCount: clientData.count
      });
      
      return NextResponse.json({
        success: false,
        error: 'RATE_LIMITED',
        message: `Rate limit exceeded. Please wait ${remainingMinutes} minutes before starting another sync.`,
        remainingTime: rateLimitCheck.remainingTime,
        retryAfter: remainingMinutes * 60, // seconds
      }, { 
        status: 429,
        headers: {
          'Retry-After': (remainingMinutes * 60).toString(),
          'X-RateLimit-Limit': '1',
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': new Date(Date.now() + rateLimitCheck.remainingTime!).toISOString(),
        }
      });
    }

    // Check if sync is already running
    const currentProgress = syncService.getCurrentProgress();
    if (currentProgress?.status === SyncStatus.RUNNING) {
      console.log(`🔄 Sync already in progress:`, {
        sessionId: currentProgress.sessionId,
        clientId,
        requestId,
        stage: currentProgress.stage
      });
      
      return NextResponse.json({
        success: false,
        error: 'SYNC_IN_PROGRESS',
        message: 'A sync operation is already in progress',
        currentSync: {
          sessionId: currentProgress.sessionId,
          status: currentProgress.status,
          stage: currentProgress.stage,
          startTime: currentProgress.startTime,
          progress: currentProgress.overallProgress,
        }
      }, { status: 409 });
    }

    // Validate external API connectivity before starting
    console.log('🔍 Validating external API connectivity...');
    
    // This could be expanded to check specific API endpoints
    const apiConnected = await fetch('http://10.12.15.4:8098/api/stok/get-aktif-stoklar', {
      method: 'GET',
      timeout: 10000,
      headers: {
        'Authorization': `Basic ${Buffer.from('apiuser_local:x6TZluUgNl3zlMyt').toString('base64')}`,
      }
    }).then(res => res.ok).catch(() => false);
    
    if (!apiConnected) {
      console.error(`❌ External API connectivity check failed:`, {
      clientId,
      requestId,
      endpoint: 'http://10.12.15.4:8098/api'
    });
      
      return NextResponse.json({
        success: false,
        error: 'API_UNAVAILABLE',
        message: 'External API is not available. Please try again later.',
        details: {
          apiEndpoint: 'http://10.12.15.4:8098/api',
          connectivity: false,
          timestamp: new Date().toISOString(),
        }
      }, { status: 503 });
    }

    console.log(`✅ External API connectivity verified:`, {
      clientId,
      requestId,
      endpoint: 'http://10.12.15.4:8098/api'
    });

    // Start the INTEGRATED sync process (this is async and will run in background)
    console.log(`🚀 Starting integrated sync process:`, {
      clientId,
      requestId,
      sessionId,
      safetyLevel: 'SNAPSHOT',
      timestamp: new Date().toISOString()
    });
    
    // Import the sync integration service
    const { syncIntegration } = await import('@/lib/sync-integration');
    
    // Don't await this - let it run in background
    syncIntegration.executeSafeSync()
      .then((result) => {
        console.log(`✅ Sync completed successfully:`, {
          sessionId: result.sessionId,
          clientId,
          requestId,
          duration: Date.now() - startTime
        });
        websocketManager.broadcastSyncStatusUpdate(
          SyncStatus.COMPLETED, 
          result.status === SyncStatus.COMPLETED ? 
            SyncStage.COMPLETING : 
            SyncStage.FAILED,
          `Sync ${result.success ? 'completed successfully' : 'failed'}`
        );
        
        // Clear progress after 30 seconds to allow clients to see final state
        setTimeout(() => {
          websocketManager.clearSyncProgress();
        }, 30000);
      })
      .catch((error) => {
        console.error(`❌ Sync failed with error:`, {
          error: error.message,
          clientId,
          requestId,
          duration: Date.now() - startTime
        });
        websocketManager.broadcastError(
          'Sync operation failed', 
          { error: error.message, timestamp: new Date().toISOString() }
        );
        
        // Clear progress after 30 seconds
        setTimeout(() => {
          websocketManager.clearSyncProgress();
        }, 30000);
      });

    // Return immediate response that sync has started
    // Note: Progress will be available via WebSocket and status endpoint
    const sessionId = `integrated_sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const processingTime = Math.round(performance.now() - startTime);
    
    return NextResponse.json({
      success: true,
      message: 'Sync started successfully',
      sync: {
        sessionId: sessionId,
        status: SyncStatus.RUNNING,
        stage: 'STARTING',
        startTime: new Date().toISOString(),
        estimatedDuration: '15-30 minutes',
        websocketAvailable: true,
        safetyLevel: 'SNAPSHOT',
        integrated: true,
      },
      instructions: {
        websocket: 'Connect to WebSocket for real-time progress updates',
        statusEndpoint: '/api/sync/status',
        logsEndpoint: '/api/sync/logs',
      },
      performance: {
        processingTime,
        requestId
      }
    }, { 
      status: 202, // Accepted - processing started
      headers: {
        'X-Sync-Session': sessionId,
        'X-WebSocket-Available': 'true',
        'X-Safety-Level': 'SNAPSHOT',
        'X-Integrated-Sync': 'true',
        'X-Processing-Time': processingTime.toString(),
      }
    });

  } catch (error) {
    const processingTime = Math.round(performance.now() - startTime);
    const requestId = request.headers.get('X-Request-ID');
    
    console.error(`❌ Sync start API error (${processingTime}ms):`, {
      error: error instanceof Error ? error.message : String(error),
      requestId,
      clientId: getClientId(request)
    });
    
    // Broadcast error to WebSocket clients
    websocketManager.broadcastError(
      'Failed to start sync operation',
      { 
        error: error instanceof Error ? error.message : String(error),
        requestId,
        timestamp: new Date().toISOString()
      }
    );
    
    return NextResponse.json({
      success: false,
      error: 'SYNC_START_ERROR',
      message: 'Failed to start sync operation',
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
        'X-Error-Code': 'SYNC_START_ERROR',
      }
    });
  }
}

// Apply security middleware 
export const POST = withSecurity(handleSyncStart, {
  requiresAuth: APIKeyLevel.SYNC,
  schema: RequestSchemas.syncStart,
  rateLimit: { windowMs: 5 * 60 * 1000, maxRequests: 1 } // Enhanced: 1 sync per 5 minutes
});

// Method not allowed for other HTTP methods
export async function GET() {
  return NextResponse.json({
    error: 'METHOD_NOT_ALLOWED',
    message: 'Use POST to start sync operation',
    availableEndpoints: {
      'POST /api/sync/start': 'Start manual sync',
      'GET /api/sync/status': 'Get current sync status',
      'GET /api/sync/logs': 'Get sync history',
    }
  }, { status: 405 });
}

export async function PUT() { return GET(); }
export async function DELETE() { return GET(); }
export async function PATCH() { return GET(); }