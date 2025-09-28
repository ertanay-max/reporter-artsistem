/**
 * Health Check and Monitoring API
 * Comprehensive system health monitoring for Reporter Artsistem
 */

import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, APIKeyLevel } from '@/lib/api-security';
import { apiLogger } from '@/lib/api-logger';
import { withErrorHandling } from '@/lib/error-handling';
import { 
  systemTablesCache, 
  syncStatusCache, 
  connectionPool, 
  MemoryOptimizer,
  queryOptimizer 
} from '@/lib/performance-optimization';
import { executeQuery, healthCheck } from '@/lib/database';

async function handleHealthCheck(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    apiLogger.logInfo(context, 'Health check requested');
    
    // Get URL parameters
    const url = new URL(request.url);
    const includeDetails = url.searchParams.get('detailed') === 'true';
    const component = url.searchParams.get('component');
    
    // Basic health indicators
    const healthData = {
      status: 'healthy' as 'healthy' | 'degraded' | 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: '2.0.0',
      components: {} as Record<string, any>
    };

    // Database health
    console.log('🔍 Checking database health...');
    const dbStartTime = performance.now();
    const dbHealth = await healthCheck();
    const dbCheckTime = Math.round(performance.now() - dbStartTime);
    
    healthData.components.database = {
      status: dbHealth.connected ? 'healthy' : 'unhealthy',
      connected: dbHealth.connected,
      totalRecords: dbHealth.totalRecords,
      tablesCount: dbHealth.tables.length,
      responseTime: dbCheckTime,
      tables: includeDetails ? dbHealth.tables : undefined
    };

    // Memory health
    const memoryStats = MemoryOptimizer.checkMemoryUsage();
    healthData.components.memory = {
      status: memoryStats.percentage > 90 ? 'unhealthy' : 
              memoryStats.percentage > 70 ? 'degraded' : 'healthy',
      usedMB: Math.round(memoryStats.used / 1024 / 1024),
      totalMB: Math.round(memoryStats.total / 1024 / 1024),
      percentage: Math.round(memoryStats.percentage),
      shouldCleanup: memoryStats.shouldCleanup
    };

    // Cache health
    const systemCacheStats = systemTablesCache.getStats();
    const syncCacheStats = syncStatusCache.getStats();
    
    healthData.components.cache = {
      status: 'healthy',
      systemTables: {
        entries: systemCacheStats.size,
        hits: systemCacheStats.totalHits,
        hitRatio: Math.round(systemCacheStats.hitRatio)
      },
      syncStatus: {
        entries: syncCacheStats.size,
        hits: syncCacheStats.totalHits,
        hitRatio: Math.round(syncCacheStats.hitRatio)
      }
    };

    // Connection pool health
    const poolStats = connectionPool.getStats();
    healthData.components.connectionPool = {
      status: poolStats.total === 25 ? 'degraded' : 'healthy',
      total: poolStats.total,
      inUse: poolStats.inUse,
      available: poolStats.available,
      averageUsage: Math.round(poolStats.averageUsage)
    };

    // API performance health
    const apiStats = apiLogger.getPerformanceStats(15); // Last 15 minutes
    healthData.components.api = {
      status: apiStats.errorRate > 10 ? 'unhealthy' : 
              apiStats.errorRate > 5 ? 'degraded' : 'healthy',
      requests: apiStats.totalRequests,
      averageResponseTime: Math.round(apiStats.averageResponseTime),
      slowRequests: apiStats.slowRequests,
      errorRate: Math.round(apiStats.errorRate * 100) / 100,
      endpoints: includeDetails ? apiStats.endpointStats : undefined
    };

    // External API health (check connectivity to external service)
    console.log('🔍 Checking external API health...');
    let externalApiHealth = 'unknown';
    let externalApiError = null;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const externalResponse = await fetch('http://10.12.15.4:8098/api/health', {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'Authorization': `Basic ${Buffer.from('apiuser_local:x6TZluUgNl3zlMyt').toString('base64')}`,
        }
      });
      
      clearTimeout(timeoutId);
      externalApiHealth = externalResponse.ok ? 'healthy' : 'degraded';
    } catch (error: any) {
      externalApiHealth = error.message.includes('rate') ? 'rate_limited' : 'unhealthy';
      externalApiError = error.message;
    }

    healthData.components.externalApi = {
      status: externalApiHealth,
      endpoint: 'http://10.12.15.4:8098/api',
      error: externalApiError
    };

    // Query performance health
    if (includeDetails) {
      const queryStats = queryOptimizer.getQueryStats();
      healthData.components.queries = {
        status: 'healthy',
        totalQueries: queryStats.length,
        stats: queryStats.slice(0, 10) // Top 10 most frequent queries
      };
    }

    // Determine overall health status
    const componentStatuses = Object.values(healthData.components).map(c => c.status);
    if (componentStatuses.includes('unhealthy')) {
      healthData.status = 'unhealthy';
    } else if (componentStatuses.includes('degraded')) {
      healthData.status = 'degraded';
    }

    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logInfo(context, `Health check completed`, {
      status: healthData.status,
      responseTime,
      components: Object.keys(healthData.components).length
    });

    // Enhanced health response with system health indicators
    const systemHealthIndicators = apiLogger.getSystemHealthIndicators();
    
    return NextResponse.json({
      success: true,
      data: {
        ...healthData,
        systemHealth: systemHealthIndicators
      },
      performance: {
        responseTime,
        checksPerformed: Object.keys(healthData.components).length
      }
    }, {
      status: healthData.status === 'healthy' ? 200 : 
             healthData.status === 'degraded' ? 206 : 503,
      headers: {
        'X-Health-Status': healthData.status,
        'X-Response-Time': responseTime.toString(),
        'X-Components-Checked': Object.keys(healthData.components).length.toString(),
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      }
    });

  } catch (error) {
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logError(context, error as Error, 500, {
      healthCheck: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      status: 'unhealthy',
      error: 'HEALTH_CHECK_ERROR',
      message: 'Health check failed',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { 
      status: 503,
      headers: {
        'X-Health-Status': 'unhealthy',
        'X-Response-Time': responseTime.toString(),
        'X-Error-Code': 'HEALTH_CHECK_ERROR'
      }
    });
  }
}

// Apply security middleware with minimal restrictions for health checks
export const GET = withSecurity(
  withErrorHandling(handleHealthCheck, 'health_check', 'monitoring'), 
  {
    requiresAuth: APIKeyLevel.READONLY,
    rateLimit: { windowMs: 60 * 1000, maxRequests: 60 } // 1 request per second
  }
);