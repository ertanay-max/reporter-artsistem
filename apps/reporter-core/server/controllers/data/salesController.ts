/**
 * Enhanced Sales Data Controller
 * Turkish ERP Reporter Artsistem - Sales Management with Currency Formatting
 */

import { Request, Response, NextFunction } from 'express';
import { ERPDataService, ERPApiError } from '../../services/external/erpDataService';
import { databaseService } from '../../../lib/database-new';
import logger from '../../config/logger';
import moment from 'moment-timezone';
import { CurrencyFormatter } from '../../utils/currencyFormatter';
import * as XLSX from 'xlsx';

export interface SalesQueryParams {
  beginDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  cari_kodu?: string;
  stok_kodu?: string;
  marka?: string;
  doviz?: 'USD' | 'TL' | 'EUR';
  sync?: boolean;
  cache?: boolean;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  format?: 'json' | 'excel';
  filter?: { [key: string]: string };
}

export class SalesController {
  private erpService: ERPDataService;
  private dbService = databaseService;

  constructor() {
    this.erpService = new ERPDataService();
    // Ensure database service is initialized
    if (!this.dbService.isReady()) {
      this.dbService.initialize().catch(err => 
        logger.error('Failed to initialize database service in SalesController', err)
      );
    }
  }

  /**
   * Get sales data with optional sync from ERP
   * GET /api/data/sales
   */
  async getSalesData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `sales_${Date.now()}`;
    
    try {
      const params = this.validateQueryParams(req.query);
      
      logger.info(`[${requestId}] Sales data request`, {
        params,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      let result;
      let dataSource = 'database';

      // If sync is requested or no data in database, fetch from ERP
      if (params.sync || await this.shouldFetchFromERP(params)) {
        logger.info(`[${requestId}] Fetching sales data from ERP`);
        
        const erpResponse = await this.erpService.getSalesData(params.beginDate);
        
        if (erpResponse.success) {
          // Save to database
          const saveResult = await this.saveSalesDataToDatabase(erpResponse.data, requestId);
          logger.info(`[${requestId}] Saved ${saveResult.inserted} sales records to database`);
          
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
        logger.info(`[${requestId}] Fetching sales data from database`);
        
        const dbData = await this.fetchSalesDataFromDatabase(params, requestId);
        
        // Apply currency formatting
        const currencyFields = CurrencyFormatter.getCurrencyFieldsConfig('raw_satislar');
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
      
      logger.info(`[${requestId}] Sales data request completed`, {
        duration,
        recordCount: result.data.length,
        source: dataSource
      });

      // Handle Excel export
      if (params.format === 'excel') {
        return this.exportToExcel(result, 'sales', res);
      }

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
      
      logger.error(`[${requestId}] Sales data request failed`, {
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
   * Sync sales data from ERP to database
   * POST /api/data/sales/sync
   */
  async syncSalesData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `sales_sync_${Date.now()}`;
    
    try {
      const { beginDate, force = false } = req.body;
      
      logger.info(`[${requestId}] Sales sync initiated`, {
        beginDate,
        force,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      // Check if recent sync exists (unless forced)
      if (!force) {
        const lastSync = await this.getLastSyncInfo('sales');
        if (lastSync && moment().diff(moment(lastSync.completed_at), 'minutes') < 30) {
          return res.status(200).json({
            success: true,
            message: 'Recent sync found, skipping. Use force=true to override.',
            lastSync,
            requestId
          });
        }
      }

      // Log sync start
      const syncLogId = await this.logSyncStart('sales', requestId);

      const erpResponse = await this.erpService.getSalesData(beginDate);
      
      if (!erpResponse.success) {
        await this.logSyncError(syncLogId, 'Failed to fetch from ERP');
        throw new Error('Failed to fetch sales data from ERP');
      }

      const saveResult = await this.saveSalesDataToDatabase(erpResponse.data, requestId);
      
      // Log sync completion
      await this.logSyncComplete(syncLogId, saveResult);

      const duration = Date.now() - startTime;

      logger.info(`[${requestId}] Sales sync completed`, {
        duration,
        recordsProcessed: erpResponse.recordCount,
        recordsInserted: saveResult.inserted,
        recordsUpdated: saveResult.updated
      });

      res.status(200).json({
        success: true,
        message: 'Sales data synchronized successfully',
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
      
      logger.error(`[${requestId}] Sales sync failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Clear sales data cache
   * DELETE /api/data/sales/cache
   */
  async clearSalesCache(req: Request, res: Response) {
    try {
      this.erpService.clearCache('sales');
      
      logger.info('Sales cache cleared', {
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      res.status(200).json({
        success: true,
        message: 'Sales cache cleared successfully',
        timestamp: moment().tz('Europe/Istanbul').toISOString()
      });

    } catch (error) {
      logger.error('Failed to clear sales cache', error);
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
  private validateQueryParams(query: any): SalesQueryParams {
    const params: SalesQueryParams = {};

    // Date validation
    if (query.beginDate) {
      if (!moment(query.beginDate, 'DD.MM.YYYY', true).isValid()) {
        throw new Error('beginDate must be in DD.MM.YYYY format');
      }
      params.beginDate = query.beginDate;
    }

    if (query.endDate) {
      if (!moment(query.endDate, 'DD.MM.YYYY', true).isValid()) {
        throw new Error('endDate must be in DD.MM.YYYY format');
      }
      params.endDate = query.endDate;
    }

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
    if (query.cari_kodu) params.cari_kodu = String(query.cari_kodu).trim();
    if (query.stok_kodu) params.stok_kodu = String(query.stok_kodu).trim();
    if (query.marka) params.marka = String(query.marka).trim();
    
    if (query.doviz) {
      const doviz = String(query.doviz).toUpperCase();
      if (!['USD', 'TL', 'EUR'].includes(doviz)) {
        throw new Error('doviz must be USD, TL, or EUR');
      }
      params.doviz = doviz as 'USD' | 'TL' | 'EUR';
    }

    // Additional parameters
    if (query.search) params.search = String(query.search).trim();
    if (query.sort) params.sort = String(query.sort).trim();
    if (query.order) {
      const order = String(query.order).toLowerCase();
      if (['asc', 'desc'].includes(order)) {
        params.order = order as 'asc' | 'desc';
      }
    }
    if (query.format) {
      const format = String(query.format).toLowerCase();
      if (['json', 'excel'].includes(format)) {
        params.format = format as 'json' | 'excel';
      }
    }

    // Handle filter parameters
    params.filter = {};
    Object.keys(query).forEach(key => {
      if (key.startsWith('filter[') && key.endsWith(']')) {
        const column = key.slice(7, -1);
        const value = query[key] as string;
        if (value && params.filter) {
          params.filter[column] = value;
        }
      }
    });

    // Flags
    params.sync = query.sync === 'true' || query.sync === '1';
    params.cache = query.cache !== 'false' && query.cache !== '0';

    return params;
  }

  /**
   * Check if we should fetch from ERP instead of database
   */
  private async shouldFetchFromERP(params: SalesQueryParams): Promise<boolean> {
    try {
      // Check if we have recent data in database
      const recentData = await this.dbService.query(`
        SELECT COUNT(*) as count 
        FROM raw_satislar 
        WHERE created_at > NOW() - INTERVAL '1 hour'
        LIMIT 1
      `);

      return parseInt(recentData.rows[0]?.count || '0') === 0;
    } catch (error) {
      logger.warn('Failed to check database for recent data, defaulting to ERP fetch', error);
      return true;
    }
  }

  /**
   * Save sales data to PostgreSQL database
   */
  private async saveSalesDataToDatabase(data: any[], requestId: string) {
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
            INSERT INTO raw_satislar (
              seri, fat_no, tarih, yil, ay, gun, vade,
              cari_kodu, cari_unvani, vkn,
              sevk_ilce, sevk_il, sevk_ulke, cari_ilce, cari_il, cari_ulke,
              satici, temsilci, stok_kodu, stok_adi, marka,
              temel_kat, kat1, kat2, kat3, kat4, kat5,
              miktar, doviz, alis, satis, usd_alis, usd_satis,
              satis_tutar, b_kar, toplam_kar, kaynak, depo_no, sth_adr_no, teslim_turu
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7,
              $8, $9, $10,
              $11, $12, $13, $14, $15, $16,
              $17, $18, $19, $20, $21,
              $22, $23, $24, $25, $26, $27,
              $28, $29, $30, $31, $32, $33,
              $34, $35, $36, $37, $38, $39, $40
            )
            ON CONFLICT (seri, fat_no, stok_kodu, tarih) 
            DO UPDATE SET
              cari_unvani = EXCLUDED.cari_unvani,
              stok_adi = EXCLUDED.stok_adi,
              miktar = EXCLUDED.miktar,
              satis_tutar = EXCLUDED.satis_tutar,
              updated_at = CURRENT_TIMESTAMP
          `;

          const values = [
            record.seri, record.fat_no, record.tarih, record.yil, record.ay, record.gun, record.vade,
            record.cari_kodu, record.cari_unvani, record.vkn,
            record.sevk_ilce, record.sevk_il, record.sevk_ulke, record.cari_ilce, record.cari_il, record.cari_ulke,
            record.satici, record.temsilci, record.stok_kodu, record.stok_adi, record.marka,
            record.temel_kat, record.kat1, record.kat2, record.kat3, record.kat4, record.kat5,
            record.miktar, record.doviz, record.alis, record.satis, record.usd_alis, record.usd_satis,
            record.satis_tutar, record.b_kar, record.toplam_kar, record.kaynak, record.depo_no, record.sth_adr_no, record.teslim_turu
          ];

          await this.dbService.query(query, values);
          result.inserted++;

        } catch (error) {
          const errorMsg = `Failed to save sales record ${record.seri}-${record.fat_no}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          result.errors.push(errorMsg);
          logger.warn(`[${requestId}] ${errorMsg}`);
        }
      }

      await this.dbService.commitTransaction();
      
      logger.info(`[${requestId}] Sales data saved successfully`, {
        inserted: result.inserted,
        errors: result.errors.length
      });

    } catch (error) {
      await this.dbService.rollbackTransaction();
      logger.error(`[${requestId}] Failed to save sales data to database`, error);
      throw error;
    }

    return result;
  }

  /**
   * Fetch sales data from PostgreSQL database
   */
  private async fetchSalesDataFromDatabase(params: SalesQueryParams, requestId: string) {
    try {
      let whereConditions: string[] = [];
      let queryParams: any[] = [];
      let paramIndex = 1;

      // Date filters
      if (params.beginDate) {
        whereConditions.push(`tarih >= $${paramIndex}`);
        queryParams.push(moment(params.beginDate, 'DD.MM.YYYY').toDate());
        paramIndex++;
      }

      if (params.endDate) {
        whereConditions.push(`tarih <= $${paramIndex}`);
        queryParams.push(moment(params.endDate, 'DD.MM.YYYY').toDate());
        paramIndex++;
      }

      // Additional filters
      if (params.cari_kodu) {
        whereConditions.push(`cari_kodu = $${paramIndex}`);
        queryParams.push(params.cari_kodu);
        paramIndex++;
      }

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

      if (params.doviz) {
        whereConditions.push(`doviz = $${paramIndex}`);
        queryParams.push(params.doviz);
        paramIndex++;
      }

      // Search functionality
      if (params.search) {
        whereConditions.push(`(cari_unvani ILIKE $${paramIndex} OR stok_adi ILIKE $${paramIndex} OR fat_no ILIKE $${paramIndex})`);
        queryParams.push(`%${params.search}%`);
        paramIndex++;
      }

      // Filter functionality
      if (params.filter) {
        Object.entries(params.filter).forEach(([column, value]) => {
          whereConditions.push(`${column} ILIKE $${paramIndex}`);
          queryParams.push(`%${value}%`);
          paramIndex++;
        });
      }

      // Build the main query
      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
      
      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM raw_satislar ${whereClause}`;
      const countResult = await this.dbService.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // Pagination
      const page = params.page || 1;
      const limit = params.limit || 100;
      const offset = (page - 1) * limit;

      // Build sort clause
      let sortClause = 'ORDER BY tarih DESC, fat_no DESC';
      if (params.sort) {
        const validSortColumns = ['tarih', 'fat_no', 'cari_unvani', 'stok_adi', 'satis_tutar', 'toplam_kar'];
        if (validSortColumns.includes(params.sort)) {
          const order = params.order === 'asc' ? 'ASC' : 'DESC';
          sortClause = `ORDER BY ${params.sort} ${order}`;
        }
      }

      // Get data with pagination
      const dataQuery = `
        SELECT 
          seri, 
          fat_no, 
          tarih, 
          yil, 
          ay, 
          gun, 
          vade,
          cari_kodu, 
          cari_unvani, 
          vkn,
          sevk_ilce, 
          sevk_il, 
          sevk_ulke, 
          cari_ilce, 
          cari_il, 
          cari_ulke,
          satici, 
          temsilci,
          stok_kodu, 
          stok_adi, 
          marka, 
          temel_kat, 
          kat1, 
          kat2, 
          kat3, 
          kat4, 
          kat5,
          miktar, 
          doviz,
          alis, 
          satis, 
          usd_alis, 
          usd_satis, 
          satis_tutar, 
          b_kar, 
          toplam_kar,
          kaynak, 
          depo_no, 
          sth_adr_no, 
          teslim_turu,
          created_at,
          updated_at
        FROM raw_satislar 
        ${whereClause}
        ${sortClause}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      
      queryParams.push(limit, offset);
      const dataResult = await this.dbService.query(dataQuery, queryParams);

      logger.info(`[${requestId}] Fetched ${dataResult.rows.length} sales records from database`);

      return {
        records: dataResult.rows,
        total
      };

    } catch (error) {
      logger.error(`[${requestId}] Failed to fetch sales data from database`, error);
      throw error;
    }
  }

  /**
   * Create pagination metadata
   */
  private createPagination(data: any[], params: SalesQueryParams, total?: number) {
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
   * Sync logging methods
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

  /**
   * Export sales data to Excel
   */
  private exportToExcel(data: any, tableName: string, res: Response) {
    try {
      const worksheet = XLSX.utils.json_to_sheet(data.data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Satislar');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      const fileName = `satislar_${new Date().toISOString().split('T')[0]}.xlsx`;
      
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.send(buffer);

      logger.info(`Excel export completed for ${tableName}`, {
        records: data.data.length,
        fileName
      });

    } catch (error) {
      logger.error('Excel export failed', error);
      res.status(500).json({
        success: false,
        error: 'Failed to export to Excel',
        timestamp: new Date().toISOString()
      });
    }
  }
}

export default SalesController;