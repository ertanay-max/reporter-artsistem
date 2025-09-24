import { ChunkProcessor, ChunkResult, SyncError, DataType, RetryPolicy } from '../types';
import { logger } from './logger';

export class ChunkProcessorImpl<T> implements ChunkProcessor<T> {
  private retryPolicy: RetryPolicy;
  
  constructor(
    private dataType: DataType,
    private processingFunction: (items: T[]) => Promise<any[]>,
    retryPolicy?: Partial<RetryPolicy>
  ) {
    this.retryPolicy = {
      maxAttempts: 3,
      initialDelay: 1000,
      maxDelay: 30000,
      backoffMultiplier: 2,
      retryableErrors: ['NETWORK_ERROR', 'API_TIMEOUT', 'DATABASE_TIMEOUT'],
      ...retryPolicy,
    };
  }

  async process(chunk: T[], chunkIndex: number, totalChunks: number): Promise<ChunkResult> {
    const startTime = Date.now();
    const errors: SyncError[] = [];
    let processedRecords: any[] = [];
    let successful = 0;
    let failed = 0;

    logger.debug(`Processing chunk ${chunkIndex + 1}/${totalChunks} for ${this.dataType}`, {
      chunkSize: chunk.length,
      dataType: this.dataType,
    });

    try {
      processedRecords = await this.processWithRetry(chunk, chunkIndex);
      successful = processedRecords.length;
      
      logger.info(`Chunk ${chunkIndex + 1}/${totalChunks} processed successfully`, {
        dataType: this.dataType,
        processed: successful,
        duration: Date.now() - startTime,
      });
    } catch (error) {
      failed = chunk.length;
      const syncError = this.createSyncError(error, chunkIndex, chunk);
      errors.push(syncError);
      
      logger.error(`Chunk ${chunkIndex + 1}/${totalChunks} processing failed`, {
        dataType: this.dataType,
        error: error.message,
        chunkIndex,
        duration: Date.now() - startTime,
      });
    }

    return {
      successful,
      failed,
      errors,
      processedRecords,
      metadata: {
        chunkIndex,
        totalChunks,
        duration: Date.now() - startTime,
        averageProcessingTime: (Date.now() - startTime) / chunk.length,
      },
    };
  }

  private async processWithRetry(chunk: T[], chunkIndex: number): Promise<any[]> {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= this.retryPolicy.maxAttempts; attempt++) {
      try {
        return await this.processingFunction(chunk);
      } catch (error) {
        lastError = error;
        
        if (attempt === this.retryPolicy.maxAttempts) {
          throw error;
        }
        
        if (!this.isRetryableError(error)) {
          throw error;
        }
        
        const delay = this.calculateRetryDelay(attempt);
        logger.warn(`Chunk processing attempt ${attempt} failed, retrying in ${delay}ms`, {
          dataType: this.dataType,
          chunkIndex,
          error: error.message,
          attempt,
          maxAttempts: this.retryPolicy.maxAttempts,
        });
        
        await this.sleep(delay);
      }
    }
    
    throw lastError;
  }

  private isRetryableError(error: Error): boolean {
    const errorMessage = error.message.toLowerCase();
    return this.retryPolicy.retryableErrors.some(retryableError =>
      errorMessage.includes(retryableError.toLowerCase())
    );
  }

  private calculateRetryDelay(attempt: number): number {
    const delay = this.retryPolicy.initialDelay * Math.pow(this.retryPolicy.backoffMultiplier, attempt - 1);
    return Math.min(delay, this.retryPolicy.maxDelay);
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private createSyncError(error: Error, chunkIndex: number, chunk: T[]): SyncError {
    return {
      id: `chunk_${this.dataType}_${chunkIndex}_${Date.now()}`,
      timestamp: new Date(),
      errorType: this.categorizeError(error),
      message: error.message,
      stackTrace: error.stack,
      context: {
        dataType: this.dataType,
        chunkIndex,
        chunkSize: chunk.length,
      },
      retryCount: 0,
      resolved: false,
    };
  }

  private categorizeError(error: Error): SyncError['errorType'] {
    const message = error.message.toLowerCase();
    
    if (message.includes('timeout') || message.includes('network')) {
      return 'NETWORK_ERROR';
    }
    if (message.includes('database') || message.includes('constraint')) {
      return 'DATABASE_ERROR';
    }
    if (message.includes('validation') || message.includes('required')) {
      return 'VALIDATION_ERROR';
    }
    if (message.includes('api') || message.includes('request')) {
      return 'API_ERROR';
    }
    
    return 'BUSINESS_LOGIC_ERROR';
  }
}

export class ChunkManager {
  static createChunks<T>(data: T[], chunkSize: number): T[][] {
    if (chunkSize <= 0) {
      throw new Error('Chunk size must be greater than 0');
    }
    
    const chunks: T[][] = [];
    for (let i = 0; i < data.length; i += chunkSize) {
      chunks.push(data.slice(i, i + chunkSize));
    }
    
    return chunks;
  }

  static calculateOptimalChunkSize(
    totalRecords: number,
    availableMemory: number,
    estimatedRecordSize: number,
    maxChunkSize: number
  ): number {
    // Calculate based on memory constraints
    const memoryBasedSize = Math.floor(availableMemory / estimatedRecordSize);
    
    // Calculate based on performance (aim for reasonable processing time)
    const performanceBasedSize = Math.min(2000, Math.max(100, totalRecords / 20));
    
    // Take the minimum of all constraints
    return Math.min(maxChunkSize, memoryBasedSize, performanceBasedSize);
  }

  static estimateProcessingTime(
    totalRecords: number,
    chunkSize: number,
    averageChunkProcessingTime: number
  ): number {
    const totalChunks = Math.ceil(totalRecords / chunkSize);
    return totalChunks * averageChunkProcessingTime;
  }

  static async processChunksSequentially<T>(
    chunks: T[][],
    processor: ChunkProcessor<T>,
    progressCallback?: (chunkIndex: number, result: ChunkResult) => void
  ): Promise<ChunkResult[]> {
    const results: ChunkResult[] = [];
    
    for (let i = 0; i < chunks.length; i++) {
      const result = await processor.process(chunks[i], i, chunks.length);
      results.push(result);
      
      if (progressCallback) {
        progressCallback(i, result);
      }
    }
    
    return results;
  }

  static async processChunksConcurrently<T>(
    chunks: T[][],
    processor: ChunkProcessor<T>,
    maxConcurrency: number = 3,
    progressCallback?: (chunkIndex: number, result: ChunkResult) => void
  ): Promise<ChunkResult[]> {
    const results: ChunkResult[] = new Array(chunks.length);
    const executing: Promise<void>[] = [];
    
    for (let i = 0; i < chunks.length; i++) {
      const chunkIndex = i;
      
      const task = processor.process(chunks[i], i, chunks.length)
        .then(result => {
          results[chunkIndex] = result;
          if (progressCallback) {
            progressCallback(chunkIndex, result);
          }
        });
      
      executing.push(task);
      
      if (executing.length >= maxConcurrency) {
        await Promise.race(executing);
        // Remove completed promises
        for (let j = executing.length - 1; j >= 0; j--) {
          if (await Promise.race([executing[j], Promise.resolve('pending')]) !== 'pending') {
            executing.splice(j, 1);
          }
        }
      }
    }
    
    await Promise.all(executing);
    return results;
  }

  static aggregateResults(results: ChunkResult[]): {
    totalSuccessful: number;
    totalFailed: number;
    totalErrors: SyncError[];
    totalProcessed: any[];
    averageProcessingTime: number;
    totalDuration: number;
  } {
    const totalSuccessful = results.reduce((sum, r) => sum + r.successful, 0);
    const totalFailed = results.reduce((sum, r) => sum + r.failed, 0);
    const totalErrors = results.flatMap(r => r.errors);
    const totalProcessed = results.flatMap(r => r.processedRecords);
    
    const durations = results.map(r => r.metadata?.duration || 0);
    const totalDuration = durations.reduce((sum, d) => sum + d, 0);
    const averageProcessingTime = durations.length > 0 ? totalDuration / durations.length : 0;
    
    return {
      totalSuccessful,
      totalFailed,
      totalErrors,
      totalProcessed,
      averageProcessingTime,
      totalDuration,
    };
  }
}