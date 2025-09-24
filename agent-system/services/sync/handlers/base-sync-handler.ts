import { 
  DataType, 
  SyncProgress, 
  ERPApiResponse, 
  PaginationParams,
  ChunkResult,
  SyncError
} from '../types';
import { ERPApiClient } from '../clients/erp-client';
import { ChunkProcessorImpl, ChunkManager } from '../utils/chunk-processor';
import { logger } from '../utils/logger';

export abstract class BaseSyncHandler<T> {
  protected dataType: DataType;
  protected erpClient: ERPApiClient;
  protected chunkSize: number;
  protected progress: SyncProgress;

  constructor(
    dataType: DataType,
    erpClient: ERPApiClient,
    chunkSize: number
  ) {
    this.dataType = dataType;
    this.erpClient = erpClient;
    this.chunkSize = chunkSize;
    this.initializeProgress();
  }

  private initializeProgress(): void {
    this.progress = {
      id: `sync_${this.dataType}_${Date.now()}`,
      dataType: this.dataType,
      status: 'PENDING',
      totalRecords: 0,
      processedRecords: 0,
      successfulRecords: 0,
      failedRecords: 0,
      currentChunk: 0,
      totalChunks: 0,
      startTime: new Date(),
      lastUpdate: new Date(),
      errorCount: 0,
    };
  }

  async sync(
    filters?: any,
    progressCallback?: (progress: SyncProgress) => void
  ): Promise<SyncProgress> {
    try {
      this.updateProgress('INITIALIZING');
      if (progressCallback) progressCallback(this.progress);

      logger.info(`Starting sync for ${this.dataType}`, { filters });

      // Get total count
      const totalCount = await this.erpClient.fetchTotalCount(this.dataType, filters);
      this.progress.totalRecords = totalCount;
      this.progress.totalChunks = Math.ceil(totalCount / this.chunkSize);

      this.updateProgress('IN_PROGRESS');
      if (progressCallback) progressCallback(this.progress);

      // Process data in chunks
      let allProcessedRecords: any[] = [];
      let currentPage = 1;
      let hasMoreData = true;

      while (hasMoreData && this.progress.status === 'IN_PROGRESS') {
        const pagination: PaginationParams = {
          page: currentPage,
          limit: this.chunkSize,
        };

        try {
          // Fetch chunk from ERP
          const response = await this.fetchData(pagination, filters);
          
          if (!response.success || !response.data || response.data.length === 0) {
            hasMoreData = false;
            break;
          }

          // Process chunk
          const chunkProcessor = new ChunkProcessorImpl<T>(
            this.dataType,
            (items: T[]) => this.processChunk(items),
            this.getRetryPolicy()
          );

          const chunkResult = await chunkProcessor.process(
            response.data,
            currentPage - 1,
            this.progress.totalChunks
          );

          // Update progress
          this.updateProgressFromChunkResult(chunkResult);
          allProcessedRecords.push(...chunkResult.processedRecords);

          if (progressCallback) progressCallback(this.progress);

          // Check if we have more data
          hasMoreData = response.data.length === this.chunkSize && 
                       response.totalPages ? currentPage < response.totalPages : true;
          
          currentPage++;

        } catch (error) {
          logger.error(`Error processing chunk ${currentPage} for ${this.dataType}`, {
            error: error.message,
            currentPage,
          });

          this.progress.errorCount++;
          this.progress.lastError = {
            id: `error_${this.dataType}_${Date.now()}`,
            timestamp: new Date(),
            errorType: 'API_ERROR',
            message: error.message,
            context: { dataType: this.dataType, currentPage },
            retryCount: 0,
            resolved: false,
          };

          // Decide whether to continue or fail
          if (this.shouldStopOnError(error)) {
            this.updateProgress('FAILED');
            break;
          }

          currentPage++;
        }
      }

      // Finalize sync
      if (this.progress.status === 'IN_PROGRESS') {
        this.updateProgress('COMPLETED');
        logger.info(`Sync completed for ${this.dataType}`, {
          totalRecords: this.progress.totalRecords,
          processedRecords: this.progress.processedRecords,
          successfulRecords: this.progress.successfulRecords,
          failedRecords: this.progress.failedRecords,
          duration: Date.now() - this.progress.startTime.getTime(),
        });
      }

      this.progress.endTime = new Date();
      if (progressCallback) progressCallback(this.progress);

      return this.progress;

    } catch (error) {
      logger.error(`Sync failed for ${this.dataType}`, { error: error.message });
      this.progress.status = 'FAILED';
      this.progress.endTime = new Date();
      this.progress.lastError = {
        id: `error_${this.dataType}_${Date.now()}`,
        timestamp: new Date(),
        errorType: 'API_ERROR',
        message: error.message,
        context: { dataType: this.dataType },
        retryCount: 0,
        resolved: false,
      };

      if (progressCallback) progressCallback(this.progress);
      return this.progress;
    }
  }

  private updateProgress(status: SyncProgress['status']): void {
    this.progress.status = status;
    this.progress.lastUpdate = new Date();
    
    // Calculate estimated time remaining
    if (status === 'IN_PROGRESS' && this.progress.processedRecords > 0) {
      const elapsed = Date.now() - this.progress.startTime.getTime();
      const rate = this.progress.processedRecords / elapsed; // records per ms
      const remaining = this.progress.totalRecords - this.progress.processedRecords;
      this.progress.estimatedTimeRemaining = rate > 0 ? remaining / rate : undefined;
      this.progress.recordsPerSecond = rate * 1000;
    }
  }

  private updateProgressFromChunkResult(chunkResult: ChunkResult): void {
    this.progress.processedRecords += chunkResult.successful + chunkResult.failed;
    this.progress.successfulRecords += chunkResult.successful;
    this.progress.failedRecords += chunkResult.failed;
    this.progress.currentChunk++;
    this.progress.errorCount += chunkResult.errors.length;
    
    if (chunkResult.errors.length > 0) {
      this.progress.lastError = chunkResult.errors[chunkResult.errors.length - 1];
    }
    
    this.updateProgress('IN_PROGRESS');
  }

  private shouldStopOnError(error: Error): boolean {
    // Stop on certain critical errors
    const criticalErrors = ['API_UNAUTHORIZED', 'API_NOT_FOUND'];
    return criticalErrors.some(criticalError => 
      error.message.includes(criticalError)
    );
  }

  getProgress(): SyncProgress {
    return { ...this.progress };
  }

  cancel(): void {
    if (this.progress.status === 'IN_PROGRESS' || this.progress.status === 'INITIALIZING') {
      this.progress.status = 'CANCELLED';
      this.progress.endTime = new Date();
      logger.info(`Sync cancelled for ${this.dataType}`);
    }
  }

  // Abstract methods to be implemented by specific handlers
  protected abstract fetchData(
    pagination: PaginationParams, 
    filters?: any
  ): Promise<ERPApiResponse<T>>;

  protected abstract processChunk(items: T[]): Promise<any[]>;

  protected abstract validateItem(item: T): boolean;

  protected abstract getRetryPolicy(): any;
}