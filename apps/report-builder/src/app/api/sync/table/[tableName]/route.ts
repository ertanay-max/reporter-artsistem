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
}

/**
 * POST /api/sync/table/[tableName]
 * Sync individual table
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { tableName: string } }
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

    // Validate date-based requirements
    if (config.operationType === SyncOperationType.DATE_BASED_REPLACE && !requestData.beginDate) {
      // Use default: last 3 months
      requestData.beginDate = externalApiClient.getBeginDateLast3Months();
    }

    console.log(`🚀 Starting individual table sync: ${config.tableName}`);
    console.log(`📋 Operation type: ${config.operationType}`);
    if (requestData.beginDate) {
      console.log(`📅 Begin date: ${requestData.beginDate}`);
    }

    // Check if main sync is running
    const currentProgress = syncService.getCurrentProgress();
    if (currentProgress?.status === 'RUNNING') {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Cannot sync individual table while full sync is in progress',
          mainSyncStatus: currentProgress.status,
          mainSyncStage: currentProgress.stage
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
      endTime: endTime.toISOString()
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
  { params }: { params: { tableName: string } }
) {
  try {
    const tableName = params.tableName.toLowerCase() as TableName;
    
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
    console.log(`📋 Created temporary table: ${tempTableName}`);

    // Process data in chunks
    const chunkSize = requestData.chunkSize || 5000;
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
      // Date-based replace: delete old data and insert new
      const beginDate = parseBeginDate(requestData.beginDate!);
      await client.query(`DELETE FROM ${config.tableName} WHERE tarih >= $1`, [beginDate]);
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
async function insertChunk(
  client: PoolClient, 
  tableName: string, 
  chunk: any[]
): Promise<{ insertedRows: number }> {
  if (chunk.length === 0) return { insertedRows: 0 };

  const firstRecord = chunk[0];
  const columns = Object.keys(firstRecord);
  
  // Create parameterized query
  const placeholders = chunk.map((_, i) => {
    const recordPlaceholders = columns.map((_, j) => `$${i * columns.length + j + 1}`).join(',');
    return `(${recordPlaceholders})`;
  }).join(',');

  const query = `
    INSERT INTO ${tableName} (${columns.map(col => `"${col}"`).join(',')}) 
    VALUES ${placeholders}
  `;

  // Flatten values for parameterized query
  const values = chunk.flatMap(record => columns.map(col => record[col]));

  const result = await client.query(query, values);
  return { insertedRows: result.rowCount || 0 };
}

/**
 * Parse Turkish date format to ISO date
 */
function parseBeginDate(beginDate: string): string {
  // Convert DD.MM.YYYY to YYYY-MM-DD
  const [day, month, year] = beginDate.split('.');
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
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