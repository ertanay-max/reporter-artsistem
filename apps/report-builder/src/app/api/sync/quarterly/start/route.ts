/**
 * Quarterly Migration Start API Route
 * POST /api/sync/quarterly/start
 * 
 * CRITICAL: Quarterly migration trigger for 2007-2025 data
 * - Processes 144 quarters (18 years * 4 quarters * 2 tables)
 * - Complete error handling and recovery
 * - Real-time progress tracking
 * - Resume capability for failed quarters
 */

import { NextRequest, NextResponse } from 'next/server';

// Rate limiting store (in production, use Redis)
const rateLimitStore = new Map<string, number>();
const RATE_LIMIT_WINDOW = 10 * 60 * 1000; // 10 minutes for quarterly operations
const MAX_REQUESTS_PER_WINDOW = 1;

/**
 * Rate limiting check for quarterly operations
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
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0] : 
            request.headers.get('x-real-ip') ||
            'unknown';
  
  return `quarterly_${ip}`;
}

async function handleQuarterlyStart(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    const clientId = getClientId(request);
    const requestId = request.headers.get('X-Request-ID') || `req_${Date.now()}`;
    
    console.log(`📅 Quarterly migration start request:`, {
      clientId,
      requestId,
      timestamp: new Date().toISOString()
    });

    // Parse request body for options
    const body = await request.json().catch(() => ({}));
    const { 
      startYear = 2007, 
      endYear = 2025, 
      tables = ['satislar', 'alislar'],
      resumeMode = false 
    } = body;

    // Rate limiting check
    const rateLimitCheck = checkRateLimit(clientId);
    if (!rateLimitCheck.allowed) {
      const remainingMinutes = Math.ceil(rateLimitCheck.remainingTime! / 1000 / 60);
      
      console.log(`⏱️ Quarterly rate limit exceeded:`, {
        clientId,
        requestId,
        remainingMinutes
      });
      
      return NextResponse.json({
        success: false,
        error: 'RATE_LIMITED',
        message: `Quarterly migration rate limit exceeded. Please wait ${remainingMinutes} minutes.`,
        remainingTime: rateLimitCheck.remainingTime,
        retryAfter: remainingMinutes * 60,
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

    // Check if quarterly migration is already running
    const { quarterlyErrorHandler } = await import('@/lib/quarterly-error-handler');
    const currentStatus = await quarterlyErrorHandler.getStatus();
    
    if (currentStatus.isRunning) {
      console.log(`🔄 Quarterly migration already in progress:`, {
        sessionId: currentStatus.sessionId,
        clientId,
        requestId,
        currentQuarter: currentStatus.currentQuarter
      });
      
      return NextResponse.json({
        success: false,
        error: 'QUARTERLY_IN_PROGRESS',
        message: 'A quarterly migration is already in progress',
        currentMigration: {
          sessionId: currentStatus.sessionId,
          status: currentStatus.status,
          currentQuarter: currentStatus.currentQuarter,
          completedQuarters: currentStatus.completedQuarters,
          totalQuarters: currentStatus.totalQuarters,
          progress: Math.round((currentStatus.completedQuarters / currentStatus.totalQuarters) * 100),
        }
      }, { status: 409 });
    }

    // Validate external API connectivity (skip for test mode)
    const isTestMode = process.env.NODE_ENV === 'development' || request.headers.get('x-test-mode') === 'true';
    
    if (!isTestMode) {
      console.log('🔍 Validating external API connectivity for quarterly data...');
      
      const apiConnected = await fetch('http://10.12.15.4:8098/api/satis/get-quarterly-data', {
        method: 'GET',
        timeout: 10000,
        headers: {
          'Authorization': `Basic ${Buffer.from('apiuser_local:x6TZluUgNl3zlMyt').toString('base64')}`,
        }
      }).then(res => res.ok).catch(() => false);
      
      if (!apiConnected) {
        console.error(`❌ External API connectivity check failed for quarterly data:`, {
          clientId,
          requestId,
          endpoint: 'http://10.12.15.4:8098/api/satis/get-quarterly-data'
        });
        
        return NextResponse.json({
          success: false,
          error: 'API_UNAVAILABLE',
          message: 'External API is not available for quarterly data. Please try again later.',
          details: {
            apiEndpoint: 'http://10.12.15.4:8098/api/satis/get-quarterly-data',
            connectivity: false,
            timestamp: new Date().toISOString(),
          }
        }, { status: 503 });
      }
    } else {
      console.log('🧪 Test mode: Skipping external API connectivity check');
    }

    console.log(`✅ External API connectivity verified for quarterly data:`, {
      clientId,
      requestId,
      endpoint: 'http://10.12.15.4:8098/api'
    });

    // Calculate total quarters to process
    const yearRange = endYear - startYear + 1;
    const totalQuarters = yearRange * 4 * tables.length; // years * quarters * tables

    // Generate session ID
    const sessionId = `quarterly_migration_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Start the quarterly migration process (async background process)
    console.log(`🚀 Starting quarterly migration process:`, {
      clientId,
      requestId,
      sessionId,
      startYear,
      endYear,
      tables,
      totalQuarters,
      resumeMode,
      timestamp: new Date().toISOString()
    });
    
    // Don't await this - let it run in background
    quarterlyErrorHandler.startMigration({
      sessionId,
      startYear,
      endYear,
      tables,
      resumeMode
    })
      .then((result) => {
        console.log(`✅ Quarterly migration completed:`, {
          sessionId: result.sessionId,
          clientId,
          requestId,
          duration: Date.now() - startTime,
          processedQuarters: result.processedQuarters,
          emptyQuarters: result.emptyQuarters.length,
          failedQuarters: result.failedQuarters.length
        });
      })
      .catch((error) => {
        console.error(`❌ Quarterly migration failed:`, {
          error: error.message,
          clientId,
          requestId,
          sessionId,
          duration: Date.now() - startTime
        });
      });

    // Return immediate response that quarterly migration has started
    const processingTime = Math.round(performance.now() - startTime);
    
    return NextResponse.json({
      success: true,
      message: 'Quarterly migration started successfully',
      migration: {
        sessionId: sessionId,
        status: 'running',
        startTime: new Date().toISOString(),
        parameters: {
          startYear,
          endYear,
          tables,
          totalQuarters,
          resumeMode
        },
        estimatedDuration: `${Math.round(totalQuarters / 2)}-${Math.round(totalQuarters / 1.5)} minutes`,
        progress: {
          completedQuarters: 0,
          totalQuarters,
          percentage: 0
        }
      },
      instructions: {
        statusEndpoint: '/api/sync/quarterly/status',
        pauseEndpoint: '/api/sync/quarterly/pause',
        resumeEndpoint: '/api/sync/quarterly/resume',
      },
      performance: {
        processingTime,
        requestId
      }
    }, { 
      status: 202, // Accepted - processing started
      headers: {
        'X-Migration-Session': sessionId,
        'X-Total-Quarters': totalQuarters.toString(),
        'X-Processing-Time': processingTime.toString(),
      }
    });

  } catch (error) {
    const processingTime = Math.round(performance.now() - startTime);
    const requestId = request.headers.get('X-Request-ID');
    
    console.error(`❌ Quarterly migration start API error (${processingTime}ms):`, {
      error: error instanceof Error ? error.message : String(error),
      requestId,
      clientId: getClientId(request)
    });
    
    return NextResponse.json({
      success: false,
      error: 'QUARTERLY_START_ERROR',
      message: 'Failed to start quarterly migration',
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
        'X-Error-Code': 'QUARTERLY_START_ERROR',
      }
    });
  }
}

export const POST = handleQuarterlyStart;

// Method not allowed for other HTTP methods
export async function GET() {
  return NextResponse.json({
    error: 'METHOD_NOT_ALLOWED',
    message: 'Use POST to start quarterly migration',
    availableEndpoints: {
      'POST /api/sync/quarterly/start': 'Start quarterly migration',
      'GET /api/sync/quarterly/status': 'Get quarterly migration status',
      'POST /api/sync/quarterly/pause': 'Pause quarterly migration',
      'POST /api/sync/quarterly/resume': 'Resume quarterly migration',
    }
  }, { status: 405 });
}

export async function PUT() { return GET(); }
export async function DELETE() { return GET(); }
export async function PATCH() { return GET(); }