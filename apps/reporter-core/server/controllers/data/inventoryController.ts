/**
 * Envanter Data Controller
 * Turkish ERP Reporter Artsistem - Envanter Management
 */

import { Request, Response, NextFunction } from 'express';
import { ERPDataService, ERPApiError } from '../../services/external/erpDataService';
import { databaseService } from '../../../lib/database-new';
import logger from '../../config/logger';
import moment from 'moment-timezone';

export interface InventoryQueryParams {
  page?: number;
  limit?: number;
  stok_kodu?: string;
  marka?: string;
  kat1?: string;
  urun_sorumlusu?: string;
  min_miktar?: number;
  max_miktar?: number;
  has_stock?: boolean;
  sync?: boolean;
  cache?: boolean;
}

export class InventoryController {
  private erpService: ERPDataService;
  private dbService = databaseService;

  constructor() {
    this.erpService = new ERPDataService();
    // Ensure database service is initialized
    if (!this.dbService.isReady()) {
      this.dbService.initialize().catch(err => 
        logger.error('Failed to initialize database service in InventoryController', err)
      );
    }
  }

  /**
   * Get inventory data with optional sync from ERP
   * GET /api/data/inventory
   */
  async getInventoryData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `inventory_${Date.now()}`;
    
    try {
      const params = this.validateQueryParams(req.query);
      
      logger.info(`[${requestId}] Inventory data request`, {
        params,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      let result;
      let dataSource = 'database';

      // If sync is requested or no data in database, fetch from ERP
      if (params.sync || await this.shouldFetchFromERP()) {
        logger.info(`[${requestId}] Fetching inventory data from ERP`);
        
        const erpResponse = await this.erpService.getInventoryData();
        
        if (erpResponse.success) {
          // Save to database
          const saveResult = await this.saveInventoryDataToDatabase(erpResponse.data, requestId);
          logger.info(`[${requestId}] Saved ${saveResult.inserted} inventory records to database`);
          
          result = {
            success: true,
            data: erpResponse.data,
            pagination: this.createPagination(erpResponse.data, params),
            metadata: {
              recordCount: erpResponse.recordCount,
              source: 'erp_sync',
              syncedAt: erpResponse.timestamp,
              databaseRecords: saveResult.inserted
            }
          };
          dataSource = 'erp_sync';
        } else {
          throw new Error('Failed to fetch data from ERP');
        }
      } else {
        // Fetch from database
        logger.info(`[${requestId}] Fetching inventory data from database`);
        
        const dbData = await this.fetchInventoryDataFromDatabase(params, requestId);
        
        result = {
          success: true,
          data: dbData.records,
          pagination: this.createPagination(dbData.records, params, dbData.total),
          metadata: {
            recordCount: dbData.total,
            source: 'database',
            queriedAt: moment().tz('Europe/Istanbul').toISOString()
          }
        };
      }

      const duration = Date.now() - startTime;
      
      logger.info(`[${requestId}] Inventory data request completed`, {
        duration,
        recordCount: result.data.length,
        source: dataSource
      });

      res.status(200).json({
        ...result,
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error(`[${requestId}] Inventory data request failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration,
        stack: error instanceof Error ? error.stack : undefined
      });

      if (error && typeof error === 'object' && 'code' in error) {
        const erpError = error as ERPApiError;
        return res.status(502).json({
          success: false,
          error: {
            code: erpError.code,
            message: erpError.message,
            source: 'erp_api',
            timestamp: erpError.timestamp
          },
          requestId
        });
      }

      next(error);
    }
  }

  /**
   * Sync inventory data from ERP to database
   * POST /api/data/inventory/sync
   */
  async syncInventoryData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `inventory_sync_${Date.now()}`;
    
    try {
      const { force = false } = req.body;
      
      logger.info(`[${requestId}] Inventory sync initiated`, {
        force,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      // Check if recent sync exists (unless forced)
      if (!force) {
        const lastSync = await this.getLastSyncInfo('inventory');
        if (lastSync && moment().diff(moment(lastSync.completed_at), 'minutes') < 60) { // 1 hour for inventory
          return res.status(200).json({
            success: true,
            message: 'Recent sync found, skipping. Use force=true to override.',
            lastSync,
            requestId
          });
        }
      }

      // Log sync start
      const syncLogId = await this.logSyncStart('inventory', requestId);

      const erpResponse = await this.erpService.getInventoryData();
      
      if (!erpResponse.success) {
        await this.logSyncError(syncLogId, 'Failed to fetch from ERP');
        throw new Error('Failed to fetch inventory data from ERP');
      }

      const saveResult = await this.saveInventoryDataToDatabase(erpResponse.data, requestId);
      
      // Log sync completion
      await this.logSyncComplete(syncLogId, saveResult);

      const duration = Date.now() - startTime;

      logger.info(`[${requestId}] Inventory sync completed`, {
        duration,
        recordsProcessed: erpResponse.recordCount,
        recordsInserted: saveResult.inserted,
        recordsUpdated: saveResult.updated
      });

      res.status(200).json({
        success: true,
        message: 'Inventory data synchronized successfully',
        data: {
          recordsProcessed: erpResponse.recordCount,
          recordsInserted: saveResult.inserted,
          recordsUpdated: saveResult.updated,
          errors: saveResult.errors
        },
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        },
        requestId
      });

    } catch (error) {
      const duration = Date.now() - startTime;
      
      logger.error(`[${requestId}] Inventory sync failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Get inventory summary statistics
   * GET /api/data/inventory/summary
   */
  async getInventorySummary(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `inventory_summary_${Date.now()}`;
    
    try {
      logger.info(`[${requestId}] Inventory summary request`);

      const summaryQuery = `
        SELECT 
          COUNT(*) as total_products,
          COUNT(CASE WHEN eldeki_miktar > 0 THEN 1 END) as products_in_stock,
          COUNT(CASE WHEN eldeki_miktar = 0 THEN 1 END) as out_of_stock,
          COUNT(CASE WHEN eldeki_miktar <= 10 AND eldeki_miktar > 0 THEN 1 END) as low_stock,
          SUM(eldeki_miktar) as total_quantity,
          SUM(envanter) as total_inventory_value_usd,
          AVG(usd_maliyet) as avg_cost_per_unit,
          COUNT(DISTINCT marka) as total_brands,
          COUNT(DISTINCT kat1) as total_categories
        FROM raw_envanter 
        WHERE is_active = true
      `;

      const categoryQuery = `
        SELECT 
          kat1,
          COUNT(*) as product_count,
          SUM(eldeki_miktar) as total_quantity,
          SUM(envanter) as category_value_usd
        FROM raw_envanter 
        WHERE is_active = true AND kat1 IS NOT NULL
        GROUP BY kat1
        ORDER BY category_value_usd DESC
        LIMIT 10
      `;

      const brandQuery = `
        SELECT 
          marka,
          COUNT(*) as product_count,
          SUM(eldeki_miktar) as total_quantity,
          SUM(envanter) as brand_value_usd
        FROM raw_envanter 
        WHERE is_active = true AND marka IS NOT NULL
        GROUP BY marka
        ORDER BY brand_value_usd DESC
        LIMIT 10
      `;

      const [summaryResult, categoryResult, brandResult] = await Promise.all([
        this.dbService.query(summaryQuery, [], "readonly"),
        this.dbService.query(categoryQuery, [], "readonly"),
        this.dbService.query(brandQuery, [], "readonly")
      ]);

      const duration = Date.now() - startTime;

      res.status(200).json({
        success: true,
        data: {
          summary: summaryResult.rows[0],
          topCategories: categoryResult.rows,
          topBrands: brandResult.rows
        },
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      logger.error(`[${requestId}] Inventory summary request failed`, error);
      next(error);
    }
  }

  /**
   * Clear inventory data cache
   * DELETE /api/data/inventory/cache
   */
  async clearInventoryCache(req: Request, res: Response) {
    try {
      this.erpService.clearCache('inventory');
      
      logger.info('Inventory cache cleared', {
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      res.status(200).json({
        success: true,
        message: 'Inventory cache cleared successfully',
        timestamp: moment().tz('Europe/Istanbul').toISOString()
      });

    } catch (error) {
      logger.error('Failed to clear inventory cache', error);
      res.status(500).json({
        success: false,
        error: 'Failed to clear cache',
        timestamp: moment().tz('Europe/Istanbul').toISOString()
      });
    }
  }

  /**
   * Validate and sanitize query parameters
   */
  private validateQueryParams(query: any): InventoryQueryParams {
    const params: InventoryQueryParams = {};

    // Pagination
    if (query.page) {
      const page = parseInt(query.page);
      if (isNaN(page) || page < 1) {
        throw new Error('page must be a positive integer');
      }
      params.page = page;
    }

    if (query.limit) {
      const limit = parseInt(query.limit);
      if (isNaN(limit) || limit < 1 || limit > 1000) {
        throw new Error('limit must be between 1 and 1000');
      }
      params.limit = limit;
    }

    // Filters
    if (query.stok_kodu) params.stok_kodu = String(query.stok_kodu).trim();
    if (query.marka) params.marka = String(query.marka).trim();
    if (query.kat1) params.kat1 = String(query.kat1).trim();
    if (query.urun_sorumlusu) params.urun_sorumlusu = String(query.urun_sorumlusu).trim();

    // Numeric filters
    if (query.min_miktar) {
      const min = parseFloat(query.min_miktar);
      if (isNaN(min) || min < 0) {
        throw new Error('min_miktar must be a non-negative number');
      }
      params.min_miktar = min;
    }

    if (query.max_miktar) {
      const max = parseFloat(query.max_miktar);
      if (isNaN(max) || max < 0) {
        throw new Error('max_miktar must be a non-negative number');
      }
      params.max_miktar = max;
    }

    // Boolean filters
    if (query.has_stock !== undefined) {
      params.has_stock = query.has_stock === 'true' || query.has_stock === '1';
    }

    // Flags
    params.sync = query.sync === 'true' || query.sync === '1';
    params.cache = query.cache !== 'false' && query.cache !== '0';

    return params;
  }

  /**
   * Check if we should fetch from ERP instead of database
   */
  private async shouldFetchFromERP(): Promise<boolean> {
    try {
      // Check if we have recent inventory data (within last 2 hours)
      const recentData = await this.dbService.query(`
        SELECT COUNT(*) as count 
        FROM raw_envanter 
        WHERE last_sync > NOW() - INTERVAL '2 hours'
        LIMIT 1
      `);

      return parseInt(recentData.rows[0]?.count || '0') === 0;
    } catch (error) {
      logger.warn('Failed to check database for recent inventory data, defaulting to ERP fetch', error);
      return true;
    }
  }

  /**
   * Save inventory data to PostgreSQL database
   */
  private async saveInventoryDataToDatabase(data: any[], requestId: string) {
    const result = {
      inserted: 0,
      updated: 0,
      errors: [] as string[]
    };

    try {
      await this.dbService.beginTransaction();

      for (const record of data) {
        try {
          const query = `
            INSERT INTO raw_envanter (
              stok_kodu, stok_adi, kat1, kat2, kat3, kat4, kat5, marka, urun_sorumlusu,
              eldeki_miktar, usd_maliyet, envanter, envanter_360, envanter_240, envanter_120,
              envanter_90, envanter_60, envanter_45, envanter_30,
              son_alistan_gecen_gun, son_alis_tarihi, son_alis_fiyat, son_alis_cari_kodu,
              son_alis_cari, son_alis_miktar, son_alis_vade,
              ciro_3_ay_once, kar_3_ay_once, ciro_2_ay_once, kar_2_ay_once,
              ciro_1_ay_once, kar_1_ay_once, ciro_mevcut_ay, kar_mevcut_ay,
              sat_adet_3_ay_once, sat_adet_2_ay_once, sat_adet_1_ay_once, sat_adet_mevcut_ay,
              ith_ics, siparis, siparis_istanbul, siparis_ankara, siparis_gaziantep, siparis_toplam,
              stok_istanbul, stok_ankara, stok_gaziantep, stok_toplam,
              last_sync
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9,
              $10, $11, $12, $13, $14, $15,
              $16, $17, $18, $19,
              $20, $21, $22, $23,
              $24, $25, $26,
              $27, $28, $29, $30,
              $31, $32, $33, $34,
              $35, $36, $37, $38,
              $39, $40, $41, $42, $43, $44,
              $45, $46, $47, $48,
              CURRENT_TIMESTAMP
            )
            ON CONFLICT (stok_kodu) 
            DO UPDATE SET
              stok_adi = EXCLUDED.stok_adi,
              eldeki_miktar = EXCLUDED.eldeki_miktar,
              envanter = EXCLUDED.envanter,
              usd_maliyet = EXCLUDED.usd_maliyet,
              last_sync = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          `;

          const values = [
            record.stok_kodu, record.stok_adi, record.kat1, record.kat2, record.kat3, record.kat4, record.kat5, 
            record.marka, record.urun_sorumlusu,
            record.eldeki_miktar, record.usd_maliyet, record.envanter, record.envanter_360, record.envanter_240, record.envanter_120,
            record.envanter_90, record.envanter_60, record.envanter_45, record.envanter_30,
            record.son_alistan_gecen_gun, record.son_alis_tarihi, record.son_alis_fiyat, record.son_alis_cari_kodu,
            record.son_alis_cari, record.son_alis_miktar, record.son_alis_vade,
            record.ciro_3_ay_once, record.kar_3_ay_once, record.ciro_2_ay_once, record.kar_2_ay_once,
            record.ciro_1_ay_once, record.kar_1_ay_once, record.ciro_mevcut_ay, record.kar_mevcut_ay,
            record.sat_adet_3_ay_once, record.sat_adet_2_ay_once, record.sat_adet_1_ay_once, record.sat_adet_mevcut_ay,
            record.ith_ics, record.siparis, record.siparis_istanbul, record.siparis_ankara, record.siparis_gaziantep, record.siparis_toplam,
            record.stok_istanbul, record.stok_ankara, record.stok_gaziantep, record.stok_toplam
          ];

          await this.dbService.query(query, values);
          result.inserted++;

        } catch (error) {
          const errorMsg = `Failed to save inventory record ${record.stok_kodu}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          result.errors.push(errorMsg);
          logger.warn(`[${requestId}] ${errorMsg}`);
        }
      }

      await this.dbService.commitTransaction();
      
      logger.info(`[${requestId}] Inventory data saved successfully`, {
        inserted: result.inserted,
        errors: result.errors.length
      });

    } catch (error) {
      await this.dbService.rollbackTransaction();
      logger.error(`[${requestId}] Failed to save inventory data to database`, error);
      throw error;
    }

    return result;
  }

  /**
   * Fetch inventory data from PostgreSQL database
   */
  private async fetchInventoryDataFromDatabase(params: InventoryQueryParams, requestId: string) {
    try {
      let whereConditions: string[] = [];
      let queryParams: any[] = [];
      let paramIndex = 1;

      // Filters
      if (params.stok_kodu) {
        whereConditions.push(`stok_kodu = $${paramIndex}`);
        queryParams.push(params.stok_kodu);
        paramIndex++;
      }

      if (params.marka) {
        whereConditions.push(`marka ILIKE $${paramIndex}`);
        queryParams.push(`%${params.marka}%`);
        paramIndex++;
      }

      if (params.kat1) {
        whereConditions.push(`kat1 ILIKE $${paramIndex}`);
        queryParams.push(`%${params.kat1}%`);
        paramIndex++;
      }

      if (params.urun_sorumlusu) {
        whereConditions.push(`urun_sorumlusu ILIKE $${paramIndex}`);
        queryParams.push(`%${params.urun_sorumlusu}%`);
        paramIndex++;
      }

      if (params.min_miktar !== undefined) {
        whereConditions.push(`eldeki_miktar >= $${paramIndex}`);
        queryParams.push(params.min_miktar);
        paramIndex++;
      }

      if (params.max_miktar !== undefined) {
        whereConditions.push(`eldeki_miktar <= $${paramIndex}`);
        queryParams.push(params.max_miktar);
        paramIndex++;
      }

      if (params.has_stock !== undefined) {
        if (params.has_stock) {
          whereConditions.push('eldeki_miktar > 0');
        } else {
          whereConditions.push('eldeki_miktar = 0');
        }
      }

      // Build the main query
      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
      
      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM raw_envanter ${whereClause}`;
      const countResult = await this.dbService.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // Pagination
      const page = params.page || 1;
      const limit = params.limit || 100;
      const offset = (page - 1) * limit;

      // Get data with pagination
      const dataQuery = `
        SELECT 
          stok_kodu, 
          stok_adi, 
          kat1, 
          kat2, 
          kat3, 
          kat4, 
          kat5, 
          marka, 
          urun_sorumlusu,
          eldeki_miktar,
          usd_maliyet, 
          envanter, 
          envanter_360, 
          envanter_240, 
          envanter_120, 
          envanter_90, 
          envanter_60, 
          envanter_45, 
          envanter_30,
          son_alistan_gecen_gun, 
          son_alis_tarihi, 
          son_alis_fiyat, 
          son_alis_cari_kodu, 
          son_alis_cari, 
          son_alis_miktar, 
          son_alis_vade,
          ciro_3_ay_once, 
          kar_3_ay_once, 
          ciro_2_ay_once, 
          kar_2_ay_once, 
          ciro_1_ay_once, 
          kar_1_ay_once, 
          ciro_mevcut_ay, 
          kar_mevcut_ay,
          sat_adet_3_ay_once, 
          sat_adet_2_ay_once, 
          sat_adet_1_ay_once, 
          sat_adet_mevcut_ay,
          ith_ics, 
          siparis,
          siparis_istanbul, 
          siparis_ankara, 
          siparis_gaziantep, 
          siparis_toplam,
          stok_istanbul, 
          stok_ankara, 
          stok_gaziantep, 
          stok_toplam,
          created_at,
          updated_at,
          last_sync
        FROM raw_envanter 
        ${whereClause}
        ORDER BY envanter DESC, eldeki_miktar DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      
      queryParams.push(limit, offset);
      const dataResult = await this.dbService.query(dataQuery, queryParams);

      logger.info(`[${requestId}] Fetched ${dataResult.rows.length} inventory records from database`);

      return {
        records: dataResult.rows,
        total
      };

    } catch (error) {
      logger.error(`[${requestId}] Failed to fetch inventory data from database`, error);
      throw error;
    }
  }

  /**
   * Create pagination metadata
   */
  private createPagination(data: any[], params: InventoryQueryParams, total?: number) {
    const page = params.page || 1;
    const limit = params.limit || 100;
    const actualTotal = total || data.length;
    const totalPages = Math.ceil(actualTotal / limit);

    return {
      page,
      limit,
      total: actualTotal,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1
    };
  }

  /**
   * Sync logging methods (reused from other controllers)
   */
  private async getLastSyncInfo(endpoint: string) {
    try {
      const result = await this.dbService.query(`
        SELECT * FROM api_sync_log 
        WHERE endpoint = $1 AND status = 'success'
        ORDER BY completed_at DESC 
        LIMIT 1
      `, [endpoint]);

      return result.rows[0] || null;
    } catch (error) {
      logger.warn('Failed to get last sync info', error);
      return null;
    }
  }

  private async logSyncStart(endpoint: string, requestId: string): Promise<number> {
    try {
      const result = await this.dbService.query(`
        INSERT INTO api_sync_log (endpoint, sync_type, status, started_at)
        VALUES ($1, 'full', 'in_progress', CURRENT_TIMESTAMP)
        RETURNING id
      `, [endpoint]);

      return result.rows[0].id;
    } catch (error) {
      logger.warn('Failed to log sync start', error);
      return 0;
    }
  }

  private async logSyncComplete(syncLogId: number, result: any) {
    try {
      await this.dbService.query(`
        UPDATE api_sync_log 
        SET status = 'success',
            records_processed = $2,
            records_inserted = $3,
            records_updated = $4,
            completed_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [syncLogId, result.inserted + result.updated, result.inserted, result.updated]);
    } catch (error) {
      logger.warn('Failed to log sync completion', error);
    }
  }

  private async logSyncError(syncLogId: number, errorMessage: string) {
    try {
      await this.dbService.query(`
        UPDATE api_sync_log 
        SET status = 'failed',
            error_message = $2,
            completed_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `, [syncLogId, errorMessage]);
    } catch (error) {
      logger.warn('Failed to log sync error', error);
    }
  }
}

export default InventoryController;