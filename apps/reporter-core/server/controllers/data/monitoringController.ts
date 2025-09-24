/**
 * Monitoring Controller
 * Turkish Business Reporter System - API Monitoring and Analytics
 */

import { Request, Response, NextFunction } from 'express';
import { databaseService } from '../../../lib/database-new';
import { ERPDataService } from '../../services/external/erpDataService';
import logger from '../../config/logger';
import moment from 'moment-timezone';

export class MonitoringController {
  private dbService = databaseService;
  private erpService: ERPDataService;

  constructor() {
    this.erpService = new ERPDataService();
    // Ensure database service is initialized
    if (!this.dbService.isReady()) {
      this.dbService.initialize().catch(err => 
        logger.error('Failed to initialize database service in MonitoringController', err)
      );
    }
  }

  /**
   * Get comprehensive system health status
   * GET /api/data/monitoring/health
   */
  async getSystemHealth(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `health_${Date.now()}`;
    
    try {
      logger.info(`[${requestId}] System health check initiated`);

      // Database health check
      const dbHealthPromise = this.checkDatabaseHealth();
      
      // ERP connection health check
      const erpHealthPromise = this.checkERPHealth();
      
      // Cache health check
      const cacheHealthPromise = this.checkCacheHealth();
      
      // System metrics
      const systemMetricsPromise = this.getSystemMetrics();

      const [dbHealth, erpHealth, cacheHealth, systemMetrics] = await Promise.allSettled([
        dbHealthPromise,
        erpHealthPromise,
        cacheHealthPromise,
        systemMetricsPromise
      ]);

      const duration = Date.now() - startTime;
      
      // Determine overall health status
      const isHealthy = 
        dbHealth.status === 'fulfilled' && dbHealth.value.healthy &&
        erpHealth.status === 'fulfilled' && erpHealth.value.healthy &&
        cacheHealth.status === 'fulfilled' && cacheHealth.value.healthy;

      const healthStatus = {
        overall: {
          status: isHealthy ? 'healthy' : 'unhealthy',
          timestamp: moment().tz('Europe/Istanbul').toISOString(),
          responseTime: duration
        },
        database: dbHealth.status === 'fulfilled' ? dbHealth.value : { healthy: false, error: dbHealth.reason },
        erp: erpHealth.status === 'fulfilled' ? erpHealth.value : { healthy: false, error: erpHealth.reason },
        cache: cacheHealth.status === 'fulfilled' ? cacheHealth.value : { healthy: false, error: cacheHealth.reason },
        system: systemMetrics.status === 'fulfilled' ? systemMetrics.value : { error: systemMetrics.reason }
      };

      logger.info(`[${requestId}] System health check completed`, {
        duration,
        overallHealth: isHealthy ? 'healthy' : 'unhealthy'
      });

      res.status(isHealthy ? 200 : 503).json({
        success: true,
        data: healthStatus,
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error(`[${requestId}] System health check failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      res.status(503).json({
        success: false,
        error: 'System health check failed',
        details: error instanceof Error ? error.message : 'Unknown error',
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });
    }
  }

  /**
   * Get API usage statistics
   * GET /api/data/monitoring/stats
   */
  async getAPIStats(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `stats_${Date.now()}`;
    
    try {
      const { period = '24h' } = req.query;
      
      logger.info(`[${requestId}] API stats request for period: ${period}`);

      // Get sync statistics
      const syncStats = await this.getSyncStatistics(period as string);
      
      // Get data volume statistics
      const dataStats = await this.getDataVolumeStatistics();
      
      // Get performance metrics
      const performanceStats = await this.getPerformanceStatistics(period as string);

      const duration = Date.now() - startTime;

      res.status(200).json({
        success: true,
        data: {
          period,
          sync: syncStats,
          dataVolume: dataStats,
          performance: performanceStats,
          generatedAt: moment().tz('Europe/Istanbul').toISOString()
        },
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error(`[${requestId}] API stats request failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Get sync history and status
   * GET /api/data/monitoring/sync-history
   */
  async getSyncHistory(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `sync_history_${Date.now()}`;
    
    try {
      const { limit = '50', endpoint } = req.query;
      
      logger.info(`[${requestId}] Sync history request`, { limit, endpoint });

      let whereClause = '';
      const queryParams: any[] = [];
      let paramIndex = 1;

      if (endpoint) {
        whereClause = `WHERE endpoint = $${paramIndex}`;
        queryParams.push(endpoint);
        paramIndex++;
      }

      const query = `
        SELECT 
          id, endpoint, sync_type, status,
          records_processed, records_inserted, records_updated,
          error_message, started_at, completed_at,
          EXTRACT(EPOCH FROM (completed_at - started_at)) as duration_seconds
        FROM api_sync_log 
        ${whereClause}
        ORDER BY started_at DESC 
        LIMIT $${paramIndex}
      `;
      
      queryParams.push(parseInt(limit as string));
      
      const result = await this.dbService.query(query, queryParams);

      // Get summary statistics
      const summaryQuery = `
        SELECT 
          endpoint,
          COUNT(*) as total_syncs,
          COUNT(CASE WHEN status = 'success' THEN 1 END) as successful_syncs,
          COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_syncs,
          AVG(CASE WHEN status = 'success' THEN records_processed END) as avg_records_processed,
          MAX(completed_at) as last_sync
        FROM api_sync_log 
        WHERE started_at >= NOW() - INTERVAL '7 days'
        GROUP BY endpoint
        ORDER BY endpoint
      `;

      const summaryResult = await this.dbService.query(summaryQuery, [], "monitor");

      const duration = Date.now() - startTime;

      res.status(200).json({
        success: true,
        data: {
          history: result.rows,
          summary: summaryResult.rows,
          totalRecords: result.rows.length
        },
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error(`[${requestId}] Sync history request failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Get data freshness report
   * GET /api/data/monitoring/data-freshness
   */
  async getDataFreshness(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `data_freshness_${Date.now()}`;
    
    try {
      logger.info(`[${requestId}] Data freshness report request`);

      // Check data freshness for each table
      const freshnessChecks = [
        {
          name: 'raw_satislar',
          query: `
            SELECT 
              COUNT(*) as total_records,
              MAX(created_at) as latest_record,
              COUNT(CASE WHEN created_at >= NOW() - INTERVAL '1 hour' THEN 1 END) as records_last_hour,
              COUNT(CASE WHEN created_at >= NOW() - INTERVAL '24 hours' THEN 1 END) as records_last_24h
            FROM raw_satislar
          `
        },
        {
          name: 'raw_alislar',
          query: `
            SELECT 
              COUNT(*) as total_records,
              MAX(created_at) as latest_record,
              COUNT(CASE WHEN created_at >= NOW() - INTERVAL '1 hour' THEN 1 END) as records_last_hour,
              COUNT(CASE WHEN created_at >= NOW() - INTERVAL '24 hours' THEN 1 END) as records_last_24h
            FROM raw_alislar
          `
        },
        {
          name: 'raw_envanter',
          query: `
            SELECT 
              COUNT(*) as total_records,
              MAX(last_sync) as latest_record,
              COUNT(CASE WHEN last_sync >= NOW() - INTERVAL '2 hours' THEN 1 END) as records_last_2h,
              COUNT(CASE WHEN last_sync >= NOW() - INTERVAL '24 hours' THEN 1 END) as records_last_24h
            FROM raw_envanter
          `
        },
        {
          name: 'raw_stoklar',
          query: `
            SELECT 
              COUNT(*) as total_records,
              MAX(last_sync) as latest_record,
              COUNT(CASE WHEN last_sync >= NOW() - INTERVAL '6 hours' THEN 1 END) as records_last_6h,
              COUNT(CASE WHEN last_sync >= NOW() - INTERVAL '24 hours' THEN 1 END) as records_last_24h
            FROM raw_stoklar
          `
        },
        {
          name: 'aktif_cariler',
          query: `
            SELECT 
              COUNT(*) as total_records,
              MAX(last_sync) as latest_record,
              COUNT(CASE WHEN last_sync >= NOW() - INTERVAL '12 hours' THEN 1 END) as records_last_12h,
              COUNT(CASE WHEN last_sync >= NOW() - INTERVAL '24 hours' THEN 1 END) as records_last_24h
            FROM raw_cariler
          `
        }
      ];

      const freshnessResults = await Promise.allSettled(
        freshnessChecks.map(async check => {
          const result = await this.dbService.query(check.query, [], "monitor");
          return {
            table: check.name,
            ...result.rows[0]
          };
        })
      );

      const freshnessData = freshnessResults.map(result => 
        result.status === 'fulfilled' ? result.value : { error: result.reason }
      );

      const duration = Date.now() - startTime;

      res.status(200).json({
        success: true,
        data: {
          tables: freshnessData,
          checkTime: moment().tz('Europe/Istanbul').toISOString()
        },
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error(`[${requestId}] Data freshness report failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Private helper methods
   */
  private async checkDatabaseHealth(): Promise<{ healthy: boolean; responseTime: number; details?: any }> {
    const startTime = Date.now();
    
    try {
      // Test basic connection
      await this.dbService.query('SELECT 1', [], "monitor");
      
      // Test table accessibility
      const tableChecks = await Promise.allSettled([
        this.dbService.query('SELECT COUNT(*) FROM raw_satislar LIMIT 1', [], "monitor"),
        this.dbService.query('SELECT COUNT(*) FROM raw_alislar LIMIT 1', [], "monitor"),
        this.dbService.query('SELECT COUNT(*) FROM raw_envanter LIMIT 1', [], "monitor"),
        this.dbService.query('SELECT COUNT(*) FROM raw_stoklar LIMIT 1', [], "monitor"),
        this.dbService.query('SELECT COUNT(*) FROM raw_cariler LIMIT 1', [], "monitor")
      ]);

      const responseTime = Date.now() - startTime;
      const failedTables = tableChecks.filter(check => check.status === 'rejected');

      return {
        healthy: failedTables.length === 0,
        responseTime,
        details: {
          tablesAccessible: tableChecks.length - failedTables.length,
          totalTables: tableChecks.length,
          failedTables: failedTables.length
        }
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        healthy: false,
        responseTime,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }
  }

  private async checkERPHealth(): Promise<{ healthy: boolean; responseTime: number; details?: any }> {
    try {
      const result = await this.erpService.testConnection();
      return {
        healthy: result.success,
        responseTime: result.responseTime,
        details: { message: result.message }
      };
    } catch (error) {
      return {
        healthy: false,
        responseTime: 0,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }
  }

  private async checkCacheHealth(): Promise<{ healthy: boolean; cacheSize: number; details?: any }> {
    try {
      const cacheStats = this.erpService.getCacheStats();
      return {
        healthy: true,
        cacheSize: cacheStats.size,
        details: cacheStats
      };
    } catch (error) {
      return {
        healthy: false,
        cacheSize: 0,
        details: { error: error instanceof Error ? error.message : 'Unknown error' }
      };
    }
  }

  private getSystemMetrics(): any {
    const memoryUsage = process.memoryUsage();
    const uptime = process.uptime();
    
    return {
      memory: {
        heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
        heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
        external: Math.round(memoryUsage.external / 1024 / 1024), // MB
        rss: Math.round(memoryUsage.rss / 1024 / 1024) // MB
      },
      uptime: {
        seconds: Math.round(uptime),
        formatted: moment.duration(uptime, 'seconds').humanize()
      },
      nodeVersion: process.version,
      platform: process.platform,
      arch: process.arch
    };
  }

  private async getSyncStatistics(period: string): Promise<any> {
    let interval = '24 hours';
    switch (period) {
      case '1h':
        interval = '1 hour';
        break;
      case '12h':
        interval = '12 hours';
        break;
      case '7d':
        interval = '7 days';
        break;
      case '30d':
        interval = '30 days';
        break;
    }

    const query = `
      SELECT 
        endpoint,
        COUNT(*) as total_syncs,
        COUNT(CASE WHEN status = 'success' THEN 1 END) as successful_syncs,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_syncs,
        COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_syncs,
        SUM(records_processed) as total_records_processed,
        AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as avg_duration_seconds,
        MAX(completed_at) as last_sync
      FROM api_sync_log 
      WHERE started_at >= NOW() - INTERVAL '${interval}'
      GROUP BY endpoint
      ORDER BY endpoint
    `;

    const result = await this.dbService.query(query, [], "monitor");
    return result.rows;
  }

  private async getDataVolumeStatistics(): Promise<any> {
    const queries = [
      {
        table: 'raw_satislar',
        query: 'SELECT COUNT(*) as count, SUM(satis_tutar) as total_value FROM raw_satislar WHERE is_active = true'
      },
      {
        table: 'raw_alislar',
        query: 'SELECT COUNT(*) as count, SUM(usd_toplam) as total_value FROM raw_alislar WHERE is_active = true'
      },
      {
        table: 'raw_envanter',
        query: 'SELECT COUNT(*) as count, SUM(envanter) as total_value FROM raw_envanter WHERE is_active = true'
      },
      {
        table: 'raw_stoklar',
        query: 'SELECT COUNT(*) as count FROM raw_stoklar'
      },
      {
        table: 'raw_cariler',
        query: 'SELECT COUNT(*) as count FROM raw_cariler'
      }
    ];

    const results = await Promise.allSettled(
      queries.map(async ({ table, query }) => {
        const result = await this.dbService.query(query, [], "monitor");
        return {
          table,
          ...result.rows[0]
        };
      })
    );

    return results.map(result => 
      result.status === 'fulfilled' ? result.value : { error: result.reason }
    );
  }

  private async getPerformanceStatistics(period: string): Promise<any> {
    // This would typically come from application performance monitoring
    // For now, return basic metrics based on sync log data
    let interval = '24 hours';
    switch (period) {
      case '1h':
        interval = '1 hour';
        break;
      case '12h':
        interval = '12 hours';
        break;
      case '7d':
        interval = '7 days';
        break;
      case '30d':
        interval = '30 days';
        break;
    }

    const query = `
      SELECT 
        AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as avg_sync_duration,
        MIN(EXTRACT(EPOCH FROM (completed_at - started_at))) as min_sync_duration,
        MAX(EXTRACT(EPOCH FROM (completed_at - started_at))) as max_sync_duration,
        AVG(records_processed) as avg_records_per_sync,
        COUNT(*) as total_operations
      FROM api_sync_log 
      WHERE started_at >= NOW() - INTERVAL '${interval}'
        AND status = 'success'
        AND completed_at IS NOT NULL
    `;

    const result = await this.dbService.query(query, [], "monitor");
    return result.rows[0] || {};
  }
}

export default MonitoringController;