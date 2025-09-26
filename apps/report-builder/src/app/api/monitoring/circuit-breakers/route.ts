/**
 * Circuit Breaker Monitoring API
 * Provides status and metrics for circuit breakers
 */

import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, APIKeyLevel } from '@/lib/api-security';
import { apiLogger } from '@/lib/api-logger';
import { withErrorHandling } from '@/lib/error-handling';
import { retryManager } from '@/lib/retry-manager';

async function handleCircuitBreakerMetrics(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    apiLogger.logInfo(context, 'Circuit breaker metrics requested');
    
    // Get circuit breaker status from retry manager
    const circuitBreakerStatus = retryManager.getCircuitBreakerStatus();
    const retryStatistics = retryManager.getRetryStatistics();
    
    // Enhanced metrics
    const metrics = {
      ...retryStatistics,
      circuitBreakers: circuitBreakerStatus,
      summary: {
        totalCircuitBreakers: Object.keys(circuitBreakerStatus).length,
        openCircuitBreakers: retryStatistics.circuitBreakersTripped.length,
        healthyCircuitBreakers: Object.keys(circuitBreakerStatus).length - retryStatistics.circuitBreakersTripped.length,
        criticalOperations: retryStatistics.circuitBreakersTripped
          .filter(cb => cb.operationId.includes('sync') || cb.operationId.includes('db'))
          .length
      },
      recommendations: generateRecommendations(retryStatistics),
      timestamp: new Date().toISOString()
    };
    
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logInfo(context, `Circuit breaker metrics completed`, {
      totalCircuitBreakers: metrics.summary.totalCircuitBreakers,
      openCircuitBreakers: metrics.summary.openCircuitBreakers,
      responseTime
    });

    return NextResponse.json({
      success: true,
      data: metrics,
      performance: {
        responseTime
      }
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Response-Time': responseTime.toString(),
        'X-Open-Circuit-Breakers': metrics.summary.openCircuitBreakers.toString()
      }
    });

  } catch (error) {
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logError(context, error as Error, 500, {
      circuitBreakerMetrics: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      error: 'CIRCUIT_BREAKER_METRICS_ERROR',
      message: 'Failed to retrieve circuit breaker metrics',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { 
      status: 500,
      headers: {
        'X-Error-Code': 'CIRCUIT_BREAKER_METRICS_ERROR',
        'X-Response-Time': responseTime.toString()
      }
    });
  }
}

/**
 * Generate recommendations based on circuit breaker status
 */
function generateRecommendations(stats: any): Array<{
  type: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  action: string;
}> {
  const recommendations = [];
  
  // Critical sync operation failures
  const syncFailures = stats.circuitBreakersTripped.filter(
    (cb: any) => cb.operationId.includes('sync')
  );
  
  if (syncFailures.length > 0) {
    recommendations.push({
      type: 'SYNC_FAILURE',
      priority: 'critical' as const,
      message: `${syncFailures.length} sync operations have failed repeatedly`,
      action: 'Check external API connectivity and database performance'
    });
  }
  
  // Database operation failures
  const dbFailures = stats.circuitBreakersTripped.filter(
    (cb: any) => cb.operationId.includes('db')
  );
  
  if (dbFailures.length > 0) {
    recommendations.push({
      type: 'DATABASE_FAILURE',
      priority: 'high' as const,
      message: `${dbFailures.length} database operations have failed repeatedly`,
      action: 'Check database connection pool and query performance'
    });
  }
  
  // API failures
  const apiFailures = stats.circuitBreakersTripped.filter(
    (cb: any) => cb.operationId.includes('api')
  );
  
  if (apiFailures.length > 2) {
    recommendations.push({
      type: 'API_FAILURE',
      priority: 'medium' as const,
      message: `${apiFailures.length} API operations have failed repeatedly`,
      action: 'Consider implementing API caching or alternative endpoints'
    });
  }
  
  // High failure counts
  const highFailureCount = stats.circuitBreakersTripped.filter(
    (cb: any) => cb.failureCount > 10
  );
  
  if (highFailureCount.length > 0) {
    recommendations.push({
      type: 'HIGH_FAILURE_COUNT',
      priority: 'medium' as const,
      message: `${highFailureCount.length} operations have very high failure counts`,
      action: 'Review and optimize these operations or increase retry thresholds'
    });
  }
  
  // No issues
  if (recommendations.length === 0) {
    recommendations.push({
      type: 'ALL_HEALTHY',
      priority: 'low' as const,
      message: 'All circuit breakers are operating normally',
      action: 'Continue monitoring for any changes in failure patterns'
    });
  }
  
  return recommendations;
}

/**
 * POST endpoint to manually reset circuit breakers
 */
async function handleCircuitBreakerReset(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    const body = await request.json();
    const { operationId, resetAll } = body;
    
    if (resetAll) {
      // Reset all circuit breakers (admin only)
      const status = retryManager.getCircuitBreakerStatus();
      Object.keys(status).forEach(id => retryManager.resetCircuitBreaker(id));
      
      apiLogger.logInfo(context, 'All circuit breakers reset', {
        count: Object.keys(status).length
      });
      
      return NextResponse.json({
        success: true,
        message: `Reset ${Object.keys(status).length} circuit breakers`,
        timestamp: new Date().toISOString()
      });
      
    } else if (operationId) {
      // Reset specific circuit breaker
      retryManager.resetCircuitBreaker(operationId);
      
      apiLogger.logInfo(context, 'Circuit breaker reset', {
        operationId
      });
      
      return NextResponse.json({
        success: true,
        message: `Circuit breaker reset for ${operationId}`,
        operationId,
        timestamp: new Date().toISOString()
      });
      
    } else {
      return NextResponse.json({
        success: false,
        error: 'INVALID_REQUEST',
        message: 'Must specify operationId or resetAll'
      }, { status: 400 });
    }

  } catch (error) {
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logError(context, error as Error, 500, {
      circuitBreakerReset: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      error: 'CIRCUIT_BREAKER_RESET_ERROR',
      message: 'Failed to reset circuit breaker',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export const GET = withSecurity(
  withErrorHandling(handleCircuitBreakerMetrics, 'circuit_breaker_metrics', 'monitoring'),
  {
    requiresAuth: APIKeyLevel.READONLY,
    rateLimit: { windowMs: 60 * 1000, maxRequests: 30 } // 30 requests per minute
  }
);

export const POST = withSecurity(
  withErrorHandling(handleCircuitBreakerReset, 'circuit_breaker_reset', 'monitoring'),
  {
    requiresAuth: APIKeyLevel.ADMIN, // Admin only for resets
    rateLimit: { windowMs: 60 * 1000, maxRequests: 10 } // 10 requests per minute
  }
);