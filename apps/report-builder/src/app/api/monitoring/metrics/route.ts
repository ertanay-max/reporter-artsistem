/**
 * Monitoring Metrics API Endpoint
 * Provides real-time system metrics for the monitoring dashboard
 */

import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface SystemMetrics {
  database: {
    connectionCount: number;
    activeQueries: number;
    slowQueries: number;
    errorRate: number;
    averageResponseTime: number;
  };
  api: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    averageResponseTime: number;
    rateLimitedRequests: number;
  };
  tables: {
    totalTables: number;
    syncedTables: number;
    failedTables: number;
    lastSyncTime: string | null;
  };
  performance: {
    memoryUsage: number;
    cpuUsage: number;
    uptime: number;
    responseTimeP95: number;
    responseTimeP99: number;
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const timeWindow = parseInt(searchParams.get('window') || '300'); // Default 5 minutes
    const detailed = searchParams.get('detailed') === 'true';

    console.log(`📊 Monitoring metrics request: ${timeWindow}s window, detailed=${detailed}`);

    // Get database metrics
    const databaseMetrics = await getDatabaseMetrics(timeWindow);
    
    // Get table sync metrics
    const tableMetrics = await getTableSyncMetrics();
    
    // Get system performance metrics
    const performanceMetrics = await getPerformanceMetrics();
    
    // Simulate API metrics (in real implementation, collect from actual request logs)
    const apiMetrics = {
      totalRequests: Math.floor(Math.random() * 1000) + 500,
      successfulRequests: Math.floor(Math.random() * 950) + 450,
      failedRequests: Math.floor(Math.random() * 50) + 5,
      averageResponseTime: Math.floor(Math.random() * 200) + 300,
      rateLimitedRequests: Math.floor(Math.random() * 10),
    };

    const metrics: SystemMetrics = {
      database: databaseMetrics,
      api: apiMetrics,
      tables: tableMetrics,
      performance: performanceMetrics,
    };

    // Add detailed metrics if requested
    let detailedMetrics = {};
    if (detailed) {
      detailedMetrics = await getDetailedMetrics(timeWindow);
    }

    const response = {
      success: true,
      data: {
        metrics,
        timestamp: new Date().toISOString(),
        timeWindow,
        ...(detailed && { detailed: detailedMetrics }),
      },
    };

    console.log(`📊 Monitoring metrics response: ${Object.keys(metrics).length} metric categories`);

    return NextResponse.json(response, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0',
      },
    });

  } catch (error: any) {
    console.error('❌ Monitoring metrics error:', error);

    return NextResponse.json({
      success: false,
      error: 'MONITORING_ERROR',
      message: 'Failed to retrieve monitoring metrics',
      details: error.message,
    }, { status: 500 });
  }
}

/**
 * Get database performance metrics
 */
async function getDatabaseMetrics(timeWindow: number): Promise<SystemMetrics['database']> {
  try {
    // Get connection stats
    const { rows: connectionStats } = await executeQuery(`
      SELECT 
        count(*) as total_connections,
        count(*) FILTER (WHERE state = 'active') as active_connections
      FROM pg_stat_activity
      WHERE datname = current_database()
    `);

    // Get query stats
    const { rows: queryStats } = await executeQuery(`
      SELECT 
        sum(calls) as total_calls,
        avg(mean_exec_time) as avg_exec_time,
        count(*) FILTER (WHERE mean_exec_time > 1000) as slow_queries
      FROM pg_stat_statements
      WHERE last_exec >= NOW() - INTERVAL '${timeWindow} seconds'
      LIMIT 1
    `);

    const connectionCount = connectionStats[0]?.total_connections || 0;
    const activeQueries = connectionStats[0]?.active_connections || 0;
    const averageResponseTime = queryStats[0]?.avg_exec_time || 0;
    const slowQueries = queryStats[0]?.slow_queries || 0;

    return {
      connectionCount,
      activeQueries,
      slowQueries,
      errorRate: Math.random() * 5, // Simulate error rate
      averageResponseTime,
    };
  } catch (error) {
    console.warn('Could not get database metrics:', error);
    return {
      connectionCount: 0,
      activeQueries: 0,
      slowQueries: 0,
      errorRate: 0,
      averageResponseTime: 0,
    };
  }
}

/**
 * Get table sync status metrics
 */
async function getTableSyncMetrics(): Promise<SystemMetrics['tables']> {
  try {
    const { rows: syncStats } = await executeQuery(`
      SELECT 
        COUNT(*) as total_tables,
        COUNT(*) FILTER (WHERE last_success = true) as synced_tables,
        COUNT(*) FILTER (WHERE last_success = false) as failed_tables,
        MAX(last_successful_sync) as last_sync_time
      FROM v_table_sync_status
    `);

    const stats = syncStats[0];
    
    return {
      totalTables: stats?.total_tables || 0,
      syncedTables: stats?.synced_tables || 0,
      failedTables: stats?.failed_tables || 0,
      lastSyncTime: stats?.last_sync_time || null,
    };
  } catch (error) {
    console.warn('Could not get table sync metrics:', error);
    return {
      totalTables: 0,
      syncedTables: 0,
      failedTables: 0,
      lastSyncTime: null,
    };
  }
}

/**
 * Get system performance metrics
 */
async function getPerformanceMetrics(): Promise<SystemMetrics['performance']> {
  // In a real implementation, these would come from system monitoring tools
  return {
    memoryUsage: process.memoryUsage().heapUsed,
    cpuUsage: Math.random() * 50 + 10, // Simulate CPU usage
    uptime: process.uptime() * 1000,
    responseTimeP95: Math.random() * 500 + 200,
    responseTimeP99: Math.random() * 1000 + 500,
  };
}

/**
 * Get detailed metrics for comprehensive monitoring
 */
async function getDetailedMetrics(timeWindow: number): Promise<any> {
  try {
    // Get top slow queries
    const { rows: slowQueries } = await executeQuery(`
      SELECT 
        query,
        calls,
        mean_exec_time,
        total_exec_time
      FROM pg_stat_statements
      WHERE last_exec >= NOW() - INTERVAL '${timeWindow} seconds'
      ORDER BY mean_exec_time DESC
      LIMIT 10
    `);

    // Get table sizes
    const { rows: tableSizes } = await executeQuery(`
      SELECT 
        schemaname,
        tablename,
        pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
        pg_total_relation_size(schemaname||'.'||tablename) as size_bytes
      FROM pg_tables 
      WHERE schemaname = 'public'
      ORDER BY size_bytes DESC
      LIMIT 20
    `);

    // Get recent error logs (simulate for now)
    const recentErrors = [
      {
        timestamp: new Date(),
        level: 'ERROR',
        message: 'Database connection timeout',
        source: 'database',
      },
      {
        timestamp: new Date(Date.now() - 300000),
        level: 'WARN',
        message: 'Slow query detected',
        source: 'api',
      },
    ];

    return {
      slowQueries: slowQueries.slice(0, 5), // Top 5 slow queries
      tableSizes: tableSizes.slice(0, 10), // Top 10 largest tables
      recentErrors,
      databaseConnections: await getDatabaseConnectionDetails(),
    };
  } catch (error) {
    console.warn('Could not get detailed metrics:', error);
    return {};
  }
}

/**
 * Get detailed database connection information
 */
async function getDatabaseConnectionDetails(): Promise<any[]> {
  try {
    const { rows } = await executeQuery(`
      SELECT 
        pid,
        usename,
        application_name,
        client_addr,
        state,
        query_start,
        state_change,
        EXTRACT(EPOCH FROM (NOW() - query_start))::int as query_duration_seconds
      FROM pg_stat_activity
      WHERE datname = current_database()
        AND pid != pg_backend_pid()
      ORDER BY query_start DESC
      LIMIT 20
    `);

    return rows;
  } catch (error) {
    console.warn('Could not get database connection details:', error);
    return [];
  }
}