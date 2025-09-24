import { Router, Request, Response } from 'express';
import { SyncService } from '../sync-service';
import { SyncJobRequest, DataType } from '../types';
import { logger } from '../utils/logger';

export class SyncRoutes {
  private router: Router;
  private syncService: SyncService;

  constructor(syncService: SyncService) {
    this.router = Router();
    this.syncService = syncService;
    this.setupRoutes();
  }

  private setupRoutes(): void {
    // Start full sync
    this.router.post('/start', this.startSync.bind(this));
    
    // Start sync for specific data type
    this.router.post('/start/:dataType', this.startSpecificSync.bind(this));
    
    // Get sync status
    this.router.get('/status', this.getAllSyncStatuses.bind(this));
    this.router.get('/status/:jobId', this.getSyncStatus.bind(this));
    
    // Get sync history
    this.router.get('/history', this.getSyncHistory.bind(this));
    
    // Get sync statistics
    this.router.get('/statistics', this.getSyncStatistics.bind(this));
    
    // Cancel sync
    this.router.post('/cancel/:jobId', this.cancelSync.bind(this));
    
    // Health check
    this.router.get('/health', this.healthCheck.bind(this));
    
    // Dashboard data
    this.router.get('/dashboard', this.getDashboardData.bind(this));
  }

  /**
   * POST /api/sync/start
   * Start a full sync or sync with specific data types
   */
  private async startSync(req: Request, res: Response): Promise<void> {
    try {
      const {
        dataTypes,
        forceFullSync = false,
        skipValidation = false,
        chunkSize,
        priority = 'NORMAL',
        scheduledTime,
        filters
      } = req.body;

      // Validate request
      if (!dataTypes || !Array.isArray(dataTypes) || dataTypes.length === 0) {
        res.status(400).json({
          success: false,
          message: 'dataTypes array is required',
          example: {
            dataTypes: ['stoklar', 'satislar'],
            filters: { dateFrom: '2024-01-01', dateTo: '2024-12-31' }
          }
        });
        return;
      }

      const request: SyncJobRequest = {
        dataTypes: dataTypes as DataType[],
        forceFullSync,
        skipValidation,
        chunkSize,
        priority,
        scheduledTime: scheduledTime ? new Date(scheduledTime) : undefined,
        filters
      };

      const response = await this.syncService.startSync(request);

      logger.info('Sync started via API', {
        jobId: response.jobId,
        dataTypes,
        status: response.status,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(200).json({
        success: true,
        data: response
      });

    } catch (error) {
      logger.error('Failed to start sync via API', {
        error: error.message,
        body: req.body,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to start sync',
        error: error.message
      });
    }
  }

  /**
   * POST /api/sync/start/:dataType
   * Start sync for a specific data type
   */
  private async startSpecificSync(req: Request, res: Response): Promise<void> {
    try {
      const { dataType } = req.params;
      const {
        forceFullSync = false,
        skipValidation = false,
        chunkSize,
        filters
      } = req.body;

      // Validate data type
      const validDataTypes: DataType[] = ['stoklar', 'cariler', 'alislar', 'satislar', 'envanter'];
      if (!validDataTypes.includes(dataType as DataType)) {
        res.status(400).json({
          success: false,
          message: `Invalid data type: ${dataType}`,
          validDataTypes
        });
        return;
      }

      const request: SyncJobRequest = {
        dataTypes: [dataType as DataType],
        forceFullSync,
        skipValidation,
        chunkSize,
        priority: 'NORMAL',
        filters
      };

      const response = await this.syncService.startSync(request);

      logger.info('Specific sync started via API', {
        jobId: response.jobId,
        dataType,
        status: response.status,
        ip: req.ip
      });

      res.status(200).json({
        success: true,
        data: response
      });

    } catch (error) {
      logger.error('Failed to start specific sync via API', {
        error: error.message,
        dataType: req.params.dataType,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to start sync',
        error: error.message
      });
    }
  }

  /**
   * GET /api/sync/status
   * Get all active sync statuses
   */
  private async getAllSyncStatuses(req: Request, res: Response): Promise<void> {
    try {
      const statuses = this.syncService.getAllSyncStatuses();

      res.status(200).json({
        success: true,
        data: statuses,
        count: statuses.length
      });

    } catch (error) {
      logger.error('Failed to get sync statuses via API', {
        error: error.message,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to get sync statuses',
        error: error.message
      });
    }
  }

  /**
   * GET /api/sync/status/:jobId
   * Get status of a specific sync job
   */
  private async getSyncStatus(req: Request, res: Response): Promise<void> {
    try {
      const { jobId } = req.params;
      const status = this.syncService.getSyncStatus(jobId);

      if (!status) {
        res.status(404).json({
          success: false,
          message: `Sync job not found: ${jobId}`
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: status
      });

    } catch (error) {
      logger.error('Failed to get sync status via API', {
        error: error.message,
        jobId: req.params.jobId,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to get sync status',
        error: error.message
      });
    }
  }

  /**
   * GET /api/sync/history
   * Get sync history
   */
  private async getSyncHistory(req: Request, res: Response): Promise<void> {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const maxLimit = 200;

      if (limit > maxLimit) {
        res.status(400).json({
          success: false,
          message: `Limit cannot exceed ${maxLimit}`
        });
        return;
      }

      const history = await this.syncService.getSyncHistory(limit);

      res.status(200).json({
        success: true,
        data: history,
        count: history.length
      });

    } catch (error) {
      logger.error('Failed to get sync history via API', {
        error: error.message,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to get sync history',
        error: error.message
      });
    }
  }

  /**
   * GET /api/sync/statistics
   * Get sync statistics
   */
  private async getSyncStatistics(req: Request, res: Response): Promise<void> {
    try {
      const statistics = await this.syncService.getSyncStatistics();

      res.status(200).json({
        success: true,
        data: statistics
      });

    } catch (error) {
      logger.error('Failed to get sync statistics via API', {
        error: error.message,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to get sync statistics',
        error: error.message
      });
    }
  }

  /**
   * POST /api/sync/cancel/:jobId
   * Cancel a running sync job
   */
  private async cancelSync(req: Request, res: Response): Promise<void> {
    try {
      const { jobId } = req.params;
      const { reason } = req.body;

      const cancelled = await this.syncService.cancelSync(jobId);

      if (!cancelled) {
        res.status(404).json({
          success: false,
          message: `Sync job not found or cannot be cancelled: ${jobId}`
        });
        return;
      }

      logger.info('Sync cancelled via API', {
        jobId,
        reason,
        ip: req.ip,
        userAgent: req.get('User-Agent')
      });

      res.status(200).json({
        success: true,
        message: 'Sync job cancelled successfully',
        jobId
      });

    } catch (error) {
      logger.error('Failed to cancel sync via API', {
        error: error.message,
        jobId: req.params.jobId,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to cancel sync',
        error: error.message
      });
    }
  }

  /**
   * GET /api/sync/health
   * Health check endpoint
   */
  private async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const health = await this.syncService.healthCheck();

      const statusCode = health.status === 'healthy' ? 200 :
                        health.status === 'degraded' ? 200 : 503;

      res.status(statusCode).json({
        success: health.status !== 'unhealthy',
        data: health
      });

    } catch (error) {
      logger.error('Health check failed via API', {
        error: error.message,
        ip: req.ip
      });

      res.status(503).json({
        success: false,
        message: 'Health check failed',
        error: error.message
      });
    }
  }

  /**
   * GET /api/sync/dashboard
   * Get dashboard data for monitoring UI
   */
  private async getDashboardData(req: Request, res: Response): Promise<void> {
    try {
      // Get comprehensive dashboard data
      const [
        statistics,
        history,
        health
      ] = await Promise.all([
        this.syncService.getSyncStatistics(),
        this.syncService.getSyncHistory(10),
        this.syncService.healthCheck()
      ]);

      const activeJobs = this.syncService.getAllSyncStatuses();

      res.status(200).json({
        success: true,
        data: {
          statistics,
          recentHistory: history,
          activeJobs,
          health,
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Failed to get dashboard data via API', {
        error: error.message,
        ip: req.ip
      });

      res.status(500).json({
        success: false,
        message: 'Failed to get dashboard data',
        error: error.message
      });
    }
  }

  getRouter(): Router {
    return this.router;
  }
}

/**
 * Middleware for API rate limiting
 */
export function createRateLimiter() {
  const requests = new Map<string, number[]>();
  const WINDOW_MS = 60000; // 1 minute
  const MAX_REQUESTS = 100; // 100 requests per minute

  return (req: Request, res: Response, next: Function) => {
    const ip = req.ip;
    const now = Date.now();
    
    if (!requests.has(ip)) {
      requests.set(ip, []);
    }
    
    const userRequests = requests.get(ip)!;
    
    // Remove old requests outside the window
    while (userRequests.length > 0 && userRequests[0] < now - WINDOW_MS) {
      userRequests.shift();
    }
    
    if (userRequests.length >= MAX_REQUESTS) {
      res.status(429).json({
        success: false,
        message: 'Rate limit exceeded',
        retryAfter: Math.ceil((userRequests[0] + WINDOW_MS - now) / 1000)
      });
      return;
    }
    
    userRequests.push(now);
    next();
  };
}

/**
 * Error handling middleware
 */
export function errorHandler(error: Error, req: Request, res: Response, next: Function) {
  logger.error('API error', {
    error: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method,
    ip: req.ip
  });

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
}