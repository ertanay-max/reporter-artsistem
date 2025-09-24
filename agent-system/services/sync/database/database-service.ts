import { Pool, PoolClient, QueryResult } from 'pg';
import { 
  ERPStok, 
  ERPCari, 
  ERPSatis, 
  ERPAlis, 
  ERPEnvanter,
  ApiSyncLog,
  SyncProgress,
  SyncMetrics
} from '../types';
import { DATABASE_TABLES } from '../config';
import { logger } from '../utils/logger';

export class DatabaseService {
  private pool: Pool;
  private connectionConfig: any;

  constructor() {
    this.connectionConfig = {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'reporter_artsistem',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'password',
      max: 20, // Maximum number of clients in the pool
      min: 5,  // Minimum number of clients in the pool
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };

    this.pool = new Pool(this.connectionConfig);
    
    this.pool.on('error', (err) => {
      logger.error('PostgreSQL pool error', { error: err.message });
    });

    logger.info('Database service initialized', {
      host: this.connectionConfig.host,
      database: this.connectionConfig.database,
      maxConnections: this.connectionConfig.max,
    });
  }

  /**
   * Check database connection
   */
  async checkConnection(): Promise<boolean> {
    try {
      const client = await this.pool.connect();
      await client.query('SELECT 1');
      client.release();
      return true;
    } catch (error) {
      logger.error('Database connection check failed', { error: error.message });
      return false;
    }
  }

  /**
   * Bulk upsert raw_stoklar data
   */
  async bulkUpsertRawStoklar(items: any[]): Promise<any[]> {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const results: any[] = [];
      
      // Prepare bulk insert query for raw_stoklar
      const insertQuery = `
        INSERT INTO ${DATABASE_TABLES.stoklar} (
          sto_kod, sto_isim, sto_uretici_kodu, bar_kodu, sto_marka, 
          sto_doviz_cinsi, sto_kat1_adi, sto_kat2_adi, sto_kat3_adi, 
          sto_urun_sorkod, last_sync, created_at, updated_at
        ) VALUES ${items.map((_, i) => 
          `($${i * 13 + 1}, $${i * 13 + 2}, $${i * 13 + 3}, $${i * 13 + 4}, $${i * 13 + 5}, 
           $${i * 13 + 6}, $${i * 13 + 7}, $${i * 13 + 8}, $${i * 13 + 9}, $${i * 13 + 10},
           $${i * 13 + 11}, $${i * 13 + 12}, $${i * 13 + 13})`
        ).join(', ')}
        ON CONFLICT (sto_kod) 
        DO UPDATE SET
          sto_isim = EXCLUDED.sto_isim,
          sto_uretici_kodu = EXCLUDED.sto_uretici_kodu,
          bar_kodu = EXCLUDED.bar_kodu,
          sto_marka = EXCLUDED.sto_marka,
          sto_doviz_cinsi = EXCLUDED.sto_doviz_cinsi,
          sto_kat1_adi = EXCLUDED.sto_kat1_adi,
          sto_kat2_adi = EXCLUDED.sto_kat2_adi,
          sto_kat3_adi = EXCLUDED.sto_kat3_adi,
          sto_urun_sorkod = EXCLUDED.sto_urun_sorkod,
          last_sync = EXCLUDED.last_sync,
          updated_at = EXCLUDED.updated_at
        RETURNING sto_kod, (xmax = 0) AS inserted
      `;
      
      const values: any[] = [];
      for (const item of items) {
        values.push(
          item.sto_kod,
          item.sto_isim,
          item.sto_uretici_kodu || null,
          item.bar_kodu || null,
          item.sto_marka || null,
          item.sto_doviz_cinsi || 'TL',
          item.sto_kat1_adi || null,
          item.sto_kat2_adi || null,
          item.sto_kat3_adi || null,
          item.sto_urun_sorkod || null,
          item.last_sync || new Date(),
          item.created_at || new Date(),
          item.updated_at || new Date()
        );
      }
      
      const result = await client.query(insertQuery, values);
      
      // Process results
      for (const row of result.rows) {
        results.push({
          sto_kod: row.sto_kod,
          operation: row.inserted ? 'INSERT' : 'UPDATE',
        });
      }
      
      await client.query('COMMIT');
      
      logger.debug('Bulk upsert raw_stoklar completed', {
        totalItems: items.length,
        inserted: results.filter(r => r.operation === 'INSERT').length,
        updated: results.filter(r => r.operation === 'UPDATE').length,
      });
      
      return results;
      
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Bulk upsert raw_stoklar failed', { 
        error: error.message, 
        itemCount: items.length 
      });
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Bulk upsert raw_satislar data
   */
  async bulkUpsertRawSatislar(items: any[]): Promise<any[]> {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');
      
      const results: any[] = [];
      
      // Split into chunks to avoid parameter limit
      const chunkSize = 100;
      for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const chunkResults = await this.processSatisChunk(client, chunk);
        results.push(...chunkResults);
      }
      
      await client.query('COMMIT');
      
      logger.debug('Bulk upsert raw_satislar completed', {
        totalItems: items.length,
        inserted: results.filter(r => r.operation === 'INSERT').length,
        updated: results.filter(r => r.operation === 'UPDATE').length,
      });
      
      return results;
      
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Bulk upsert raw_satislar failed', { 
        error: error.message, 
        itemCount: items.length 
      });
      throw error;
    } finally {
      client.release();
    }
  }

  private async processSatisChunk(client: PoolClient, items: any[]): Promise<any[]> {
    const insertQuery = `
      INSERT INTO ${DATABASE_TABLES.satislar} (
        seri, fat_no, tarih, yil, ay, gun, vade, cari_kodu, cari_unvani, vkn,
        sevk_ilce, sevk_il, sevk_ulke, cari_ilce, cari_il, cari_ulke,
        satici, temsilci, stok_kodu, stok_adi, marka, temel_kat, kat1, kat2, kat3, kat4, kat5,
        miktar, doviz, alis, satis, usd_alis, usd_satis, satis_tutar, b_kar, toplam_kar,
        kaynak, depo_no, sth_adr_no, teslim_turu, is_active, created_at, updated_at
        doviz_kuru, doviz_cinsi, aciklama, created_at, updated_at
      ) VALUES ${items.map((_, i) => {
        const base = i * 43;
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10},
                $${base + 11}, $${base + 12}, $${base + 13}, $${base + 14}, $${base + 15}, $${base + 16}, $${base + 17}, $${base + 18}, $${base + 19}, $${base + 20},
                $${base + 21}, $${base + 22}, $${base + 23}, $${base + 24}, $${base + 25}, $${base + 26}, $${base + 27}, $${base + 28}, $${base + 29}, $${base + 30},
                $${base + 31}, $${base + 32}, $${base + 33}, $${base + 34}, $${base + 35}, $${base + 36}, $${base + 37}, $${base + 38}, $${base + 39}, $${base + 40},
                $${base + 41}, $${base + 42}, $${base + 43})`;
      }).join(', ')}
      ON CONFLICT (seri, fat_no, stok_kodu, tarih) 
      DO UPDATE SET
        cari_unvani = EXCLUDED.cari_unvani,
        stok_adi = EXCLUDED.stok_adi,
        miktar = EXCLUDED.miktar,
        satis_tutar = EXCLUDED.satis_tutar,
        toplam_kar = EXCLUDED.toplam_kar,
        updated_at = EXCLUDED.updated_at
      RETURNING seri, fat_no, (xmax = 0) AS inserted
    `;
    
    const values: any[] = [];
    for (const item of items) {
      values.push(
        item.seri,
        item.fat_no,
        item.tarih,
        item.yil || null,
        item.ay || null,
        item.gun || null,
        item.vade || null,
        item.cari_kodu,
        item.cari_unvani || '',
        item.vkn || null,
        item.sevk_ilce || null,
        item.sevk_il || null,
        item.sevk_ulke || null,
        item.cari_ilce || null,
        item.cari_il || null,
        item.cari_ulke || null,
        item.satici || null,
        item.temsilci || null,
        item.stok_kodu,
        item.stok_adi || '',
        item.marka || null,
        item.temel_kat || null,
        item.kat1 || null,
        item.kat2 || null,
        item.kat3 || null,
        item.kat4 || null,
        item.kat5 || null,
        item.miktar,
        item.doviz || 'TL',
        item.alis || null,
        item.satis || null,
        item.usd_alis || null,
        item.usd_satis || null,
        item.satis_tutar || null,
        item.b_kar || null,
        item.toplam_kar || null,
        item.kaynak || null,
        item.depo_no || null,
        item.sth_adr_no || null,
        item.teslim_turu || null,
        true, // is_active
        item.created_at || new Date(),
        item.updated_at || new Date()
      );
    }
    
    const result = await client.query(insertQuery, values);
    
    return result.rows.map(row => ({
      seri: row.seri,
      fat_no: row.fat_no,
      operation: row.inserted ? 'INSERT' : 'UPDATE',
    }));
  }

  /**
   * Log sync result
   */
  async logSyncResult(progress: SyncProgress): Promise<void> {
    const client = await this.pool.connect();
    
    try {
      const query = `
        INSERT INTO ${DATABASE_TABLES.syncLog} (
          id, data_type, status, start_time, end_time, total_records,
          processed_records, successful_records, failed_records, error_message, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (id) 
        DO UPDATE SET
          status = EXCLUDED.status,
          end_time = EXCLUDED.end_time,
          processed_records = EXCLUDED.processed_records,
          successful_records = EXCLUDED.successful_records,
          failed_records = EXCLUDED.failed_records,
          error_message = EXCLUDED.error_message,
          metadata = EXCLUDED.metadata,
          updated_at = CURRENT_TIMESTAMP
      `;
      
      await client.query(query, [
        progress.id,
        progress.dataType,
        progress.status,
        progress.startTime,
        progress.endTime || null,
        progress.totalRecords,
        progress.processedRecords,
        progress.successfulRecords,
        progress.failedRecords,
        progress.lastError?.message || null,
        JSON.stringify(progress.metadata || {}),
      ]);
      
      // Log metrics if available
      if (progress.recordsPerSecond) {
        await this.logSyncMetric(progress.id, 'PERFORMANCE', 'records_per_second', progress.recordsPerSecond, 'rps');
      }
      
      if (progress.estimatedTimeRemaining) {
        await this.logSyncMetric(progress.id, 'PERFORMANCE', 'estimated_time_remaining', progress.estimatedTimeRemaining, 'ms');
      }
      
    } catch (error) {
      logger.error('Failed to log sync result', { 
        error: error.message, 
        progressId: progress.id 
      });
    } finally {
      client.release();
    }
  }

  /**
   * Log sync metric
   */
  async logSyncMetric(
    syncLogId: string, 
    metricType: 'PERFORMANCE' | 'ERROR' | 'BUSINESS',
    metricName: string, 
    metricValue: number, 
    unit: string,
    metadata?: any
  ): Promise<void> {
    const query = `
      INSERT INTO ${DATABASE_TABLES.syncMetrics} (
        sync_log_id, metric_type, metric_name, metric_value, unit, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6)
    `;
    
    try {
      await this.pool.query(query, [
        syncLogId, metricType, metricName, metricValue, unit, 
        JSON.stringify(metadata || {})
      ]);
    } catch (error) {
      logger.error('Failed to log sync metric', { error: error.message });
    }
  }

  /**
   * Get sync statistics
   */
  async getSyncStatistics(): Promise<any> {
    const query = `
      SELECT 
        data_type,
        COUNT(*) as total_syncs,
        COUNT(CASE WHEN status = 'COMPLETED' THEN 1 END) as successful_syncs,
        COUNT(CASE WHEN status = 'FAILED' THEN 1 END) as failed_syncs,
        AVG(CASE WHEN status = 'COMPLETED' THEN processed_records END) as avg_records_processed,
        AVG(CASE WHEN status = 'COMPLETED' THEN EXTRACT(EPOCH FROM (end_time - start_time)) END) as avg_duration_seconds,
        MAX(start_time) as last_sync_time
      FROM ${DATABASE_TABLES.syncLog}
      WHERE start_time > NOW() - INTERVAL '30 days'
      GROUP BY data_type
      ORDER BY data_type
    `;
    
    try {
      const result = await this.pool.query(query);
      return result.rows;
    } catch (error) {
      logger.error('Failed to get sync statistics', { error: error.message });
      return [];
    }
  }

  /**
   * Get sync history
   */
  async getSyncHistory(limit: number = 50): Promise<any[]> {
    const query = `
      SELECT 
        id, data_type, status, start_time, end_time, total_records,
        processed_records, successful_records, failed_records, error_message
      FROM ${DATABASE_TABLES.syncLog}
      ORDER BY start_time DESC
      LIMIT $1
    `;
    
    try {
      const result = await this.pool.query(query, [limit]);
      return result.rows;
    } catch (error) {
      logger.error('Failed to get sync history', { error: error.message });
      return [];
    }
  }

  /**
   * Get stok statistics
   */
  async getStokStatistics(): Promise<any> {
    const query = `
      SELECT 
        COUNT(*) as total_stoks,
        COUNT(DISTINCT sto_marka) as unique_brands,
        COUNT(DISTINCT sto_kat1_adi) as unique_categories,
        COUNT(CASE WHEN bar_kodu IS NOT NULL THEN 1 END) as stoks_with_barcode,
        COUNT(CASE WHEN sto_uretici_kodu IS NOT NULL THEN 1 END) as stoks_with_manufacturer
      FROM ${DATABASE_TABLES.stoklar}
    `;
    
    try {
      const result = await this.pool.query(query);
      return result.rows[0];
    } catch (error) {
      logger.error('Failed to get stok statistics', { error: error.message });
      return {};
    }
  }

  /**
   * Get satis statistics
   */
  async getSatisStatistics(dateFrom?: string, dateTo?: string): Promise<any> {
    let whereClause = 'WHERE is_active = true';
    const params: any[] = [];
    
    if (dateFrom && dateTo) {
      whereClause = 'WHERE is_active = true AND tarih BETWEEN $1 AND $2';
      params.push(dateFrom, dateTo);
    }
    
    const query = `
      WITH satis_summary AS (
        SELECT 
          COUNT(*) as total_satis,
          SUM(satis_tutar) as total_amount,
          SUM(toplam_kar) as total_profit,
          AVG(satis_tutar) as average_order_value
        FROM ${DATABASE_TABLES.satislar}
        ${whereClause}
      ),
      top_customers AS (
        SELECT 
          cari_kodu, 
          cari_adi, 
          SUM(brut_tutar) as total_amount
        FROM ${DATABASE_TABLES.satislar}
        ${whereClause}
        GROUP BY cari_kodu, cari_adi
        ORDER BY total_amount DESC
        LIMIT 10
      ),
      top_products AS (
        SELECT 
          stok_kodu, 
          stok_adi, 
          SUM(miktar) as total_quantity
        FROM ${DATABASE_TABLES.satislar}
        ${whereClause}
        GROUP BY stok_kodu, stok_adi
        ORDER BY total_quantity DESC
        LIMIT 10
      )
      SELECT 
        (SELECT row_to_json(satis_summary) FROM satis_summary) as summary,
        (SELECT json_agg(top_customers) FROM top_customers) as top_customers,
        (SELECT json_agg(top_products) FROM top_products) as top_products
    `;
    
    try {
      const result = await this.pool.query(query, params);
      const row = result.rows[0];
      return {
        ...row.summary,
        topCustomers: row.top_customers || [],
        topProducts: row.top_products || [],
      };
    } catch (error) {
      logger.error('Failed to get satis statistics', { error: error.message });
      return {};
    }
  }

  /**
   * Validate satis calculations
   */
  async validateSatisCalculations(): Promise<any> {
    const query = `
      SELECT 
        id,
        belge_no,
        miktar,
        birim_fiyat,
        iskonto,
        kdv_orani,
        kdv_tutari,
        net_tutar,
        brut_tutar,
        ROUND((miktar * birim_fiyat) - COALESCE(iskonto, 0), 4) as expected_net_tutar,
        ROUND(((miktar * birim_fiyat) - COALESCE(iskonto, 0)) * kdv_orani / 100, 4) as expected_kdv_tutari,
        ROUND(((miktar * birim_fiyat) - COALESCE(iskonto, 0)) * (1 + kdv_orani / 100), 4) as expected_brut_tutar
      FROM ${DATABASE_TABLES.satislar}
      WHERE 
        ABS(net_tutar - ROUND((miktar * birim_fiyat) - COALESCE(iskonto, 0), 4)) > 0.01
        OR ABS(kdv_tutari - ROUND(((miktar * birim_fiyat) - COALESCE(iskonto, 0)) * kdv_orani / 100, 4)) > 0.01
        OR ABS(brut_tutar - ROUND(((miktar * birim_fiyat) - COALESCE(iskonto, 0)) * (1 + kdv_orani / 100), 4)) > 0.01
      LIMIT 100
    `;
    
    try {
      const result = await this.pool.query(query);
      const totalQuery = `SELECT COUNT(*) as total FROM ${DATABASE_TABLES.satislar}`;
      const totalResult = await this.pool.query(totalQuery);
      
      return {
        validRecords: totalResult.rows[0].total - result.rows.length,
        invalidRecords: result.rows.length,
        calculationErrors: result.rows.map(row => ({
          id: row.id,
          belgeNo: row.belge_no,
          expectedAmount: row.expected_brut_tutar,
          actualAmount: row.brut_tutar,
          difference: Math.abs(row.brut_tutar - row.expected_brut_tutar),
        })),
      };
    } catch (error) {
      logger.error('Failed to validate satis calculations', { error: error.message });
      return {
        validRecords: 0,
        invalidRecords: 0,
        calculationErrors: [],
      };
    }
  }

  /**
   * Execute raw query
   */
  async query(text: string, params?: any[]): Promise<QueryResult> {
    return await this.pool.query(text, params);
  }

  /**
   * Get a client from the pool
   */
  async getClient(): Promise<PoolClient> {
    return await this.pool.connect();
  }

  /**
   * Close all connections
   */
  async close(): Promise<void> {
    await this.pool.end();
    logger.info('Database service closed');
  }
}