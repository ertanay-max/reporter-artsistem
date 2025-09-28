/**
 * Individual Table Sync API Endpoint
 * 
 * Provides single table sync operations for targeted updates
 * Supports all sync operations: Stoklar, Cariler, Envanter, Satislar, Alislar
 */

import { NextRequest, NextResponse } from 'next/server';
import { syncService, SyncOperationType, TableSyncResult } from '@/lib/sync-service';
import { externalApiClient } from '@/lib/external-api-client';
import { Pool, PoolClient } from 'pg';
import { getPool } from '@/lib/database';
import { validateSyncOperation, performSafetyCheck, logValidationResult } from '@/lib/sync-validation';

// Table configuration mapping
const TABLE_CONFIG = {
  'stoklar': {
    tableName: 'raw_stoklar',
    operationType: SyncOperationType.FULL_REPLACE,
    apiMethod: 'getAktifStoklar',
    dataKey: 'stoklar'
  },
  'cariler': {
    tableName: 'raw_cariler',
    operationType: SyncOperationType.FULL_REPLACE,
    apiMethod: 'getAktifCariler',
    dataKey: 'cariler'
  },
  'envanter': {
    tableName: 'raw_envanter',
    operationType: SyncOperationType.FULL_REPLACE,
    apiMethod: 'getEnvanter',
    dataKey: 'envanter'
  },
  'satislar': {
    tableName: 'raw_satislar',
    operationType: SyncOperationType.DATE_BASED_REPLACE,
    apiMethod: 'getSatislar',
    dataKey: 'satislar'
  },
  'alislar': {
    tableName: 'raw_alislar',
    operationType: SyncOperationType.DATE_BASED_REPLACE,
    apiMethod: 'getAlislar',
    dataKey: 'alislar'
  }
} as const;

type TableName = keyof typeof TABLE_CONFIG;

interface SyncTableRequest {
  beginDate?: string; // Required for date-based tables
  chunkSize?: number; // Override default chunk size
}

interface SyncTableResponse {
  success: boolean;
  tableName: string;
  operationType: SyncOperationType;
  recordsProcessed: number;
  recordsInserted: number;
  duration: number;
  startTime: string;
  endTime: string;
  error?: string;
  warnings?: string[];
  validationInfo?: {
    rule: '90-day-rule';
    validated: boolean;
    action: 'allow' | 'deny' | 'adjust' | 'warn';
    warnings: string[];
    safetyChecks: {
      safe: boolean;
      warnings: string[];
      recommendations: string[];
    };
    boundaryInfo: {
      rule: '90-day-rule';
      timestamp: string;
      permanentCutoff: string;
      syncWindow: { startDate: string; endDate: string };
    };
  };
}

/**
 * POST /api/sync/table/[tableName]
 * Sync individual table
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ tableName: string }> }
) {
  const startTime = new Date();
  
  try {
    const resolvedParams = await params;
    const tableName = resolvedParams.tableName.toLowerCase() as TableName;
    
    // Validate table name
    if (!TABLE_CONFIG[tableName]) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Invalid table name: ${tableName}. Supported tables: ${Object.keys(TABLE_CONFIG).join(', ')}` 
        },
        { status: 400 }
      );
    }

    const config = TABLE_CONFIG[tableName];
    
    // Parse request body
    let requestData: SyncTableRequest = {};
    try {
      const body = await request.text();
      if (body) {
        requestData = JSON.parse(body);
      }
    } catch (parseError) {
      console.warn('⚠️ Invalid JSON in request body, using defaults');
    }

    // Perform 90-day rule validation and safety checks
    const syncRequest = {
      tableName,
      operation: config.operationType === SyncOperationType.FULL_REPLACE ? 'full_replace' as const : 'date_based_replace' as const,
      beginDate: requestData.beginDate,
      userRequested: !!requestData.beginDate
    };
    
    const validation = validateSyncOperation(syncRequest);
    const safetyCheck = performSafetyCheck(syncRequest);
    
    // Log validation results
    logValidationResult(syncRequest, validation);
    
    // Handle validation results
    if (!validation.valid && validation.action === 'deny') {
      return NextResponse.json({
        success: false,
        error: 'SYNC_VALIDATION_FAILED',
        message: validation.reason,
        validationDetails: {
          rule: '90-day-rule',
          action: validation.action,
          warnings: validation.warnings,
          blockers: safetyCheck.blockers,
          recommendations: safetyCheck.recommendations
        },
        metadata: validation.metadata
      }, { status: 400 });
    }
    
    // Apply adjustments if recommended
    if (validation.action === 'adjust' && validation.adjustedValue) {
      if (validation.adjustedValue.beginDate) {
        requestData.beginDate = validation.adjustedValue.beginDate;
        console.log(`📅 Applied 90-day rule adjustment for ${tableName}: ${requestData.beginDate}`);
      }
      if (validation.adjustedValue.operation) {
        console.log(`🔄 Operation adjusted from ${config.operationType} to ${validation.adjustedValue.operation}`);
      }
    }
    
    // Validate date-based requirements (legacy compatibility)
    if (config.operationType === SyncOperationType.DATE_BASED_REPLACE && !requestData.beginDate) {
      // Use 90-day window for permanent tables (satislar, alislar)
      requestData.beginDate = externalApiClient.getOptimalBeginDate(tableName);
      console.log(`📅 Auto-generated 90-day begin date for ${tableName}: ${requestData.beginDate}`);
    }

    console.log(`🚀 Starting individual table sync: ${config.tableName}`);
    console.log(`📋 Operation type: ${config.operationType}`);
    if (requestData.beginDate) {
      console.log(`📅 Begin date: ${requestData.beginDate}`);
      
      // Log 90-day rule information for permanent tables
      if (['satislar', 'alislar'].includes(tableName)) {
        const { getPermanentDataCutoff } = await import('@/lib/sync-boundaries');
        const cutoff = getPermanentDataCutoff();
        console.log(`🗓️ 90-day rule active - Permanent data cutoff: ${cutoff}`);
      }
    }

    // Log safety check results
    if (!safetyCheck.safe) {
      console.warn('⚠️ Sync safety check failed:', {
        tableName,
        blockers: safetyCheck.blockers,
        warnings: safetyCheck.warnings
      });
    }
    
    if (safetyCheck.warnings.length > 0) {
      console.warn('⚠️ Sync safety warnings:', safetyCheck.warnings);
    }
    
    // Check if main sync is running
    const currentProgress = syncService.getCurrentProgress();
    if (currentProgress?.status === 'RUNNING') {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Cannot sync individual table while full sync is in progress',
          mainSyncStatus: currentProgress.status,
          mainSyncStage: currentProgress.stage,
          safetyInfo: {
            warnings: safetyCheck.warnings,
            recommendations: safetyCheck.recommendations
          }
        },
        { status: 409 }
      );
    }

    // Execute single table sync
    const result = await syncSingleTable(config, requestData);
    const endTime = new Date();

    const response: SyncTableResponse = {
      success: result.success,
      tableName: config.tableName,
      operationType: config.operationType,
      recordsProcessed: result.recordsProcessed,
      recordsInserted: result.recordsInserted,
      duration: endTime.getTime() - startTime.getTime(),
      startTime: startTime.toISOString(),
      endTime: endTime.toISOString(),
      validationInfo: {
        rule: '90-day-rule',
        validated: true,
        action: validation.action,
        warnings: validation.warnings,
        safetyChecks: {
          safe: safetyCheck.safe,
          warnings: safetyCheck.warnings,
          recommendations: safetyCheck.recommendations
        },
        boundaryInfo: validation.metadata
      }
    };

    if (!result.success && result.error) {
      response.error = result.error;
    }

    if (result.warnings && result.warnings.length > 0) {
      response.warnings = result.warnings;
    }

    const status = result.success ? 200 : 500;
    return NextResponse.json(response, { status });

  } catch (error) {
    const endTime = new Date();
    const errorMessage = error instanceof Error ? error.message : String(error);
    
    console.error(`💥 Table sync API error:`, errorMessage);

    return NextResponse.json(
      {
        success: false,
        error: `Table sync failed: ${errorMessage}`,
        duration: endTime.getTime() - startTime.getTime(),
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString()
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/sync/table/[tableName]
 * Get table sync information and status
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ tableName: string }> }
) {
  try {
    const { tableName: rawTableName } = await params;
    const tableName = rawTableName.toLowerCase() as TableName;
    
    // Validate table name
    if (!TABLE_CONFIG[tableName]) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Invalid table name: ${tableName}. Supported tables: ${Object.keys(TABLE_CONFIG).join(', ')}` 
        },
        { status: 400 }
      );
    }

    const config = TABLE_CONFIG[tableName];
    
    // Get table statistics
    const stats = await getTableStatistics(config.tableName);
    
    // Get current sync status
    const currentProgress = syncService.getCurrentProgress();
    const isTableSyncing = currentProgress?.currentTable === config.tableName;

    return NextResponse.json({
      success: true,
      tableName: config.tableName,
      operationType: config.operationType,
      statistics: stats,
      syncStatus: {
        isMainSyncRunning: currentProgress?.status === 'RUNNING',
        isThisTableSyncing: isTableSyncing,
        currentProgress: isTableSyncing ? currentProgress.currentTableProgress : null
      }
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`💥 Table info API error:`, errorMessage);

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}

/**
 * Sync single table with complete transaction safety
 */
async function syncSingleTable(
  config: typeof TABLE_CONFIG[TableName],
  requestData: SyncTableRequest
): Promise<{
  success: boolean;
  recordsProcessed: number;
  recordsInserted: number;
  error?: string;
  warnings?: string[];
}> {
  const pool = getPool();
  let client: PoolClient | null = null;
  let tempTableName: string | null = null;
  const warnings: string[] = [];

  try {
    console.log(`📡 Fetching data for ${config.tableName}...`);
    
    // Get data from external API
    let data: any[] = [];
    
    switch (config.apiMethod) {
      case 'getAktifStoklar':
        const stoklar = await externalApiClient.getAktifStoklar();
        data = stoklar.stoklar;
        break;
        
      case 'getAktifCariler':
        const cariler = await externalApiClient.getAktifCariler();
        data = cariler.cariler;
        break;
        
      case 'getEnvanter':
        const envanter = await externalApiClient.getEnvanter();
        data = envanter.envanter;
        break;
        
      case 'getSatislar':
        const satislar = await externalApiClient.getSatislar(requestData.beginDate!);
        data = satislar.satislar;
        break;
        
      case 'getAlislar':
        const alislar = await externalApiClient.getAlislar(requestData.beginDate!);
        data = alislar.alislar;
        break;
    }

    if (!Array.isArray(data)) {
      throw new Error(`Invalid data format received for ${config.tableName}`);
    }

    console.log(`📊 Retrieved ${data.length.toLocaleString('tr-TR')} records for ${config.tableName}`);

    if (data.length === 0) {
      warnings.push('No data received from external API');
      return {
        success: true,
        recordsProcessed: 0,
        recordsInserted: 0,
        warnings
      };
    }

    // Get database client with transaction
    client = await pool.connect();
    await client.query('BEGIN');
    await client.query('SET statement_timeout = 600000'); // 10 minutes

    // Create temporary table
    tempTableName = `temp_${config.tableName}_${Date.now()}`;
    await client.query(`CREATE TABLE ${tempTableName} (LIKE ${config.tableName} INCLUDING DEFAULTS INCLUDING CONSTRAINTS)`);
    
    // Ensure created_at column has proper default for tracking sync time
    try {
      await client.query(`ALTER TABLE ${tempTableName} ALTER COLUMN created_at SET DEFAULT CURRENT_TIMESTAMP`);
    } catch (error) {
      // Column might not exist, ignore
    }
    
    console.log(`📋 Created temporary table: ${tempTableName}`);

    // Process data in chunks (reduced for PostgreSQL parameter limit)
    const chunkSize = requestData.chunkSize || 100;
    const totalRecords = data.length;
    let insertedRecords = 0;

    console.log(`🔄 Processing ${totalRecords.toLocaleString('tr-TR')} records in chunks of ${chunkSize.toLocaleString('tr-TR')}`);

    for (let i = 0; i < totalRecords; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);
      
      // Insert chunk
      const insertResult = await insertChunk(client, tempTableName, chunk);
      insertedRecords += insertResult.insertedRows;
      
      const progress = Math.round(((i + chunk.length) / totalRecords) * 100);
      console.log(`🔄 ${config.tableName}: ${i + chunk.length}/${totalRecords} records processed (${progress}%)`);
    }

    // Atomic table replacement
    console.log(`🔄 Executing atomic table replacement for ${config.tableName}...`);
    
    if (config.operationType === SyncOperationType.FULL_REPLACE) {
      // Full replace: drop and rename
      await client.query(`DROP TABLE IF EXISTS ${config.tableName}`);
      await client.query(`ALTER TABLE ${tempTableName} RENAME TO ${config.tableName.replace('temp_', '').split('_').slice(-2).join('_')}`);
    } else {
      // Date-based replace: delete data within 90-day window and insert new
      const beginDate = parseBeginDate(requestData.beginDate!);
      
      // For permanent tables, only delete data from the 90-day window to preserve permanent data
      if (['satislar', 'alislar'].includes(config.tableName.replace('raw_', ''))) {
        const { getPermanentDataCutoff } = await import('@/lib/sync-boundaries');
        const permanentCutoff = getPermanentDataCutoff();
        
        console.log(`🛡️ 90-day rule: Deleting only data from ${permanentCutoff} onwards for ${config.tableName}`);
        console.log(`🗓️ Request begin date: ${beginDate}, Permanent cutoff: ${permanentCutoff}`);
        
        // Only delete data from the permanent cutoff date onwards (protects permanent data)
        await client.query(`DELETE FROM ${config.tableName} WHERE tarih >= $1`, [permanentCutoff]);
      } else {
        // Regular date-based replace for other tables
        await client.query(`DELETE FROM ${config.tableName} WHERE tarih >= $1`, [beginDate]);
      }
      
      await client.query(`INSERT INTO ${config.tableName} SELECT * FROM ${tempTableName}`);
      await client.query(`DROP TABLE ${tempTableName}`);
    }

    // Commit transaction
    await client.query('COMMIT');
    console.log(`✅ Transaction committed successfully for ${config.tableName}`);

    return {
      success: true,
      recordsProcessed: totalRecords,
      recordsInserted: insertedRecords,
      warnings: warnings.length > 0 ? warnings : undefined
    };

  } catch (error) {
    // Rollback on error
    if (client) {
      try {
        await client.query('ROLLBACK');
        console.log(`🔄 Transaction rolled back for ${config.tableName}`);
      } catch (rollbackError) {
        console.error(`❌ Rollback failed for ${config.tableName}:`, rollbackError);
      }
    }

    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`❌ Table sync failed: ${errorMessage}`);

    return {
      success: false,
      recordsProcessed: 0,
      recordsInserted: 0,
      error: errorMessage,
      warnings: warnings.length > 0 ? warnings : undefined
    };

  } finally {
    if (client) {
      client.release();
    }
  }
}

/**
 * Insert data chunk into table
 */
/**
 * Column mapping for different table types
 * Maps API response column names to database column names
 */
function mapTableColumns(tableName: string, columns: string[]): string[] {
  // Regular tables (stoklar, cariler, envanter) need lowercase mapping
  if (tableName.includes('raw_stoklar') || tableName.includes('raw_cariler') || tableName.includes('raw_envanter')) {
    return columns.map(col => col.toLowerCase());
  }
  
  // Permanent tables (satislar, alislar) keep mixed case as received from API
  if (tableName.includes('raw_satislar') || tableName.includes('raw_alislar')) {
    return columns; // Keep original API column names
  }
  
  // Default: keep as-is
  return columns;
}

async function insertChunk(
  client: PoolClient, 
  tableName: string, 
  chunk: any[]
): Promise<{ insertedRows: number }> {
  if (chunk.length === 0) return { insertedRows: 0 };

  const firstRecord = chunk[0];
  const apiColumns = Object.keys(firstRecord);
  
  // Map API column names to database column names
  const dbColumns = mapTableColumns(tableName, apiColumns);
  
  // Check if table has created_at column and if API data includes it
  const hasCreatedAtInData = dbColumns.includes('created_at');
  
  // Always add created_at for timestamp tracking if not in API data
  const finalDbColumns = hasCreatedAtInData ? dbColumns : [...dbColumns, 'created_at'];
  
  // Create parameterized query with correct parameter numbering
  let paramIndex = 1;
  const placeholders = chunk.map(() => {
    const recordPlaceholders = finalDbColumns.map((col, index) => {
      // If this is the added created_at column (not from API), use CURRENT_TIMESTAMP
      if (!hasCreatedAtInData && col === 'created_at') {
        return 'CURRENT_TIMESTAMP';
      }
      return `$${paramIndex++}`;
    }).join(',');
    return `(${recordPlaceholders})`;
  }).join(',');

  const query = `
    INSERT INTO ${tableName} (${finalDbColumns.map(col => `"${col}"`).join(',')}) 
    VALUES ${placeholders}
  `;

  // Flatten values for parameterized query using original API column names
  // Only include values for columns that come from API data (not the added created_at)
  const values = chunk.flatMap(record => apiColumns.map(col => record[col]));

  if (values.length === 0) {
    console.error(`❌ No values to insert for chunk of ${chunk.length} records`);
    return { insertedRows: 0 };
  }

  console.log(`🔄 Column mapping for ${tableName}: API columns (${apiColumns.length}) -> DB columns (${finalDbColumns.length})`);
  console.log(`🔧 Parameters: ${values.length}, Records: ${chunk.length}, Columns per record: ${apiColumns.length}`);
  
  const result = await client.query(query, values);
  return { insertedRows: result.rowCount || 0 };
}

/**
 * Parse and validate ISO date format
 * Enhanced with 90-day rule validation
 */
function parseBeginDate(beginDate: string): string {
  // Accept ISO format YYYY-MM-DD directly
  const isoDate = beginDate;
  
  // Validate date format
  const parsed = new Date(isoDate);
  if (isNaN(parsed.getTime()) || !isoDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
    throw new Error(`Invalid date format: ${beginDate}. Expected YYYY-MM-DD`);
  }
  
  return isoDate;
}

/**
 * Get table statistics
 */
async function getTableStatistics(tableName: string): Promise<{
  recordCount: number;
  lastUpdated: string | null;
  tableSize: string;
}> {
  const pool = getPool();
  
  try {
    // Get record count
    const countResult = await pool.query(`SELECT COUNT(*) as count FROM ${tableName}`);
    const recordCount = parseInt(countResult.rows[0].count);

    // Get table size
    const sizeResult = await pool.query(`
      SELECT pg_size_pretty(pg_total_relation_size($1)) as size
    `, [tableName]);
    const tableSize = sizeResult.rows[0].size;

    // Get last updated (if table has created_at or updated_at column)
    let lastUpdated: string | null = null;
    try {
      const timestampResult = await pool.query(`
        SELECT created_at FROM ${tableName} 
        ORDER BY created_at DESC LIMIT 1
      `);
      if (timestampResult.rows.length > 0) {
        lastUpdated = timestampResult.rows[0].created_at;
      }
    } catch {
      // Ignore if no timestamp column exists
    }

    return {
      recordCount,
      lastUpdated,
      tableSize
    };

  } catch (error) {
    console.warn(`⚠️ Could not get statistics for ${tableName}:`, error);
    return {
      recordCount: 0,
      lastUpdated: null,
      tableSize: '0 bytes'
    };
  }
}