/**
 * Table-specific Sync API Route
 * POST /api/sync/table
 * 
 * FEATURES:
 * - Individual table synchronization
 * - Rate limiting per table
 * - No WebSocket dependencies
 * - Simple status reporting
 */

import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';
import { externalApiClient } from '@/lib/external-api-client';

// Valid table names for syncing
const VALID_TABLES = ['raw_stoklar', 'raw_cariler', 'raw_envanter', 'raw_satislar', 'raw_alislar'];

// Rate limiting store (in production, use Redis)
const tableSyncTimestamps = new Map<string, number>();
const TABLE_RATE_LIMIT = 10 * 1000; // 10 seconds per table (for testing)

/**
 * Check if a table can be synced (rate limiting)
 */
function canSyncTable(tableName: string): { allowed: boolean; remainingTime?: number } {
  const now = Date.now();
  const lastSync = tableSyncTimestamps.get(tableName) || 0;
  
  if (now - lastSync < TABLE_RATE_LIMIT) {
    return { 
      allowed: false, 
      remainingTime: TABLE_RATE_LIMIT - (now - lastSync) 
    };
  }
  
  return { allowed: true };
}

/**
 * Sync a specific table
 */
async function syncTable(tableName: string): Promise<{ success: boolean; recordCount: number; error?: string }> {
  const startTime = Date.now();
  
  try {
    console.log(`🔄 Starting sync for table: ${tableName}`);
    
    // Record sync attempt
    await executeQuery(
      `INSERT INTO sync_operations (table_name, status, started_at) 
       VALUES ($1, 'RUNNING', NOW())
       ON CONFLICT (table_name) 
       DO UPDATE SET status = 'RUNNING', started_at = NOW()`,
      [tableName]
    );
    
    let recordCount = 0;
    let syncError: string | null = null;
    
    // Sync based on table type
    switch (tableName) {
      case 'raw_stoklar':
        const stokResult = await syncStoklar();
        recordCount = stokResult.recordCount;
        syncError = stokResult.error;
        break;
        
      case 'raw_cariler':
        const cariResult = await syncCariler();
        recordCount = cariResult.recordCount;
        syncError = cariResult.error;
        break;
        
      case 'raw_envanter':
        const envanterResult = await syncEnvanter();
        recordCount = envanterResult.recordCount;
        syncError = envanterResult.error;
        break;
        
      case 'raw_satislar':
        const satisResult = await syncSatislar();
        recordCount = satisResult.recordCount;
        syncError = satisResult.error;
        break;
        
      case 'raw_alislar':
        const alisResult = await syncAlislar();
        recordCount = alisResult.recordCount;
        syncError = alisResult.error;
        break;
        
      default:
        throw new Error(`Invalid table name: ${tableName}`);
    }
    
    const duration = (Date.now() - startTime) / 1000;
    
    // Update sync status
    if (syncError) {
      await executeQuery(
        `UPDATE sync_operations 
         SET status = 'FAILED', 
             completed_at = NOW(), 
             duration_seconds = $2,
             error_message = $3,
             last_sync_attempt = NOW(),
             consecutive_failures = consecutive_failures + 1,
             last_success = false
         WHERE table_name = $1`,
        [tableName, duration, syncError]
      );
      
      console.error(`❌ Sync failed for ${tableName}: ${syncError}`);
      return { success: false, recordCount: 0, error: syncError };
    }
    
    await executeQuery(
      `UPDATE sync_operations 
       SET status = 'COMPLETED', 
           completed_at = NOW(), 
           duration_seconds = $2,
           last_record_count = $3,
           last_successful_sync = NOW(),
           last_sync_attempt = NOW(),
           consecutive_failures = 0,
           last_success = true,
           error_message = NULL
       WHERE table_name = $1`,
      [tableName, duration, recordCount]
    );
    
    console.log(`✅ Sync completed for ${tableName}: ${recordCount} records in ${duration}s`);
    return { success: true, recordCount };
    
  } catch (error: any) {
    console.error(`❌ Error syncing ${tableName}:`, error.message);
    
    // Record the failure
    await executeQuery(
      `UPDATE sync_operations 
       SET status = 'FAILED', 
           completed_at = NOW(), 
           error_message = $2,
           last_sync_attempt = NOW(),
           consecutive_failures = consecutive_failures + 1,
           last_success = false
       WHERE table_name = $1`,
      [tableName, error.message]
    ).catch(console.error);
    
    return { success: false, recordCount: 0, error: error.message };
  }
}

// Individual table sync functions
async function syncStoklar() {
  try {
    const response = await externalApiClient.getAktifStoklar();
    const data = response.stoklar;
    
    if (!Array.isArray(data)) {
      throw new Error('Invalid data format from API');
    }
    
    // Update progress with total records
    await executeQuery(
      `UPDATE sync_operations 
       SET total_records = $2, processed_records = 0, progress_percent = 0
       WHERE table_name = $1`,
      ['raw_stoklar', data.length]
    );
    
    // Clear and insert new data
    await executeQuery('BEGIN');
    await executeQuery('DELETE FROM raw_stoklar');
    
    let insertedCount = 0;
    for (const item of data) {
      await executeQuery(
        `INSERT INTO raw_stoklar (
          sto_kod, sto_isim, sto_uretici_kodu, bar_kodu, 
          sto_marka, sto_doviz_cinsi, sto_urun_sorkod, 
          sto_kat1_adi, sto_kat2_adi, sto_kat3_adi, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        ON CONFLICT (sto_kod) DO UPDATE SET
          sto_isim = EXCLUDED.sto_isim,
          sto_uretici_kodu = EXCLUDED.sto_uretici_kodu,
          bar_kodu = EXCLUDED.bar_kodu,
          sto_marka = EXCLUDED.sto_marka,
          sto_doviz_cinsi = EXCLUDED.sto_doviz_cinsi,
          sto_urun_sorkod = EXCLUDED.sto_urun_sorkod,
          sto_kat1_adi = EXCLUDED.sto_kat1_adi,
          sto_kat2_adi = EXCLUDED.sto_kat2_adi,
          sto_kat3_adi = EXCLUDED.sto_kat3_adi`,
        [
          item.sto_kod || '', item.sto_isim || '', item.sto_uretici_kodu || '', item.bar_kodu || '',
          item.sto_marka || '', 'TL', item.sto_urun_sorkod || '',
          item.sto_kat1_adi || '', item.sto_kat2_adi || '', item.sto_kat3_adi || ''
        ]
      );
      insertedCount++;
      
      // Update progress for small datasets (< 10k): every 1000 records
      // For very small datasets (< 1k): every 100 records
      const progressInterval = data.length < 1000 ? 100 : 1000;
      if (insertedCount % progressInterval === 0) {
        const progressPercent = Math.round((insertedCount / data.length) * 100);
        await executeQuery(
          `UPDATE sync_operations 
           SET processed_records = $2, progress_percent = $3
           WHERE table_name = $1`,
          ['raw_stoklar', insertedCount, progressPercent]
        );
      }
    }
    
    // Final progress update
    await executeQuery(
      `UPDATE sync_operations 
       SET processed_records = $2, progress_percent = 100
       WHERE table_name = $1`,
      ['raw_stoklar', insertedCount]
    );
    
    await executeQuery('COMMIT');
    return { recordCount: insertedCount, error: null };
    
  } catch (error: any) {
    await executeQuery('ROLLBACK').catch(() => {});
    return { recordCount: 0, error: error.message };
  }
}

async function syncCariler() {
  try {
    const response = await externalApiClient.getAktifCariler();
    const data = response.cariler;
    
    if (!Array.isArray(data)) {
      throw new Error('Invalid data format from API');
    }
    
    // Update progress with total records
    await executeQuery(
      `UPDATE sync_operations 
       SET total_records = $2, processed_records = 0, progress_percent = 0
       WHERE table_name = $1`,
      ['raw_cariler', data.length]
    );
    
    await executeQuery('BEGIN');
    await executeQuery('DELETE FROM raw_cariler');
    
    let insertedCount = 0;
    for (const item of data) {
      await executeQuery(
        `INSERT INTO raw_cariler (
          cari_kod, cari_unvan, cari_vdaire_no, 
          cari_temsilci_kodu, adr_il, cari_doviz_cinsi, 
          sync_status, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
        ON CONFLICT (cari_kod) DO UPDATE SET
          cari_unvan = EXCLUDED.cari_unvan,
          cari_vdaire_no = EXCLUDED.cari_vdaire_no,
          cari_temsilci_kodu = EXCLUDED.cari_temsilci_kodu,
          adr_il = EXCLUDED.adr_il,
          cari_doviz_cinsi = EXCLUDED.cari_doviz_cinsi,
          sync_status = EXCLUDED.sync_status,
          updated_at = NOW()`,
        [
          item.cari_kod || '', item.cari_unvan || '', item.cari_vdaire_no || '',
          item.cari_temsilci_kodu || '', item.adr_il || '', 'TL',
          'synced'
        ]
      );
      insertedCount++;
      
      // Update progress efficiently
      const progressInterval = data.length < 1000 ? 100 : 1000;
      if (insertedCount % progressInterval === 0) {
        const progressPercent = Math.round((insertedCount / data.length) * 100);
        await executeQuery(
          `UPDATE sync_operations 
           SET processed_records = $2, progress_percent = $3
           WHERE table_name = $1`,
          ['raw_cariler', insertedCount, progressPercent]
        );
      }
    }
    
    // Final progress update
    await executeQuery(
      `UPDATE sync_operations 
       SET processed_records = $2, progress_percent = 100
       WHERE table_name = $1`,
      ['raw_cariler', insertedCount]
    );
    
    await executeQuery('COMMIT');
    return { recordCount: insertedCount, error: null };
    
  } catch (error: any) {
    await executeQuery('ROLLBACK').catch(() => {});
    return { recordCount: 0, error: error.message };
  }
}

async function syncEnvanter() {
  try {
    const response = await externalApiClient.getEnvanter();
    const data = response.envanter;
    
    if (!Array.isArray(data)) {
      throw new Error('Invalid data format from API');
    }
    
    // Update progress with total records
    await executeQuery(
      `UPDATE sync_operations 
       SET total_records = $2, processed_records = 0, progress_percent = 0
       WHERE table_name = $1`,
      ['raw_envanter', data.length]
    );
    
    await executeQuery('BEGIN');
    await executeQuery('DELETE FROM raw_envanter');
    
    let insertedCount = 0;
    // The raw_envanter table already has the correct column structure
    for (const item of data) {
      // Insert all available fields from the API response
      await executeQuery(
        `INSERT INTO raw_envanter (
          stok_kodu, stok_adi, kat1, kat2, kat3, kat4, kat5,
          marka, urun_sorumlusu, eldeki_miktar, usd_maliyet,
          son_alistan_gecen_gun, envanter, envanter_360, envanter_240,
          envanter_120, envanter_90, envanter_60, envanter_45, envanter_30,
          son_alis_tarihi, son_alis_fiyat, son_alis_cari_kodu, son_alis_cari,
          son_alis_miktar, son_alis_vade, ciro_3_ay_once, kar_3_ay_once,
          ciro_2_ay_once, kar_2_ay_once, ciro_1_ay_once, kar_1_ay_once,
          ciro_mevcut_ay, kar_mevcut_ay, ith_ics, siparis,
          sat_adet_3_ay_once, sat_adet_2_ay_once, sat_adet_1_ay_once, sat_adet_mevcut_ay,
          siparis_istanbul, siparis_ankara, siparis_gaziantep, siparis_toplam,
          stok_istanbul, stok_ankara, stok_gaziantep, stok_toplam, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
                 $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28,
                 $29, $30, $31, $32, $33, $34, $35, $36, $37, $38, $39, $40, $41,
                 $42, $43, $44, $45, $46, $47, $48, NOW())`,
        [
          item.stok_kodu, item.stok_adi, item.kat1, item.kat2, item.kat3, item.kat4, item.kat5,
          item.marka, item.urun_sorumlusu, item.eldeki_miktar, item.usd_maliyet,
          item.son_alistan_gecen_gun, item.envanter, item.envanter_360, item.envanter_240,
          item.envanter_120, item.envanter_90, item.envanter_60, item.envanter_45, item.envanter_30,
          item.son_alis_tarihi ? new Date(item.son_alis_tarihi) : null, item.son_alis_fiyat, 
          item.son_alis_cari_kodu, item.son_alis_cari,
          item.son_alis_miktar, item.son_alis_vade, item.ciro_3_ay_once, item.kar_3_ay_once,
          item.ciro_2_ay_once, item.kar_2_ay_once, item.ciro_1_ay_once, item.kar_1_ay_once,
          item.ciro_mevcut_ay, item.kar_mevcut_ay, item.ith_ics, item.siparis,
          item.sat_adet_3_ay_once, item.sat_adet_2_ay_once, item.sat_adet_1_ay_once, item.sat_adet_mevcut_ay,
          item.siparis_istanbul, item.siparis_ankara, item.siparis_gaziantep, item.siparis_toplam,
          item.stok_istanbul, item.stok_ankara, item.stok_gaziantep, item.stok_toplam
        ]
      );
      insertedCount++;
      
      // Update progress every 1000 records for envanter (no chunking needed)
      if (insertedCount % 1000 === 0) {
        const progressPercent = Math.round((insertedCount / data.length) * 100);
        await executeQuery(
          `UPDATE sync_operations 
           SET processed_records = $2, progress_percent = $3
           WHERE table_name = $1`,
          ['raw_envanter', insertedCount, progressPercent]
        );
      }
    }
    
    // Final progress update
    await executeQuery(
      `UPDATE sync_operations 
       SET processed_records = $2, progress_percent = 100
       WHERE table_name = $1`,
      ['raw_envanter', insertedCount]
    );
    
    await executeQuery('COMMIT');
    return { recordCount: insertedCount, error: null };
    
  } catch (error: any) {
    await executeQuery('ROLLBACK').catch(() => {});
    return { recordCount: 0, error: error.message };
  }
}

async function syncSatislar() {
  try {
    // Get last 90 days of sales data
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 90);
    
    // Format date as MM.DD.YYYY as required by API
    const day = String(startDate.getDate()).padStart(2, '0');
    const month = String(startDate.getMonth() + 1).padStart(2, '0');
    const year = startDate.getFullYear();
    const beginDate = `${month}.${day}.${year}`;
    
    const response = await externalApiClient.getSatislar(beginDate);
    console.log(`🔍 Satislar API Response:`, {
      beginDate,
      totalRecords: response.satislar?.length || 0,
      responseKeys: Object.keys(response),
      firstRecord: response.satislar?.[0] || null
    });
    
    const data = response.satislar;
    
    if (!Array.isArray(data)) {
      throw new Error('Invalid data format from API');
    }
    
    // Update progress with total records
    await executeQuery(
      `UPDATE sync_operations 
       SET total_records = $2, processed_records = 0, progress_percent = 0
       WHERE table_name = $1`,
      ['raw_satislar', data.length]
    );
    
    await executeQuery('BEGIN');
    await executeQuery('TRUNCATE TABLE raw_satislar');
    
    // Use batch insert for better performance (chunks of 1000)
    let insertedCount = 0;
    const chunkSize = 1000;
    
    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.slice(i, i + chunkSize);
      
      // Build batch insert query
      const values: any[] = [];
      const placeholders: string[] = [];
      let paramIndex = 1;
      
      for (const item of chunk) {
        // Parse ISO date to PostgreSQL-compatible format
        const tarih = item.tarih ? new Date(item.tarih) : new Date();
        const year = tarih.getFullYear();
        const month = tarih.getMonth() + 1;
        const day = tarih.getDate();
        
        // Format as YYYY-MM-DD for PostgreSQL
        const formattedDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        
        const rowValues = [
          item.seri || '', item.fatNo || 0, tarih, year, month, day, item.vade || 0,
          item.carI_KODU || '', item.carI_UNVANI || '', item.satici || '', item.temsilci || '', item.marka || '',
          item.temelKat || '', item.kat1 || '', item.kat2 || '', item.kat3 || '', item.kat4 || '', item.kat5 || '',
          item.stoK_KODU || '', item.stoK_ADI || '', item.miktar || '0', item.doviz || 'TL',
          item.alis || 0, item.satis || 0, item.usD_ALIS || 0, item.usD_SATIS || 0,
          item.satiS_TUTAR || 0, item.b_KAR || 0, item.toplaM_KAR || 0,
          item.kaynak || '', item.vkn || '', item.sevK_ILCE || '', item.sevK_IL || '', item.sevK_ULKE || '',
          item.carI_ILCE || '', item.carI_IL || '', item.carI_ULKE || '',
          item.depO_NO || 0, item.stH_ADR_NO || 0, item.tesliM_TURU || ''
        ];
        
        values.push(...rowValues);
        const paramPlaceholders = rowValues.map(() => `$${paramIndex++}`).join(', ');
        placeholders.push(`(${paramPlaceholders}, NOW(), NOW())`);
      }
      
      await executeQuery(
        `INSERT INTO raw_satislar (
          seri, fatNo, tarih, yil, ay, gun, vade,
          carI_KODU, carI_UNVANI, satici, temsilci, marka,
          temelKat, kat1, kat2, kat3, kat4, kat5,
          stoK_KODU, stoK_ADI, miktar, doviz,
          alis, satis, usD_ALIS, usD_SATIS,
          satiS_TUTAR, b_KAR, toplaM_KAR,
          kaynak, vkn, sevK_ILCE, sevK_IL, sevK_ULKE,
          carI_ILCE, carI_IL, carI_ULKE,
          depO_NO, stH_ADR_NO, tesliM_TURU,
          created_at, updated_at
        ) VALUES ${placeholders.join(', ')}`,
        values
      );
      
      insertedCount += chunk.length;
      
      // Update progress after each batch
      const progressPercent = Math.round((insertedCount / data.length) * 100);
      await executeQuery(
        `UPDATE sync_operations 
         SET processed_records = $2, progress_percent = $3
         WHERE table_name = $1`,
        ['raw_satislar', insertedCount, progressPercent]
      );
    }
    
    // Final progress update
    await executeQuery(
      `UPDATE sync_operations 
       SET processed_records = $2, progress_percent = 100
       WHERE table_name = $1`,
      ['raw_satislar', insertedCount]
    );
    
    await executeQuery('COMMIT');
    return { recordCount: insertedCount, error: null };
    
  } catch (error: any) {
    await executeQuery('ROLLBACK').catch(() => {});
    return { recordCount: 0, error: error.message };
  }
}

async function syncAlislar() {
  try {
    // Get last 90 days of purchases data
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 90);
    
    // Format date as MM.DD.YYYY as required by API
    const day = String(startDate.getDate()).padStart(2, '0');
    const month = String(startDate.getMonth() + 1).padStart(2, '0');
    const year = startDate.getFullYear();
    const beginDate = `${month}.${day}.${year}`;
    
    const response = await externalApiClient.getAlislar(beginDate);
    const data = response.alislar;
    
    if (!Array.isArray(data)) {
      throw new Error('Invalid data format from API');
    }
    
    // Update progress with total records
    await executeQuery(
      `UPDATE sync_operations 
       SET total_records = $2, processed_records = 0, progress_percent = 0
       WHERE table_name = $1`,
      ['raw_alislar', data.length]
    );
    
    await executeQuery('BEGIN');
    await executeQuery('DELETE FROM raw_alislar WHERE tarih >= $1', [startDate]);
    
    let insertedCount = 0;
    for (const item of data) {
      // Parse date if needed
      const tarih = item.tarih ? new Date(item.tarih) : new Date();
      const year = tarih.getFullYear();
      const month = tarih.getMonth() + 1;
      
      await executeQuery(
        `INSERT INTO raw_alislar (
          db, donem, yil, ay, tarih, seri, sira,
          fT_SERI, fT_SIRA, eF_NO, carI_KOD, carI_ADI,
          stoK_KOD, stoK_ADI, temeL_KATEGORI, kaT1, kaT2, kaT3, kaT4, kaT5,
          marka, miktar, aliş, aL_TUTAR, aL_DOVIZ,
          orj, stoK_DOVIZ, orjinaL_TOPLAM, vade, usD_TOPLAM,
          created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15,
                 $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30,
                 NOW(), NOW())`,
        [
          item.db || '', item.donem || '', year, month, tarih, item.seri || '', item.sira || 0,
          item.fT_SERI || '', item.fT_SIRA || '', item.eF_NO || '', item.carI_KOD || '', item.carI_ADI || '',
          item.stoK_KOD || '', item.stoK_ADI || '', item.temeL_KATEGORI || '', item.kaT1 || '', item.kaT2 || '', 
          item.kaT3 || '', item.kaT4 || '', item.kaT5 || '',
          item.marka || '', item.miktar || 0, item.aliş || 0, item.aL_TUTAR || 0, item.aL_DOVIZ || 'TL',
          item.orj || 0, item.stoK_DOVIZ || 'TL', item.orjinaL_TOPLAM || 0, item.vade || 0, item.usD_TOPLAM || 0
        ]
      );
      insertedCount++;
      
      // Update progress every 1000 records for alislar
      if (insertedCount % 1000 === 0) {
        const progressPercent = Math.round((insertedCount / data.length) * 100);
        await executeQuery(
          `UPDATE sync_operations 
           SET processed_records = $2, progress_percent = $3
           WHERE table_name = $1`,
          ['raw_alislar', insertedCount, progressPercent]
        );
      }
    }
    
    // Final progress update
    await executeQuery(
      `UPDATE sync_operations 
       SET processed_records = $2, progress_percent = 100
       WHERE table_name = $1`,
      ['raw_alislar', insertedCount]
    );
    
    await executeQuery('COMMIT');
    return { recordCount: insertedCount, error: null };
    
  } catch (error: any) {
    await executeQuery('ROLLBACK').catch(() => {});
    return { recordCount: 0, error: error.message };
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { tableName } = body;
    
    // Validate table name
    if (!tableName || !VALID_TABLES.includes(tableName)) {
      return NextResponse.json({
        success: false,
        error: 'INVALID_TABLE',
        message: `Invalid table name. Valid tables: ${VALID_TABLES.join(', ')}`
      }, { status: 400 });
    }
    
    // Check rate limiting
    const rateLimitCheck = canSyncTable(tableName);
    if (!rateLimitCheck.allowed) {
      return NextResponse.json({
        success: false,
        error: 'RATE_LIMITED',
        message: `Table ${tableName} was synced recently. Please wait before syncing again.`,
        remainingTime: rateLimitCheck.remainingTime
      }, { status: 429 });
    }
    
    // Check if any sync is already running
    const { rows: runningSync } = await executeQuery<{ count: number }>(
      `SELECT COUNT(*) as count FROM sync_operations WHERE status = 'RUNNING'`
    );
    
    if (runningSync[0].count > 0) {
      return NextResponse.json({
        success: false,
        error: 'SYNC_IN_PROGRESS',
        message: 'Another sync operation is already in progress'
      }, { status: 409 });
    }
    
    // Update rate limit timestamp
    tableSyncTimestamps.set(tableName, Date.now());
    
    // Start sync in background (don't await)
    syncTable(tableName).then(result => {
      console.log(`Table sync completed:`, result);
    }).catch(error => {
      console.error(`Table sync error:`, error);
    });
    
    return NextResponse.json({
      success: true,
      message: `Sync started for table: ${tableName}`,
      table: tableName,
      timestamp: new Date().toISOString()
    }, { status: 202 });
    
  } catch (error: any) {
    console.error('Table sync API error:', error);
    
    return NextResponse.json({
      success: false,
      error: 'SYNC_ERROR',
      message: 'Failed to start table sync',
      details: error.message
    }, { status: 500 });
  }
}

// Only POST method is allowed
export async function GET() {
  return NextResponse.json({
    error: 'METHOD_NOT_ALLOWED',
    message: 'Use POST to start table sync',
    validTables: VALID_TABLES
  }, { status: 405 });
}