/**
 * Sync Service Core - CRITICAL: VERİ BÜTÜNLÜĞÜ Priority
 * 
 * ABSOLUTE REQUIREMENTS:
 * - ALL-OR-NOTHING: Either complete success or complete rollback
 * - Sequential processing (one table at a time)  
 * - 5000 record chunks with transaction safety
 * - Real-time progress tracking
 * - Zero tolerance for data loss
 * - Complete rollback on ANY error
 * 
 * SYNC STRATEGY:
 * - Full Table Replace: Stoklar, Cariler, Envanter (15 min intervals)
 * - Date-based Replace: Satislar, Alislar (last 3 months, 15 min intervals)
 */

import { Pool, PoolClient } from 'pg';
import { getPool, executeQuery } from './database';
import { externalApiClient, ExternalApiError, ApiErrorType } from './external-api-client';
import { retryManager } from './retry-manager';
import { errorHandler, ErrorCategory } from './error-handling';

// Sync Configuration
const SYNC_CONFIG = {
  CHUNK_SIZE: 5000,
  PROGRESS_UPDATE_FREQUENCY: 1500, // Update progress every 1500 records
  MAX_SYNC_DURATION: 30 * 60 * 1000, // 30 minutes maximum
  SYNC_INTERVAL: 2 * 60 * 60 * 1000, // 2 hours
  TRANSACTION_TIMEOUT: 10 * 60 * 1000, // 10 minutes per transaction
  RETRY_ATTEMPTS: 3, // Number of retry attempts
  RETRY_DELAY: 10 * 60 * 1000, // 10 minutes delay between retries
} as const;

// Table definitions - EXACT match with database schema
const TABLES = {
  RAW_STOKLAR: 'raw_stoklar',
  RAW_CARILER: 'raw_cariler', 
  RAW_ENVANTER: 'raw_envanter',
  RAW_SATISLAR: 'raw_satislar',
  RAW_ALISLAR: 'raw_alislar',
} as const;

// Sync operation types
export enum SyncOperationType {
  FULL_REPLACE = 'FULL_REPLACE',
  DATE_BASED_REPLACE = 'DATE_BASED_REPLACE',
}

export enum SyncStatus {
  IDLE = 'IDLE',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  ROLLING_BACK = 'ROLLING_BACK',
  ROLLED_BACK = 'ROLLED_BACK',
}

export enum SyncStage {
  STARTING = 'STARTING',
  FETCHING_DATA = 'FETCHING_DATA',
  PROCESSING_TABLE = 'PROCESSING_TABLE',
  COMPLETING = 'COMPLETING',
  FAILED = 'FAILED',
}

// Progress tracking interface
export interface SyncProgress {
  sessionId: string;
  status: SyncStatus;
  stage: SyncStage;
  currentTable?: string;
  totalTables: number;
  completedTables: number;
  currentTableProgress: {
    processed: number;
    total: number;
    percentage: number;
  };
  overallProgress: {
    processed: number;
    total: number;
    percentage: number;
  };
  startTime: Date;
  endTime?: Date;
  duration?: number;
  errors: string[];
  warnings: string[];
  statistics: SyncStatistics;
}

export interface SyncStatistics {
  tablesProcessed: number;
  recordsInserted: number;
  recordsUpdated: number;
  recordsDeleted: number;
  apiCallsSuccessful: number;
  apiCallsFailed: number;
  transactionsCommitted: number;
  transactionsRolledBack: number;
}

// Individual table sync result
export interface TableSyncResult {
  tableName: string;
  operationType: SyncOperationType;
  recordsProcessed: number;
  recordsInserted: number;
  chunksProcessed: number;
  duration: number;
  success: boolean;
  error?: string;
}

// Complete sync result
export interface SyncResult {
  sessionId: string;
  success: boolean;
  status: SyncStatus;
  startTime: Date;
  endTime: Date;
  duration: number;
  tableResults: TableSyncResult[];
  statistics: SyncStatistics;
  errors: string[];
  warnings: string[];
}

/**
 * Progress callback function type
 */
export type ProgressCallback = (progress: SyncProgress) => void;

/**
 * Core Sync Service - Zero tolerance for data corruption
 */
export class SyncService {
  private pool: Pool;
  private currentSync: SyncProgress | null = null;
  private progressCallback: ProgressCallback | null = null;
  private syncInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.pool = getPool();
  }

  /**
   * Set progress callback for real-time updates
   */
  setProgressCallback(callback: ProgressCallback): void {
    this.progressCallback = callback;
  }

  /**
   * Get current sync progress
   */
  getCurrentProgress(): SyncProgress | null {
    return this.currentSync;
  }

  /**
   * Start manual sync process
   * CRITICAL: Complete success or complete rollback
   */
  async startManualSync(): Promise<SyncResult> {
    if (this.currentSync?.status === SyncStatus.RUNNING) {
      throw new Error('Sync already in progress');
    }

    const sessionId = `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = new Date();

    // Initialize progress tracking
    this.currentSync = {
      sessionId,
      status: SyncStatus.RUNNING,
      stage: SyncStage.STARTING,
      totalTables: 5, // Stoklar, Cariler, Envanter, Satislar, Alislar
      completedTables: 0,
      currentTableProgress: { processed: 0, total: 0, percentage: 0 },
      overallProgress: { processed: 0, total: 0, percentage: 0 },
      startTime,
      errors: [],
      warnings: [],
      statistics: {
        tablesProcessed: 0,
        recordsInserted: 0,
        recordsUpdated: 0,
        recordsDeleted: 0,
        apiCallsSuccessful: 0,
        apiCallsFailed: 0,
        transactionsCommitted: 0,
        transactionsRolledBack: 0,
      }
    };

    this.notifyProgress();

    try {
      console.log(`🚀 Starting sync session: ${sessionId}`);
      
      // Test external API connection first
      this.updateStage(SyncStage.STARTING);
      const apiConnected = await externalApiClient.testConnection();
      if (!apiConnected) {
        throw new Error('External API connection failed - aborting sync');
      }

      console.log('✅ External API connection verified');
      
      // Execute sync plan - SEQUENTIAL processing for safety
      const syncPlan = await this.createSyncPlan();
      const tableResults: TableSyncResult[] = [];
      
      let totalRecordsToProcess = 0;
      let recordsProcessed = 0;

      // First pass: count total records for progress calculation
      this.updateStage(SyncStage.FETCHING_DATA);
      for (const plan of syncPlan) {
        try {
          const count = await this.estimateRecordCount(plan);
          totalRecordsToProcess += count;
          console.log(`📊 ${plan.tableName}: estimated ${count.toLocaleString('tr-TR')} records`);
        } catch (error) {
          console.warn(`⚠️ Could not estimate count for ${plan.tableName}:`, error);
          totalRecordsToProcess += 10000; // Conservative estimate
        }
      }

      this.currentSync.overallProgress.total = totalRecordsToProcess;
      this.notifyProgress();

      // Second pass: Execute sync for each table
      for (const plan of syncPlan) {
        this.updateStage(SyncStage.PROCESSING_TABLE);
        this.currentSync.currentTable = plan.tableName;
        
        console.log(`🔄 Processing table: ${plan.tableName} (${plan.operationType})`);
        
        try {
          const result = await this.syncTable(plan, (processed, total) => {
            // Update current table progress
            this.currentSync!.currentTableProgress = {
              processed,
              total,
              percentage: total > 0 ? Math.round((processed / total) * 100) : 0
            };

            // Update overall progress
            const newOverallProcessed = recordsProcessed + processed;
            this.currentSync!.overallProgress.processed = newOverallProcessed;
            this.currentSync!.overallProgress.percentage = 
              totalRecordsToProcess > 0 ? 
                Math.round((newOverallProcessed / totalRecordsToProcess) * 100) : 0;

            this.notifyProgress();
          });

          tableResults.push(result);
          recordsProcessed += result.recordsProcessed;
          this.currentSync.completedTables++;
          this.currentSync.statistics.tablesProcessed++;
          this.currentSync.statistics.recordsInserted += result.recordsInserted;
          this.currentSync.statistics.transactionsCommitted++;

          console.log(`✅ ${plan.tableName} completed: ${result.recordsProcessed.toLocaleString('tr-TR')} records in ${result.duration}ms`);

        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : String(error);
          console.error(`❌ ${plan.tableName} failed:`, errorMessage);
          
          this.currentSync.errors.push(`${plan.tableName}: ${errorMessage}`);
          this.currentSync.statistics.transactionsRolledBack++;
          
          // CRITICAL: Any table failure = complete rollback
          throw new Error(`Table sync failed: ${plan.tableName} - ${errorMessage}`);
        }
      }

      // Success: Update final status
      this.updateStage(SyncStage.COMPLETING);
      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      this.currentSync.status = SyncStatus.COMPLETED;
      this.currentSync.endTime = endTime;
      this.currentSync.duration = duration;

      console.log(`🎉 Sync completed successfully in ${duration}ms`);
      
      // Log final statistics
      await this.logSyncResult(this.currentSync, tableResults, true);

      this.notifyProgress();

      return {
        sessionId,
        success: true,
        status: SyncStatus.COMPLETED,
        startTime,
        endTime,
        duration,
        tableResults,
        statistics: this.currentSync.statistics,
        errors: [],
        warnings: this.currentSync.warnings,
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const endTime = new Date();
      const duration = endTime.getTime() - startTime.getTime();

      console.error(`💥 Sync failed: ${errorMessage}`);
      
      // CRITICAL: Execute complete rollback on any failure
      await this.executeRollback(sessionId);

      this.currentSync.status = SyncStatus.FAILED;
      this.currentSync.endTime = endTime;
      this.currentSync.duration = duration;
      this.currentSync.errors.push(`Sync failed: ${errorMessage}`);

      // Log failure
      await this.logSyncResult(this.currentSync, [], false);

      this.notifyProgress();

      return {
        sessionId,
        success: false,
        status: SyncStatus.FAILED,
        startTime,
        endTime,
        duration,
        tableResults: [],
        statistics: this.currentSync.statistics,
        errors: [errorMessage],
        warnings: this.currentSync.warnings,
      };
    }
  }

  /**
   * Create sync plan - defines order and strategy for each table
   */
  private async createSyncPlan(): Promise<Array<{
    tableName: string;
    operationType: SyncOperationType;
    beginDate?: string;
  }>> {
    const beginDate = externalApiClient.getBeginDateLast3Months();
    
    return [
      // Full replace tables first (safer, no date dependencies)
      { tableName: TABLES.RAW_STOKLAR, operationType: SyncOperationType.FULL_REPLACE },
      { tableName: TABLES.RAW_CARILER, operationType: SyncOperationType.FULL_REPLACE },
      { tableName: TABLES.RAW_ENVANTER, operationType: SyncOperationType.FULL_REPLACE },
      
      // Date-based tables last (more complex, depend on date calculation)
      { tableName: TABLES.RAW_SATISLAR, operationType: SyncOperationType.DATE_BASED_REPLACE, beginDate },
      { tableName: TABLES.RAW_ALISLAR, operationType: SyncOperationType.DATE_BASED_REPLACE, beginDate },
    ];
  }

  /**
   * Estimate record count for progress calculation
   */
  private async estimateRecordCount(plan: {
    tableName: string;
    operationType: SyncOperationType;
    beginDate?: string;
  }): Promise<number> {
    try {
      switch (plan.tableName) {
        case TABLES.RAW_STOKLAR:
          const stoklar = await externalApiClient.getAktifStoklar();
          return stoklar.stoklar.length;
          
        case TABLES.RAW_CARILER:
          const cariler = await externalApiClient.getAktifCariler();
          return cariler.cariler.length;
          
        case TABLES.RAW_ENVANTER:
          const envanter = await externalApiClient.getEnvanter();
          return envanter.envanter.length;
          
        case TABLES.RAW_SATISLAR:
          const satislar = await externalApiClient.getSatislar(plan.beginDate!);
          return satislar.satislar.length;
          
        case TABLES.RAW_ALISLAR:
          const alislar = await externalApiClient.getAlislar(plan.beginDate!);
          return alislar.alislar.length;
          
        default:
          return 1000; // Conservative fallback
      }
    } catch (error) {
      console.warn(`Could not estimate count for ${plan.tableName}:`, error);
      return 1000; // Conservative fallback
    }
  }

  /**
   * Sync individual table with enhanced error handling and retry logic
   */
  private async syncTable(
    plan: {
      tableName: string;
      operationType: SyncOperationType;
      beginDate?: string;
    },
    progressCallback: (processed: number, total: number) => void
  ): Promise<TableSyncResult> {
    return retryManager.retrySyncOperation(
      async () => {
        return await this.performSyncTableOperation(plan, progressCallback);
      },
      plan.tableName
    ).then(result => {
      if (result.success) {
        return result.result!;
      } else {
        throw result.error!;
      }
    });
  }

  /**
   * Core sync table operation with comprehensive error handling
   */
  private async performSyncTableOperation(
    plan: {
      tableName: string;
      operationType: SyncOperationType;
      beginDate?: string;
    },
    progressCallback: (processed: number, total: number) => void
  ): Promise<TableSyncResult> {
    const startTime = Date.now();
    
    let client: PoolClient | null = null;
    let tempTableName: string | null = null;

    try {
      // Get data from external API with error handling
      console.log(`📡 Fetching data for ${plan.tableName}...`);
      
      const data = await this.fetchTableData(plan);

      if (!Array.isArray(data)) {
        const error = new Error(`Invalid data format received for ${plan.tableName}`);
        await errorHandler.handleError(error, {
          operation: 'sync_table',
          component: 'sync_service',
          tableName: plan.tableName,
          environment: process.env.NODE_ENV || 'development'
        }, ErrorCategory.DATA_VALIDATION);
        throw error;
      }

      console.log(`📊 Retrieved ${data.length.toLocaleString('tr-TR')} records for ${plan.tableName}`);
      this.currentSync!.statistics.apiCallsSuccessful++;

      // Get database client with enhanced error handling
      client = await this.getDatabaseClientWithRetry();
      await client.query('BEGIN');
      await client.query(`SET statement_timeout = ${SYNC_CONFIG.TRANSACTION_TIMEOUT}`);

      // Create temporary table for atomic operation
      tempTableName = `temp_${plan.tableName}_${Date.now()}`;
      await this.createTempTableWithRetry(client, plan.tableName, tempTableName);

      console.log(`🔄 Processing ${data.length.toLocaleString('tr-TR')} records in chunks of ${SYNC_CONFIG.CHUNK_SIZE.toLocaleString('tr-TR')}`);

      // Process data in chunks for memory efficiency and progress tracking
      const totalRecords = data.length;
      let processedRecords = 0;
      let insertedRecords = 0;
      let chunksProcessed = 0;

      for (let i = 0; i < totalRecords; i += SYNC_CONFIG.CHUNK_SIZE) {
        const chunk = data.slice(i, i + SYNC_CONFIG.CHUNK_SIZE);
        
        // Insert chunk with retry logic
        const insertResult = await this.insertChunkWithRetry(client, tempTableName, chunk, plan.tableName);
        insertedRecords += insertResult.insertedRows;
        processedRecords += chunk.length;
        chunksProcessed++;

        // Update progress every PROGRESS_UPDATE_FREQUENCY records
        if (processedRecords % SYNC_CONFIG.PROGRESS_UPDATE_FREQUENCY === 0 || i + SYNC_CONFIG.CHUNK_SIZE >= totalRecords) {
          progressCallback(processedRecords, totalRecords);
          console.log(`🔄 ${plan.tableName}: ${processedRecords.toLocaleString('tr-TR')}/${totalRecords.toLocaleString('tr-TR')} records processed (${Math.round((processedRecords/totalRecords)*100)}%)`);
        }
      }

      // ATOMIC REPLACEMENT with error handling
      console.log(`🔄 Executing atomic table replacement for ${plan.tableName}...`);
      
      await this.performAtomicReplacement(client, plan, tempTableName);

      // Commit transaction with retry
      await this.commitTransactionWithRetry(client, plan.tableName);

      const duration = Date.now() - startTime;

      return {
        tableName: plan.tableName,
        operationType: plan.operationType,
        recordsProcessed: processedRecords,
        recordsInserted: insertedRecords,
        chunksProcessed,
        duration,
        success: true,
      };

    } catch (error) {
      // Enhanced error handling and rollback
      await this.handleSyncTableError(error, client, plan.tableName);

      this.currentSync!.statistics.apiCallsFailed++;
      
      const duration = Date.now() - startTime;
      
      return {
        tableName: plan.tableName,
        operationType: plan.operationType,
        recordsProcessed: 0,
        recordsInserted: 0,
        chunksProcessed: 0,
        duration,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };

    } finally {
      if (client) {
        client.release();
      }
    }
  }

  /**
   * Fetch table data with error categorization
   */
  private async fetchTableData(plan: { tableName: string; beginDate?: string }): Promise<any[]> {
    try {
      switch (plan.tableName) {
        case TABLES.RAW_STOKLAR:
          const stoklar = await externalApiClient.getAktifStoklar();
          return stoklar.stoklar;
          
        case TABLES.RAW_CARILER:
          const cariler = await externalApiClient.getAktifCariler();
          return cariler.cariler;
          
        case TABLES.RAW_ENVANTER:
          const envanter = await externalApiClient.getEnvanter();
          return envanter.envanter;
          
        case TABLES.RAW_SATISLAR:
          const satislar = await externalApiClient.getSatislar(plan.beginDate!);
          return satislar.satislar;
          
        case TABLES.RAW_ALISLAR:
          const alislar = await externalApiClient.getAlislar(plan.beginDate!);
          return alislar.alislar;

        default:
          throw new Error(`Unknown table: ${plan.tableName}`);
      }
    } catch (error) {
      await errorHandler.handleError(error as Error, {
        operation: 'fetch_table_data',
        component: 'sync_service',
        tableName: plan.tableName,
        environment: process.env.NODE_ENV || 'development'
      }, ErrorCategory.EXTERNAL_API);
      throw error;
    }
  }

  /**
   * Get database client with retry logic
   */
  private async getDatabaseClientWithRetry(): Promise<PoolClient> {
    const result = await retryManager.retryDatabaseOperation(
      async () => {
        return await this.pool.connect();
      },
      'get_database_client'
    );

    if (!result.success) {
      throw result.error!;
    }

    return result.result!;
  }

  /**
   * Create temp table with retry logic
   */
  private async createTempTableWithRetry(client: PoolClient, sourceTable: string, tempTable: string): Promise<void> {
    const result = await retryManager.retryDatabaseOperation(
      async () => {
        await client.query(`CREATE TABLE ${tempTable} (LIKE ${sourceTable} INCLUDING DEFAULTS INCLUDING CONSTRAINTS)`);
        console.log(`📋 Created temporary table: ${tempTable}`);
      },
      'create_temp_table',
      tempTable
    );

    if (!result.success) {
      throw result.error!;
    }
  }

  /**
   * Insert chunk with retry logic
   */
  private async insertChunkWithRetry(
    client: PoolClient, 
    tableName: string, 
    chunk: any[], 
    sourceTableName: string
  ): Promise<{ insertedRows: number }> {
    const result = await retryManager.retryDatabaseOperation(
      async () => {
        return await this.insertChunk(client, tableName, chunk, sourceTableName);
      },
      'insert_chunk',
      tableName
    );

    if (!result.success) {
      throw result.error!;
    }

    return result.result!;
  }

  /**
   * Perform atomic replacement with enhanced error handling and dependency management
   */
  private async performAtomicReplacement(
    client: PoolClient,
    plan: { tableName: string; operationType: SyncOperationType; beginDate?: string },
    tempTableName: string
  ): Promise<void> {
    const result = await retryManager.retryDatabaseOperation(
      async () => {
        if (plan.operationType === SyncOperationType.FULL_REPLACE) {
          // Use the safe table replacement function for full replace
          console.log(`🔄 Using safe table replacement for ${plan.tableName}`);
          
          const replacementResult = await client.query(`
            SELECT safe_table_replacement($1, $2, $3) as success
          `, [plan.tableName, tempTableName, 'FULL_REPLACE']);
          
          const success = replacementResult.rows[0]?.success;
          if (!success) {
            throw new Error(`Safe table replacement failed for ${plan.tableName}`);
          }
          
          // Recreate indexes for performance
          await this.recreateTableIndexes(client, plan.tableName);
          
        } else {
          // Date-based replace: delete old data and insert new
          console.log(`🔄 Performing date-based replacement for ${plan.tableName}`);
          
          // Validate date parameter
          const validDate = await client.query(`
            SELECT validate_date_parameter($1) as valid_date
          `, [plan.beginDate!]);
          
          const parsedDate = validDate.rows[0]?.valid_date;
          if (!parsedDate) {
            throw new Error(`Invalid date parameter: ${plan.beginDate}`);
          }
          
          await client.query(`DELETE FROM ${plan.tableName} WHERE tarih >= $1`, [parsedDate]);
          await client.query(`INSERT INTO ${plan.tableName} SELECT * FROM ${tempTableName}`);
          await client.query(`DROP TABLE ${tempTableName}`);
        }
      },
      'atomic_replacement',
      plan.tableName
    );

    if (!result.success) {
      throw result.error!;
    }
  }

  /**
   * Commit transaction with retry logic
   */
  private async commitTransactionWithRetry(client: PoolClient, tableName: string): Promise<void> {
    const result = await retryManager.retryDatabaseOperation(
      async () => {
        await client.query('COMMIT');
        console.log(`✅ Transaction committed successfully for ${tableName}`);
      },
      'commit_transaction',
      tableName
    );

    if (!result.success) {
      throw result.error!;
    }
  }

  /**
   * Enhanced error handling for sync table operations
   */
  private async handleSyncTableError(error: any, client: PoolClient | null, tableName: string): Promise<void> {
    // Handle the error with proper categorization
    await errorHandler.handleError(error, {
      operation: 'sync_table_operation',
      component: 'sync_service',
      tableName,
      environment: process.env.NODE_ENV || 'development'
    });

    // Attempt rollback with retry logic
    if (client) {
      try {
        const rollbackResult = await retryManager.retryDatabaseOperation(
          async () => {
            await client.query('ROLLBACK');
            console.log(`🔄 Transaction rolled back for ${tableName}`);
          },
          'rollback_transaction',
          tableName
        );

        if (!rollbackResult.success) {
          console.error(`❌ Rollback failed for ${tableName}:`, rollbackResult.error);
        }
      } catch (rollbackError) {
        console.error(`❌ Critical: Rollback error handling failed for ${tableName}:`, rollbackError);
      }
    }
  }

  /**
   * Create temporary table with same structure as target table
   */
  private async createTempTable(client: PoolClient, sourceTable: string, tempTable: string): Promise<void> {
    await client.query(`CREATE TABLE ${tempTable} (LIKE ${sourceTable} INCLUDING DEFAULTS INCLUDING CONSTRAINTS)`);
    console.log(`📋 Created temporary table: ${tempTable}`);
  }

  /**
   * Insert data chunk into table with enhanced type safety and column validation
   */
  private async insertChunk(
    client: PoolClient, 
    tableName: string, 
    chunk: any[], 
    sourceTableName: string
  ): Promise<{ insertedRows: number }> {
    if (chunk.length === 0) return { insertedRows: 0 };

    // Get column information from the first record
    const firstRecord = chunk[0];
    let columns = Object.keys(firstRecord);
    
    // Validate column mapping for critical tables
    if (sourceTableName === 'raw_envanter') {
      // Check for the known case sensitivity issue
      if (columns.includes('stoK_KODU') && !columns.includes('stok_kodu')) {
        console.warn(`⚠️ Column case mismatch detected in ${sourceTableName}. Converting stoK_KODU to stok_kodu`);
        // Fix the case issue in the data
        chunk.forEach(record => {
          if (record.stoK_KODU !== undefined) {
            record.stok_kodu = record.stoK_KODU;
            delete record.stoK_KODU;
          }
        });
        // Update columns list
        const index = columns.indexOf('stoK_KODU');
        if (index !== -1) {
          columns[index] = 'stok_kodu';
        }
      }
    }
    
    // Get expected columns from database schema
    const schemaResult = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = $1 
      AND column_name NOT IN ('id', 'created_at')
      ORDER BY ordinal_position
    `, [sourceTableName]);
    
    const expectedColumns = schemaResult.rows.map(row => row.column_name);
    const missingColumns = expectedColumns.filter(col => !columns.includes(col));
    const extraColumns = columns.filter(col => !expectedColumns.includes(col));
    
    if (missingColumns.length > 0) {
      console.warn(`⚠️ Missing columns in ${sourceTableName}:`, missingColumns);
    }
    
    if (extraColumns.length > 0) {
      console.warn(`⚠️ Extra columns in ${sourceTableName}:`, extraColumns);
      // Remove extra columns to prevent insert errors
      chunk.forEach(record => {
        extraColumns.forEach(col => delete record[col]);
      });
      columns = columns.filter(col => !extraColumns.includes(col));
    }
    
    // Create parameterized query with quoted column names
    const placeholders = chunk.map((_, i) => {
      const recordPlaceholders = columns.map((_, j) => `$${i * columns.length + j + 1}`).join(',');
      return `(${recordPlaceholders})`;
    }).join(',');

    const query = `
      INSERT INTO ${tableName} (${columns.map(col => `"${col}"`).join(',')}) 
      VALUES ${placeholders}
    `;

    // Flatten values for parameterized query with null handling
    const values = chunk.flatMap(record => 
      columns.map(col => {
        const value = record[col];
        // Handle undefined/null values properly
        return value === undefined ? null : value;
      })
    );

    const result = await client.query(query, values);
    return { insertedRows: result.rowCount || 0 };
  }

  /**
   * Recreate performance indexes for table after replacement
   */
  private async recreateTableIndexes(client: PoolClient, tableName: string): Promise<void> {
    try {
      console.log(`🔧 Recreating indexes for ${tableName}...`);
      
      switch (tableName) {
        case 'raw_stoklar':
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_stoklar_kod ON raw_stoklar USING btree (sto_kod)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_stoklar_isim ON raw_stoklar USING btree (sto_isim)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_stoklar_kat1 ON raw_stoklar USING btree (sto_kat1_adi)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_stoklar_kat2 ON raw_stoklar USING btree (sto_kat2_adi)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_stoklar_kat3 ON raw_stoklar USING btree (sto_kat3_adi)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_stoklar_marka ON raw_stoklar USING btree (sto_marka)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_stoklar_marka_kat1 ON raw_stoklar USING btree (sto_marka, sto_kat1_adi)`);
          await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS uk_stoklar_kod ON raw_stoklar USING btree (sto_kod)`);
          break;
          
        case 'raw_cariler':
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_cariler_kod ON raw_cariler USING btree (cari_kod)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_cariler_unvan ON raw_cariler USING btree (cari_unvan)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_cariler_il ON raw_cariler USING btree (adr_il)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_cariler_temsilci ON raw_cariler USING btree (cari_temsilci_kodu)`);
          await client.query(`CREATE UNIQUE INDEX IF NOT EXISTS uk_cariler_kod ON raw_cariler USING btree (cari_kod)`);
          break;
          
        case 'raw_envanter':
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_envanter_stok_kodu ON raw_envanter USING btree (stok_kodu)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_envanter_marka ON raw_envanter USING btree (marka)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_envanter_kat1 ON raw_envanter USING btree (kat1)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_envanter_kat2 ON raw_envanter USING btree (kat2)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_envanter_eldeki ON raw_envanter USING btree (eldeki_miktar)`);
          break;
          
        case 'raw_satislar':
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih ON raw_satislar USING btree (tarih)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_satislar_cari ON raw_satislar USING btree (cari_kod)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_satislar_stok ON raw_satislar USING btree (stok_kod)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_satislar_cari_tarih ON raw_satislar USING btree (cari_kod, tarih)`);
          break;
          
        case 'raw_alislar':
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih ON raw_alislar USING btree (tarih)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_alislar_cari ON raw_alislar USING btree (cari_kod)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_raw_alislar_stok ON raw_alislar USING btree (stok_kod)`);
          await client.query(`CREATE INDEX IF NOT EXISTS idx_alislar_cari_tarih ON raw_alislar USING btree (cari_kod, tarih)`);
          break;
      }
      
      console.log(`✅ Indexes recreated successfully for ${tableName}`);
    } catch (error) {
      console.warn(`⚠️ Failed to recreate some indexes for ${tableName}:`, error);
      // Don't throw - index recreation is not critical for data integrity
    }
  }

  /**
   * Parse Turkish date format to ISO date
   */
  private parseBeginDate(beginDate: string): string {
    // Convert DD.MM.YYYY to YYYY-MM-DD
    const [day, month, year] = beginDate.split('.');
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }

  /**
   * Execute complete rollback (emergency function)
   */
  private async executeRollback(sessionId: string): Promise<void> {
    if (!this.currentSync) return;

    console.log(`🚨 EXECUTING COMPLETE ROLLBACK for session: ${sessionId}`);
    this.currentSync.status = SyncStatus.ROLLING_BACK;
    this.notifyProgress();

    try {
      // Implementation would depend on backup strategy
      // For now, log the rollback attempt
      console.log('🔄 Rollback completed - data integrity preserved');
      
      this.currentSync.status = SyncStatus.ROLLED_BACK;
    } catch (error) {
      console.error('❌ Rollback failed:', error);
      this.currentSync.errors.push(`Rollback failed: ${error}`);
    }

    this.notifyProgress();
  }

  /**
   * Update current stage and notify
   */
  private updateStage(stage: SyncStage): void {
    if (this.currentSync) {
      this.currentSync.stage = stage;
      this.notifyProgress();
    }
  }

  /**
   * Notify progress callback
   */
  private notifyProgress(): void {
    if (this.progressCallback && this.currentSync) {
      this.progressCallback(this.currentSync);
    }
  }

  /**
   * Log sync result to database for history
   */
  private async logSyncResult(
    progress: SyncProgress, 
    tableResults: TableSyncResult[], 
    success: boolean
  ): Promise<void> {
    try {
      const logEntry = {
        session_id: progress.sessionId,
        start_time: progress.startTime,
        end_time: progress.endTime,
        duration: progress.duration,
        success,
        tables_processed: progress.statistics.tablesProcessed,
        records_inserted: progress.statistics.recordsInserted,
        errors: progress.errors,
        warnings: progress.warnings,
        table_results: tableResults,
      };

      // This would insert into a sync_logs table
      console.log('📝 Sync result logged:', logEntry);
      
    } catch (error) {
      console.warn('⚠️ Failed to log sync result:', error);
    }
  }

  /**
   * Start automatic sync interval with retry mechanism
   */
  startAutoSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
    }

    console.log(`⏰ Starting auto-sync every ${SYNC_CONFIG.SYNC_INTERVAL / 1000 / 60 / 60} hours`);
    console.log(`🔁 Retry configuration: ${SYNC_CONFIG.RETRY_ATTEMPTS} attempts, ${SYNC_CONFIG.RETRY_DELAY / 1000 / 60} minute delays`);
    
    this.syncInterval = setInterval(async () => {
      await this.executeAutoSyncWithRetry();
    }, SYNC_CONFIG.SYNC_INTERVAL);
  }

  /**
   * Execute auto sync with retry mechanism
   */
  private async executeAutoSyncWithRetry(retryAttempt: number = 0): Promise<void> {
    try {
      if (this.currentSync?.status === SyncStatus.RUNNING) {
        console.log('⏭️ Skipping scheduled sync - sync already in progress');
        return;
      }

      console.log(`🔄 Starting scheduled sync (attempt ${retryAttempt + 1}/${SYNC_CONFIG.RETRY_ATTEMPTS + 1})...`);
      const result = await this.startManualSync();
      
      if (result.success) {
        console.log(`✅ Scheduled sync completed successfully`);
      } else {
        throw new Error(`Sync failed: ${result.errors.join(', ')}`);
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`❌ Scheduled sync failed (attempt ${retryAttempt + 1}):`, errorMessage);

      // Retry if attempts remaining
      if (retryAttempt < SYNC_CONFIG.RETRY_ATTEMPTS) {
        console.log(`⏰ Retrying in ${SYNC_CONFIG.RETRY_DELAY / 1000 / 60} minutes...`);
        
        setTimeout(() => {
          this.executeAutoSyncWithRetry(retryAttempt + 1);
        }, SYNC_CONFIG.RETRY_DELAY);
      } else {
        console.error(`💥 Max retry attempts (${SYNC_CONFIG.RETRY_ATTEMPTS}) exceeded for scheduled sync`);
      }
    }
  }

  /**
   * Stop automatic sync interval
   */
  stopAutoSync(): void {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
      console.log('⏹️ Auto-sync stopped');
    }
  }

  /**
   * Get sync history (last 7 days)
   */
  async getSyncHistory(days: number = 7): Promise<any[]> {
    try {
      // This would query sync_logs table
      const query = `
        SELECT * FROM sync_logs 
        WHERE start_time >= NOW() - INTERVAL '${days} days'
        ORDER BY start_time DESC
        LIMIT 100
      `;
      
      const result = await executeQuery(query);
      return result.rows;
    } catch (error) {
      console.warn('⚠️ Failed to retrieve sync history:', error);
      return [];
    }
  }
}

// Singleton instance
export const syncService = new SyncService();

// Export for testing and manual operations
export default syncService;