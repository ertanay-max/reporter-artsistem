import { 
  SyncJobRequest, 
  SyncJobResponse, 
  SyncProgress, 
  DataType, 
  SyncStatus,
  SyncError
} from './types';
import { getConfigForEnvironment, validateConfig } from './config';
import { ERPApiClient } from './clients/erp-client';
import { DatabaseService } from './database/database-service';
import { StokSyncHandler } from './handlers/stok-sync-handler';
import { SatisSyncHandler } from './handlers/satis-sync-handler';
import { EnvanterSyncHandler } from './handlers/envanter-sync-handler';
import { CarilerSyncHandler } from './handlers/cariler-sync-handler';
import { AlisSyncHandler } from './handlers/alis-sync-handler';
import { SyncMonitor } from './monitoring/sync-monitor';
import { logger } from './utils/logger';
import { EventEmitter } from 'events';

export class SyncService extends EventEmitter {
  private config = getConfigForEnvironment();
  private erpClient: ERPApiClient;
  private databaseService: DatabaseService;
  private syncMonitor: SyncMonitor;
  private activeJobs: Map<string, SyncProgress> = new Map();
  private jobQueue: SyncJobRequest[] = [];
  private isProcessingQueue = false;

  // Sync handlers
  private stokHandler: StokSyncHandler;
  private satisHandler: SatisSyncHandler;
  private envanterHandler: EnvanterSyncHandler;
  private carilerHandler: CarilerSyncHandler;
  private alisHandler: AlisSyncHandler;

  constructor(databaseService?: DatabaseService) {
    super();
    
    try {
      validateConfig(this.config);
      
      this.erpClient = new ERPApiClient(
        this.config.erp.baseUrl,
        this.config.erp.timeout,
        this.config.erp.retryAttempts,
        this.config.erp.retryDelay,
        this.config.erp.username,
        this.config.erp.password
      );
      
      this.databaseService = databaseService || new DatabaseService();
      this.syncMonitor = new SyncMonitor(this.databaseService);
      
      // Initialize handlers
      this.stokHandler = new StokSyncHandler(
        this.erpClient,
        this.databaseService,
        this.config.chunks.sizes.stoklar
      );
      
      this.satisHandler = new SatisSyncHandler(
        this.erpClient,
        this.databaseService,
        this.config.chunks.sizes.satislar
      );
      
      this.envanterHandler = new EnvanterSyncHandler(
        this.erpClient,
        this.databaseService,
        this.config.chunks.sizes.envanter || 100
      );
      
      this.carilerHandler = new CarilerSyncHandler(
        this.erpClient,
        this.databaseService,
        this.config.chunks.sizes.cariler || 200
      );
      
      this.alisHandler = new AlisSyncHandler(
        this.erpClient,
        this.databaseService,
        this.config.chunks.sizes.alislar || 150
      );
      
      logger.info('SyncService initialized successfully', {
        erpUrl: this.config.erp.baseUrl,
        chunkSizes: this.config.chunks.sizes,
      });
      
    } catch (error) {
      logger.error('Failed to initialize SyncService', { error: error.message });
      throw error;
    }
  }

  /**
   * Start a new sync job
   */
  async startSync(request: SyncJobRequest): Promise<SyncJobResponse> {
    const jobId = `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    logger.info('Starting sync job', { jobId, request });

    try {
      // Validate request
      this.validateSyncRequest(request);
      
      // Check if ERP is accessible
      const isConnected = await this.erpClient.checkConnection();
      if (!isConnected) {
        throw new Error('ERP API is not accessible');
      }
      
      // Check for conflicting jobs
      if (this.hasConflictingJob(request.dataTypes)) {
        return {
          jobId,
          status: 'FAILED',
          message: 'Conflicting sync job is already running for one or more data types',
          dataTypes: request.dataTypes,
        };
      }
      
      // Add to queue or start immediately
      const queuedRequest = { ...request, jobId };
      
      if (request.scheduledTime && request.scheduledTime > new Date()) {
        this.scheduleJob(queuedRequest);
        return {
          jobId,
          status: 'PENDING',
          message: `Sync job scheduled for ${request.scheduledTime.toISOString()}`,
          dataTypes: request.dataTypes,
        };
      } else {
        this.jobQueue.push(queuedRequest);
        this.processQueue();
        
        return {
          jobId,
          status: 'INITIALIZING',
          message: 'Sync job started',
          dataTypes: request.dataTypes,
          estimatedDuration: this.estimateSyncDuration(request.dataTypes),
        };
      }
      
    } catch (error) {
      logger.error('Failed to start sync job', { jobId, error: error.message });
      return {
        jobId,
        status: 'FAILED',
        message: error.message,
        dataTypes: request.dataTypes,
      };
    }
  }

  /**
   * Get status of a specific sync job
   */
  getSyncStatus(jobId: string): SyncProgress | null {
    return this.activeJobs.get(jobId) || null;
  }

  /**
   * Get status of all active sync jobs
   */
  getAllSyncStatuses(): SyncProgress[] {
    return Array.from(this.activeJobs.values());
  }

  /**
   * Cancel a running sync job
   */
  async cancelSync(jobId: string): Promise<boolean> {
    const progress = this.activeJobs.get(jobId);
    if (!progress) {
      return false;
    }

    if (progress.status === 'IN_PROGRESS' || progress.status === 'INITIALIZING') {
      progress.status = 'CANCELLED';
      progress.endTime = new Date();
      
      // Cancel the specific handler
      const handler = this.getHandlerForDataType(progress.dataType);
      if (handler) {
        handler.cancel();
      }
      
      this.emit('syncCancelled', progress);
      logger.info('Sync job cancelled', { jobId, dataType: progress.dataType });
      
      return true;
    }
    
    return false;
  }

  /**
   * Process the job queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessingQueue || this.jobQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    try {
      while (this.jobQueue.length > 0) {
        const job = this.jobQueue.shift();
        if (job) {
          await this.executeJob(job);
        }
      }
    } finally {
      this.isProcessingQueue = false;
    }
  }

  /**
   * Execute a sync job
   */
  private async executeJob(request: SyncJobRequest & { jobId: string }): Promise<void> {
    const { jobId, dataTypes, filters } = request;
    
    logger.info('Executing sync job', { jobId, dataTypes });

    // Process each data type
    for (const dataType of dataTypes) {
      if (this.hasConflictingJob([dataType])) {
        logger.warn('Skipping data type due to conflicting job', { jobId, dataType });
        continue;
      }

      const handler = this.getHandlerForDataType(dataType);
      if (!handler) {
        logger.error('No handler found for data type', { jobId, dataType });
        continue;
      }

      try {
        // Create progress tracking
        const initialProgress = handler.getProgress();
        initialProgress.id = `${jobId}_${dataType}`;
        this.activeJobs.set(initialProgress.id, initialProgress);

        // Start sync with progress callback
        const finalProgress = await handler.sync(filters, (progress) => {
          this.activeJobs.set(progress.id, progress);
          this.emit('syncProgress', progress);
        });

        // Log results to database
        await this.syncMonitor.logSyncResult(finalProgress);
        
        this.emit('syncCompleted', finalProgress);
        
        // Clean up completed job
        setTimeout(() => {
          this.activeJobs.delete(finalProgress.id);
        }, 30000); // Keep for 30 seconds after completion

      } catch (error) {
        logger.error('Sync job execution failed', { 
          jobId, 
          dataType, 
          error: error.message 
        });

        const errorProgress = handler.getProgress();
        errorProgress.status = 'FAILED';
        errorProgress.endTime = new Date();
        errorProgress.lastError = {
          id: `error_${Date.now()}`,
          timestamp: new Date(),
          errorType: 'API_ERROR',
          message: error.message,
          context: { jobId, dataType },
          retryCount: 0,
          resolved: false,
        };

        await this.syncMonitor.logSyncResult(errorProgress);
        this.emit('syncFailed', errorProgress);
      }
    }
  }

  /**
   * Get appropriate handler for data type
   */
  private getHandlerForDataType(dataType: DataType): any {
    switch (dataType) {
      case 'stoklar':
        return this.stokHandler;
      case 'satislar':
        return this.satisHandler;
      case 'envanter':
        return this.envanterHandler;
      case 'cariler':
        return this.carilerHandler;
      case 'alislar':
        return this.alisHandler;
      default:
        return null;
    }
  }

  /**
   * Check if there are conflicting jobs
   */
  private hasConflictingJob(dataTypes: DataType[]): boolean {
    const activeDataTypes = Array.from(this.activeJobs.values())
      .filter(job => job.status === 'IN_PROGRESS' || job.status === 'INITIALIZING')
      .map(job => job.dataType);

    return dataTypes.some(dataType => activeDataTypes.includes(dataType));
  }

  /**
   * Validate sync request
   */
  private validateSyncRequest(request: SyncJobRequest): void {
    if (!request.dataTypes || request.dataTypes.length === 0) {
      throw new Error('Data types are required');
    }

    const validDataTypes: DataType[] = ['stoklar', 'cariler', 'alislar', 'satislar', 'envanter'];
    const invalidTypes = request.dataTypes.filter(type => !validDataTypes.includes(type));
    
    if (invalidTypes.length > 0) {
      throw new Error(`Invalid data types: ${invalidTypes.join(', ')}`);
    }

    if (request.chunkSize && (request.chunkSize <= 0 || request.chunkSize > this.config.chunks.maxSize)) {
      throw new Error(`Chunk size must be between 1 and ${this.config.chunks.maxSize}`);
    }
  }

  /**
   * Estimate sync duration
   */
  private estimateSyncDuration(dataTypes: DataType[]): number {
    // Base estimates in milliseconds (these would be refined based on historical data)
    const estimates = {
      stoklar: 60000,    // 1 minute
      cariler: 30000,    // 30 seconds
      alislar: 300000,   // 5 minutes
      satislar: 300000,  // 5 minutes
      envanter: 120000,  // 2 minutes
    };

    return dataTypes.reduce((total, dataType) => {
      return total + (estimates[dataType] || 60000);
    }, 0);
  }

  /**
   * Schedule a job for later execution
   */
  private scheduleJob(request: SyncJobRequest & { jobId: string }): void {
    const delay = request.scheduledTime!.getTime() - Date.now();
    
    setTimeout(() => {
      this.jobQueue.push(request);
      this.processQueue();
    }, delay);

    logger.info('Sync job scheduled', { 
      jobId: request.jobId, 
      scheduledTime: request.scheduledTime 
    });
  }

  /**
   * Get sync statistics
   */
  async getSyncStatistics(): Promise<any> {
    return await this.syncMonitor.getSyncStatistics();
  }

  /**
   * Get sync history
   */
  async getSyncHistory(limit: number = 50): Promise<any[]> {
    return await this.syncMonitor.getSyncHistory(limit);
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    erpConnection: boolean;
    databaseConnection: boolean;
    activeJobs: number;
    queuedJobs: number;
  }> {
    const erpConnection = await this.erpClient.checkConnection();
    const databaseConnection = await this.databaseService.checkConnection();
    
    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
    
    if (!erpConnection || !databaseConnection) {
      status = 'unhealthy';
    } else if (this.activeJobs.size > 5 || this.jobQueue.length > 10) {
      status = 'degraded';
    }

    return {
      status,
      erpConnection,
      databaseConnection,
      activeJobs: this.activeJobs.size,
      queuedJobs: this.jobQueue.length,
    };
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    // Cancel all active jobs
    for (const [jobId] of this.activeJobs) {
      await this.cancelSync(jobId);
    }

    // Clear queue
    this.jobQueue.length = 0;

    // Close database connections
    await this.databaseService.close();

    logger.info('SyncService cleanup completed');
  }
}