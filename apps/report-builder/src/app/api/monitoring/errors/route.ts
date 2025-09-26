/**
 * Error Metrics Monitoring API
 * Provides detailed error analytics and trends
 */

import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, APIKeyLevel } from '@/lib/api-security';
import { apiLogger } from '@/lib/api-logger';
import { withErrorHandling } from '@/lib/error-handling';

async function handleErrorMetrics(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    apiLogger.logInfo(context, 'Error metrics requested');
    
    // Get URL parameters
    const url = new URL(request.url);
    const timeWindow = parseInt(url.searchParams.get('timeWindow') || '60'); // minutes
    const category = url.searchParams.get('category');
    const severity = url.searchParams.get('severity');
    
    // Get error metrics from logger
    const errorMetrics = apiLogger.getErrorMetrics(timeWindow);
    
    // Filter by category if specified
    let filteredMetrics = errorMetrics;
    if (category) {
      const categoryErrors = errorMetrics.errorsByCategory[category] || 0;
      filteredMetrics = {
        ...errorMetrics,
        totalErrors: categoryErrors,
        errorsByCategory: { [category]: categoryErrors }
      };
    }
    
    // Get error trends for different time windows
    const shortTermTrends = apiLogger.getErrorMetrics(15); // 15 minutes
    const longTermTrends = apiLogger.getErrorMetrics(240); // 4 hours
    
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logInfo(context, `Error metrics completed`, {
      timeWindow,
      totalErrors: filteredMetrics.totalErrors,
      responseTime
    });

    return NextResponse.json({
      success: true,
      data: {
        metrics: filteredMetrics,
        trends: {
          shortTerm: {
            timeWindow: 15,
            totalErrors: shortTermTrends.totalErrors,
            changePercent: shortTermTrends.errorTrends.changePercent
          },
          longTerm: {
            timeWindow: 240,
            totalErrors: longTermTrends.totalErrors,
            changePercent: longTermTrends.errorTrends.changePercent
          }
        },
        timeWindow,
        timestamp: new Date().toISOString()
      },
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
      errorMetrics: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      error: 'ERROR_METRICS_ERROR',
      message: 'Failed to retrieve error metrics',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { 
      status: 500,
      headers: {
        'X-Error-Code': 'ERROR_METRICS_ERROR',
        'X-Response-Time': responseTime.toString()
      }
    });
  }
}

export const GET = withSecurity(
  withErrorHandling(handleErrorMetrics, 'error_metrics', 'monitoring'),
  {
    requiresAuth: APIKeyLevel.READONLY,
    rateLimit: { windowMs: 60 * 1000, maxRequests: 30 } // 30 requests per minute
  }
);