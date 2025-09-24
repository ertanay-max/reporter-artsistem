/**
 * Stoklar Controller
 * Turkish ERP Reporter Artsistem - Stoklar Data Management
 */

import { Request, Response, NextFunction } from 'express';
import { ERPDataService, ERPApiError } from '../../services/external/erpDataService';
import { databaseService } from '../../../lib/database-new';
import logger from '../../config/logger';
import moment from 'moment-timezone';
import { CurrencyFormatter } from '../../utils/currencyFormatter';
import * as XLSX from 'xlsx';

export interface StoklarQueryParams {
  page?: number;
  limit?: number;
  sto_kod?: string;
  sto_marka?: string;
  sto_kat1_adi?: string;
  sto_doviz_cinsi?: 'USD' | 'TL' | 'EUR';
  sync?: boolean;
  cache?: boolean;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  format?: 'json' | 'excel';
  filter?: { [key: string]: string };
}

export class StoklarController {
  private erpService: ERPDataService;
  private dbService = databaseService;

  constructor() {
    this.erpService = new ERPDataService();
    // Ensure database service is initialized
    if (!this.dbService.isReady()) {
      this.dbService.initialize().catch(err => 
        logger.error('Failed to initialize database service in StoklarController', err)
      );
    }
  }

  /**
   * Get stoklar data with optional sync from ERP
   * GET /api/data/stoklar
   */
  async getStoklarData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `stoklar_${Date.now()}`;
    
    try {
      const params = this.validateQueryParams(req.query);
      
      logger.info(`[${requestId}] Stoklar data request`, {
        params,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      let result;
      let dataSource = 'database';

      // If sync is requested or no data in database, fetch from ERP
      if (params.sync || await this.shouldFetchFromERP()) {
        logger.info(`[${requestId}] Fetching stoklar data from ERP`);
        
        const erpResponse = await this.erpService.getStoklarData();
        
        if (erpResponse.success) {
          // Save to database
          const saveResult = await this.saveStoklarDataToDatabase(erpResponse.data, requestId);
          logger.info(`[${requestId}] Saved ${saveResult.inserted} stoklar records to database`);
          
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
        logger.info(`[${requestId}] Fetching stoklar data from database`);
        
        const dbData = await this.fetchStoklarDataFromDatabase(params, requestId);
        
        // Apply currency formatting
        const currencyFields = CurrencyFormatter.getCurrencyFieldsConfig('raw_stoklar');
        const formattedData = CurrencyFormatter.formatDataWithCurrency(dbData.records, currencyFields);
        
        result = {
          success: true,
          data: formattedData,
          pagination: this.createPagination(formattedData, params, dbData.total),
          metadata: {
            recordCount: dbData.total,
            source: 'database',
            queriedAt: moment().tz('Europe/Istanbul').toISOString(),
            currencyFields: currencyFields.map(cf => cf.field)
          }
        };
      }

      const duration = Date.now() - startTime;
      
      logger.info(`[${requestId}] Stoklar data request completed`, {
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
      
      logger.error(`[${requestId}] Stoklar data request failed`, {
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
   * Sync stoklar data from ERP to database
   * POST /api/data/stoklar/sync
   */
  async syncStoklarData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `stoklar_sync_${Date.now()}`;
    
    try {
      const { force = false } = req.body;
      
      logger.info(`[${requestId}] Stock master sync initiated`, {
        force,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      // Check if recent sync exists (unless forced)
      if (!force) {
        const lastSync = await this.getLastSyncInfo('raw_stoklar');
        if (lastSync && moment().diff(moment(lastSync.completed_at), 'hours') < 6) { // 6 hours for stock master
          return res.status(200).json({
            success: true,
            message: 'Recent sync found, skipping. Use force=true to override.',
            lastSync,
            requestId
          });
        }
      }

      // Log sync start
      const syncLogId = await this.logSyncStart('raw_stoklar', requestId);

      const erpResponse = await this.erpService.getStoklarData();
      
      if (!erpResponse.success) {
        await this.logSyncError(syncLogId, 'Failed to fetch from ERP');
        throw new Error('Failed to fetch stock master data from ERP');
      }

      const saveResult = await this.saveStoklarDataToDatabase(erpResponse.data, requestId);
      
      // Log sync completion
      await this.logSyncComplete(syncLogId, saveResult);

      const duration = Date.now() - startTime;

      logger.info(`[${requestId}] Stock master sync completed`, {
        duration,
        recordsProcessed: erpResponse.recordCount,
        recordsInserted: saveResult.inserted,
        recordsUpdated: saveResult.updated
      });

      res.status(200).json({
        success: true,
        message: 'Stock master data synchronized successfully',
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
      
      logger.error(`[${requestId}] Stock master sync failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Get stock master summary statistics
   * GET /api/data/stoklar/summary
   */
  async getStoklarSummary(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `raw_stoklar_summary_${Date.now()}`;
    
    try {
      logger.info(`[${requestId}] Stock master summary request`);

      const summaryQuery = `
        SELECT 
          COUNT(*) as total_products,
          COUNT(DISTINCT sto_marka) as total_brands,
          COUNT(DISTINCT sto_kat1_adi) as total_categories,
          COUNT(DISTINCT sto_doviz_cinsi) as currencies_used,
          COUNT(CASE WHEN bar_kodu IS NOT NULL THEN 1 END) as products_with_barcode,
          COUNT(CASE WHEN sto_uretici_kodu IS NOT NULL THEN 1 END) as products_with_manufacturer_code
        FROM raw_stoklar
      `;

      const brandQuery = `
        SELECT 
          sto_marka,
          COUNT(*) as product_count
        FROM raw_stoklar 
        WHERE sto_marka IS NOT NULL
        GROUP BY sto_marka
        ORDER BY product_count DESC
        LIMIT 10
      `;

      const categoryQuery = `
        SELECT 
          sto_kat1_adi,
          COUNT(*) as product_count
        FROM raw_stoklar 
        WHERE sto_kat1_adi IS NOT NULL
        GROUP BY sto_kat1_adi
        ORDER BY product_count DESC
        LIMIT 10
      `;

      const currencyQuery = `
        SELECT 
          sto_doviz_cinsi,
          COUNT(*) as product_count
        FROM raw_stoklar 
        WHERE sto_doviz_cinsi IS NOT NULL
        GROUP BY sto_doviz_cinsi
        ORDER BY product_count DESC
      `;

      const [summaryResult, brandResult, categoryResult, currencyResult] = await Promise.all([
        this.dbService.query(summaryQuery, [], 'readonly'),
        this.dbService.query(brandQuery, [], 'readonly'),
        this.dbService.query(categoryQuery, [], 'readonly'),
        this.dbService.query(currencyQuery, [], 'readonly')
      ]);

      const duration = Date.now() - startTime;

      res.status(200).json({
        success: true,
        data: {
          summary: summaryResult.rows[0],
          topBrands: brandResult.rows,
          topCategories: categoryResult.rows,
          currencyDistribution: currencyResult.rows
        },
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      logger.error(`[${requestId}] Stock master summary request failed`, error);
      next(error);
    }
  }

  /**
   * Clear stock master data cache
   * DELETE /api/data/stoklar/cache
   */
  async clearStoklarCache(req: Request, res: Response) {
    try {
      this.erpService.clearCache('raw_stoklar');
      
      logger.info('Stock master cache cleared', {
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      res.status(200).json({
        success: true,
        message: 'Stock master cache cleared successfully',
        timestamp: moment().tz('Europe/Istanbul').toISOString()
      });

    } catch (error) {
      logger.error('Failed to clear stock master cache', error);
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
  private validateQueryParams(query: any): StoklarQueryParams {
    const params: StoklarQueryParams = {};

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
    if (query.sto_kod) params.sto_kod = String(query.sto_kod).trim();
    if (query.sto_marka) params.sto_marka = String(query.sto_marka).trim();
    if (query.sto_kat1_adi) params.sto_kat1_adi = String(query.sto_kat1_adi).trim();
    
    if (query.sto_doviz_cinsi) {
      const currency = String(query.sto_doviz_cinsi).toUpperCase();
      if (!['USD', 'TL', 'EUR'].includes(currency)) {
        throw new Error('sto_doviz_cinsi must be USD, TL, or EUR');
      }
      params.sto_doviz_cinsi = currency as 'USD' | 'TL' | 'EUR';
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
      // Check if we have recent stock master data (within last 6 hours)
      const recentData = await this.dbService.query(`
        SELECT COUNT(*) as count 
        FROM raw_stoklar 
        WHERE last_sync > NOW() - INTERVAL '6 hours'
        LIMIT 1
      `, [], 'readonly');

      return parseInt(recentData.rows[0]?.count || '0') === 0;
    } catch (error) {
      logger.warn('Failed to check database for recent stock master data, defaulting to ERP fetch', error);
      return true;
    }
  }

  /**
   * Save stock master data to PostgreSQL database
   */
  private async saveStoklarDataToDatabase(data: any[], requestId: string) {
    const result = {
      inserted: 0,
      updated: 0,
      errors: [] as string[]
    };

    try {
      // Use transaction with app user for read/write operations
      await this.dbService.transaction(async (client) => {
        for (const record of data) {
          try {
            const query = `
              INSERT INTO raw_stoklar (
                sto_kod, sto_isim, sto_uretici_kodu, bar_kodu, sto_marka,
                sto_doviz_cinsi, sto_kat1_adi, sto_kat2_adi, sto_kat3_adi,
                sto_urun_sorkod, last_sync
              ) VALUES (
                $1, $2, $3, $4, $5,
                $6, $7, $8, $9,
                $10, CURRENT_TIMESTAMP
              )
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
                last_sync = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            `;

            const values = [
              record.sto_kod, record.sto_isim, record.sto_uretici_kodu, record.bar_kodu, record.sto_marka,
              record.sto_doviz_cinsi, record.sto_kat1_adi, record.sto_kat2_adi, record.sto_kat3_adi,
              record.sto_urun_sorkod
            ];

            await client.query(query, values);
            result.inserted++;

          } catch (error) {
            const errorMsg = `Failed to save stock master record ${record.sto_kod}: ${error instanceof Error ? error.message : 'Unknown error'}`;
            result.errors.push(errorMsg);
            logger.warn(`[${requestId}] ${errorMsg}`);
          }
        }
      }, 'app');
      
      logger.info(`[${requestId}] Stock master data saved successfully`, {
        inserted: result.inserted,
        errors: result.errors.length
      });

    } catch (error) {
      await this.dbService.rollbackTransaction();
      logger.error(`[${requestId}] Failed to save stock master data to database`, error);
      throw error;
    }

    return result;
  }

  /**
   * Fetch stock master data from PostgreSQL database
   */
  private async fetchStoklarDataFromDatabase(params: StoklarQueryParams, requestId: string) {
    try {
      let whereConditions: string[] = [];
      let queryParams: any[] = [];
      let paramIndex = 1;

      // Filters
      if (params.sto_kod) {
        whereConditions.push(`sto_kod = $${paramIndex}`);
        queryParams.push(params.sto_kod);
        paramIndex++;
      }

      if (params.sto_marka) {
        whereConditions.push(`sto_marka ILIKE $${paramIndex}`);
        queryParams.push(`%${params.sto_marka}%`);
        paramIndex++;
      }

      if (params.sto_kat1_adi) {
        whereConditions.push(`sto_kat1_adi ILIKE $${paramIndex}`);
        queryParams.push(`%${params.sto_kat1_adi}%`);
        paramIndex++;
      }

      if (params.sto_doviz_cinsi) {
        whereConditions.push(`sto_doviz_cinsi = $${paramIndex}`);
        queryParams.push(params.sto_doviz_cinsi);
        paramIndex++;
      }

      // Build the main query
      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
      
      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM raw_stoklar ${whereClause}`;
      const countResult = await this.dbService.query(countQuery, queryParams, 'readonly');
      const total = parseInt(countResult.rows[0].total);

      // Pagination
      const page = params.page || 1;
      const limit = params.limit || 100;
      const offset = (page - 1) * limit;

      // Get data with pagination
      const dataQuery = `
        SELECT 
          sto_kod, 
          sto_isim, 
          sto_uretici_kodu, 
          bar_kodu, 
          sto_marka,
          sto_doviz_cinsi, 
          sto_kat1_adi, 
          sto_kat2_adi, 
          sto_kat3_adi,
          sto_urun_sorkod,
          created_at,
          updated_at,
          last_sync
        FROM raw_stoklar 
        ${whereClause}
        ORDER BY sto_isim ASC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      
      queryParams.push(limit, offset);
      const dataResult = await this.dbService.query(dataQuery, queryParams, 'readonly');

      logger.info(`[${requestId}] Fetched ${dataResult.rows.length} stock master records from database`);

      return {
        records: dataResult.rows,
        total
      };

    } catch (error) {
      logger.error(`[${requestId}] Failed to fetch stock master data from database`, error);
      throw error;
    }
  }

  /**
   * Create pagination metadata
   */
  private createPagination(data: any[], params: StoklarQueryParams, total?: number) {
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
      `, [endpoint], 'readonly');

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
      `, [endpoint], 'app');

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
      `, [syncLogId, result.inserted + result.updated, result.inserted, result.updated], 'app');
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
      `, [syncLogId, errorMessage], 'app');
    } catch (error) {
      logger.warn('Failed to log sync error', error);
    }
  }
}

export default StoklarController;