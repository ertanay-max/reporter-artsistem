/**
 * Performance Metrics Monitoring API
 * Provides detailed performance analytics and trends
 */

import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, APIKeyLevel } from '@/lib/api-security';
import { apiLogger } from '@/lib/api-logger';
import { withErrorHandling } from '@/lib/error-handling';

async function handlePerformanceMetrics(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    apiLogger.logInfo(context, 'Performance metrics requested');
    
    // Get URL parameters
    const url = new URL(request.url);
    const timeWindow = parseInt(url.searchParams.get('timeWindow') || '60'); // minutes
    const endpoint = url.searchParams.get('endpoint');
    
    // Get performance stats from logger
    const performanceStats = apiLogger.getPerformanceStats(timeWindow);
    
    // Filter by endpoint if specified
    let filteredStats = performanceStats;
    if (endpoint && performanceStats.endpointStats[endpoint]) {
      const endpointData = performanceStats.endpointStats[endpoint];
      filteredStats = {
        ...performanceStats,
        endpointStats: { [endpoint]: endpointData }
      };
    }
    
    // Get performance trends for different time windows
    const shortTermStats = apiLogger.getPerformanceStats(15); // 15 minutes
    const longTermStats = apiLogger.getPerformanceStats(240); // 4 hours
    
    // Calculate performance percentiles
    const recentLogs = apiLogger.getRecentLogs(timeWindow);
    const responseTimes = recentLogs
      .filter(log => log.performance && log.metadata?.phase === 'request_complete')
      .map(log => log.performance!.duration)
      .sort((a, b) => a - b);
    
    const percentiles = {
      p50: responseTimes.length > 0 ? responseTimes[Math.floor(responseTimes.length * 0.5)] : 0,
      p90: responseTimes.length > 0 ? responseTimes[Math.floor(responseTimes.length * 0.9)] : 0,
      p95: responseTimes.length > 0 ? responseTimes[Math.floor(responseTimes.length * 0.95)] : 0,
      p99: responseTimes.length > 0 ? responseTimes[Math.floor(responseTimes.length * 0.99)] : 0
    };
    
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logInfo(context, `Performance metrics completed`, {
      timeWindow,
      totalRequests: filteredStats.totalRequests,
      avgResponseTime: filteredStats.averageResponseTime,
      responseTime
    });

    return NextResponse.json({
      success: true,
      data: {
        metrics: filteredStats,
        percentiles,
        trends: {
          shortTerm: {
            timeWindow: 15,
            avgResponseTime: shortTermStats.averageResponseTime,
            totalRequests: shortTermStats.totalRequests,
            errorRate: shortTermStats.errorRate
          },
          longTerm: {
            timeWindow: 240,
            avgResponseTime: longTermStats.averageResponseTime,
            totalRequests: longTermStats.totalRequests,
            errorRate: longTermStats.errorRate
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
      performanceMetrics: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      error: 'PERFORMANCE_METRICS_ERROR',
      message: 'Failed to retrieve performance metrics',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { 
      status: 500,
      headers: {
        'X-Error-Code': 'PERFORMANCE_METRICS_ERROR',
        'X-Response-Time': responseTime.toString()
      }
    });
  }
}

export const GET = withSecurity(
  withErrorHandling(handlePerformanceMetrics, 'performance_metrics', 'monitoring'),
  {
    requiresAuth: APIKeyLevel.READONLY,
    rateLimit: { windowMs: 60 * 1000, maxRequests: 30 } // 30 requests per minute
  }
);