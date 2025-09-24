/**
 * Alış Data Controller
 * Turkish ERP Reporter Artsistem - Alış Transactions Management
 */

import { Request, Response, NextFunction } from 'express';
import { ERPDataService, ERPApiError } from '../../services/external/erpDataService';
import { databaseService } from '../../../lib/database-new';
import logger from '../../config/logger';
import moment from 'moment-timezone';
import { CurrencyFormatter } from '../../utils/currencyFormatter';
import * as XLSX from 'xlsx';

export interface PurchaseQueryParams {
  beginDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  cari_kod?: string;
  stok_kod?: string;
  marka?: string;
  al_doviz?: 'USD' | 'TL' | 'EUR';
  sync?: boolean;
  cache?: boolean;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  format?: 'json' | 'excel';
  filter?: { [key: string]: string };
}

export class PurchasesController {
  private erpService: ERPDataService;
  private dbService = databaseService;

  constructor() {
    this.erpService = new ERPDataService();
    // Ensure database service is initialized
    if (!this.dbService.isReady()) {
      this.dbService.initialize().catch(err => 
        logger.error('Failed to initialize database service in PurchasesController', err)
      );
    }
  }

  /**
   * Get purchase data with optional sync from ERP
   * GET /api/data/purchases
   */
  async getPurchaseData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `purchases_${Date.now()}`;
    
    try {
      const params = this.validateQueryParams(req.query);
      
      logger.info(`[${requestId}] Purchase data request`, {
        params,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      let result;
      let dataSource = 'database';

      // If sync is requested or no data in database, fetch from ERP
      if (params.sync || await this.shouldFetchFromERP(params)) {
        logger.info(`[${requestId}] Fetching purchase data from ERP`);
        
        const erpResponse = await this.erpService.getPurchaseData(params.beginDate);
        
        if (erpResponse.success) {
          // Save to database
          const saveResult = await this.savePurchaseDataToDatabase(erpResponse.data, requestId);
          logger.info(`[${requestId}] Saved ${saveResult.inserted} purchase records to database`);
          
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
        logger.info(`[${requestId}] Fetching purchase data from database`);
        
        const dbData = await this.fetchPurchaseDataFromDatabase(params, requestId);
        
        // Apply currency formatting
        const currencyFields = CurrencyFormatter.getCurrencyFieldsConfig('raw_alislar');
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
      
      logger.info(`[${requestId}] Purchase data request completed`, {
        duration,
        recordCount: result.data.length,
        source: dataSource
      });

      // Handle Excel export
      if (params.format === 'excel') {
        return this.exportToExcel(result, 'purchases', res);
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
      
      logger.error(`[${requestId}] Purchase data request failed`, {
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
   * Sync purchase data from ERP to database
   * POST /api/data/purchases/sync
   */
  async syncPurchaseData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `purchases_sync_${Date.now()}`;
    
    try {
      const { beginDate, force = false } = req.body;
      
      logger.info(`[${requestId}] Purchase sync initiated`, {
        beginDate,
        force,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      // Check if recent sync exists (unless forced)
      if (!force) {
        const lastSync = await this.getLastSyncInfo('purchases');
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
      const syncLogId = await this.logSyncStart('purchases', requestId);

      const erpResponse = await this.erpService.getPurchaseData(beginDate);
      
      if (!erpResponse.success) {
        await this.logSyncError(syncLogId, 'Failed to fetch from ERP');
        throw new Error('Failed to fetch purchase data from ERP');
      }

      const saveResult = await this.savePurchaseDataToDatabase(erpResponse.data, requestId);
      
      // Log sync completion
      await this.logSyncComplete(syncLogId, saveResult);

      const duration = Date.now() - startTime;

      logger.info(`[${requestId}] Purchase sync completed`, {
        duration,
        recordsProcessed: erpResponse.recordCount,
        recordsInserted: saveResult.inserted,
        recordsUpdated: saveResult.updated
      });

      res.status(200).json({
        success: true,
        message: 'Purchase data synchronized successfully',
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
      
      logger.error(`[${requestId}] Purchase sync failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Clear purchase data cache
   * DELETE /api/data/purchases/cache
   */
  async clearPurchaseCache(req: Request, res: Response) {
    try {
      this.erpService.clearCache('purchases');
      
      logger.info('Purchase cache cleared', {
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      res.status(200).json({
        success: true,
        message: 'Purchase cache cleared successfully',
        timestamp: moment().tz('Europe/Istanbul').toISOString()
      });

    } catch (error) {
      logger.error('Failed to clear purchase cache', error);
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
  private validateQueryParams(query: any): PurchaseQueryParams {
    const params: PurchaseQueryParams = {};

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
    if (query.cari_kod) params.cari_kod = String(query.cari_kod).trim();
    if (query.stok_kod) params.stok_kod = String(query.stok_kod).trim();
    if (query.marka) params.marka = String(query.marka).trim();
    
    if (query.al_doviz) {
      const al_doviz = String(query.al_doviz).toUpperCase();
      if (!['USD', 'TL', 'EUR'].includes(al_doviz)) {
        throw new Error('al_doviz must be USD, TL, or EUR');
      }
      params.al_doviz = al_doviz as 'USD' | 'TL' | 'EUR';
    }

    // Flags
    params.sync = query.sync === 'true' || query.sync === '1';
    params.cache = query.cache !== 'false' && query.cache !== '0';

    return params;
  }

  /**
   * Check if we should fetch from ERP instead of database
   */
  private async shouldFetchFromERP(params: PurchaseQueryParams): Promise<boolean> {
    try {
      // Check if we have recent data in database
      const recentData = await this.dbService.query(`
        SELECT COUNT(*) as count 
        FROM raw_alislar 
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
   * Save purchase data to PostgreSQL database
   */
  private async savePurchaseDataToDatabase(data: any[], requestId: string) {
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
            INSERT INTO raw_alislar (
              db, donem, yil, ay, tarih, seri, sira, ft_seri, ft_sira, ef_no,
              cari_kod, cari_adi, stok_kod, stok_adi, temel_kategori,
              kat1, kat2, kat3, kat4, kat5, marka,
              miktar, alis, al_tutar, al_doviz, orj, stok_doviz, orjinal_toplam,
              usd_toplam, vade
            ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
              $11, $12, $13, $14, $15,
              $16, $17, $18, $19, $20, $21,
              $22, $23, $24, $25, $26, $27, $28,
              $29, $30
            )
            ON CONFLICT (seri, sira, stok_kod, tarih) 
            DO UPDATE SET
              cari_adi = EXCLUDED.cari_adi,
              stok_adi = EXCLUDED.stok_adi,
              miktar = EXCLUDED.miktar,
              usd_toplam = EXCLUDED.usd_toplam,
              updated_at = CURRENT_TIMESTAMP
          `;

          const values = [
            record.db, record.donem, record.yil, record.ay, record.tarih, record.seri, record.sira, 
            record.ft_seri, record.ft_sira, record.ef_no,
            record.cari_kod, record.cari_adi, record.stok_kod, record.stok_adi, record.temel_kategori,
            record.kat1, record.kat2, record.kat3, record.kat4, record.kat5, record.marka,
            record.miktar, record.alis, record.al_tutar, record.al_doviz, record.orj, record.stok_doviz, record.orjinal_toplam,
            record.usd_toplam, record.vade
          ];

          await this.dbService.query(query, values);
          result.inserted++;

        } catch (error) {
          const errorMsg = `Failed to save purchase record ${record.seri}-${record.sira}: ${error instanceof Error ? error.message : 'Unknown error'}`;
          result.errors.push(errorMsg);
          logger.warn(`[${requestId}] ${errorMsg}`);
        }
      }

      await this.dbService.commitTransaction();
      
      logger.info(`[${requestId}] Purchase data saved successfully`, {
        inserted: result.inserted,
        errors: result.errors.length
      });

    } catch (error) {
      await this.dbService.rollbackTransaction();
      logger.error(`[${requestId}] Failed to save purchase data to database`, error);
      throw error;
    }

    return result;
  }

  /**
   * Fetch purchase data from PostgreSQL database
   */
  private async fetchPurchaseDataFromDatabase(params: PurchaseQueryParams, requestId: string) {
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
      if (params.cari_kod) {
        whereConditions.push(`cari_kod = $${paramIndex}`);
        queryParams.push(params.cari_kod);
        paramIndex++;
      }

      if (params.stok_kod) {
        whereConditions.push(`stok_kod = $${paramIndex}`);
        queryParams.push(params.stok_kod);
        paramIndex++;
      }

      if (params.marka) {
        whereConditions.push(`marka ILIKE $${paramIndex}`);
        queryParams.push(`%${params.marka}%`);
        paramIndex++;
      }

      if (params.al_doviz) {
        whereConditions.push(`al_doviz = $${paramIndex}`);
        queryParams.push(params.al_doviz);
        paramIndex++;
      }

      // Build the main query
      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
      
      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM raw_alislar ${whereClause}`;
      const countResult = await this.dbService.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // Pagination
      const page = params.page || 1;
      const limit = params.limit || 100;
      const offset = (page - 1) * limit;

      // Get data with pagination
      const dataQuery = `
        SELECT 
          db, 
          donem, 
          yil, 
          ay, 
          tarih, 
          seri, 
          sira, 
          ft_seri, 
          ft_sira, 
          ef_no,
          cari_kod, 
          cari_adi,
          stok_kod, 
          stok_adi, 
          temel_kategori, 
          kat1, 
          kat2, 
          kat3, 
          kat4, 
          kat5, 
          marka,
          miktar,
          alis, 
          al_tutar, 
          al_doviz, 
          orj, 
          stok_doviz, 
          orjinal_toplam, 
          usd_toplam,
          vade,
          created_at,
          updated_at
        FROM raw_alislar 
        ${whereClause}
        ORDER BY tarih DESC, sira DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      
      queryParams.push(limit, offset);
      const dataResult = await this.dbService.query(dataQuery, queryParams);

      logger.info(`[${requestId}] Fetched ${dataResult.rows.length} purchase records from database`);

      return {
        records: dataResult.rows,
        total
      };

    } catch (error) {
      logger.error(`[${requestId}] Failed to fetch purchase data from database`, error);
      throw error;
    }
  }

  /**
   * Create pagination metadata
   */
  private createPagination(data: any[], params: PurchaseQueryParams, total?: number) {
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
   * Export purchase data to Excel
   */
  private exportToExcel(data: any, tableName: string, res: Response) {
    try {
      const worksheet = XLSX.utils.json_to_sheet(data.data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Alislar');

      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      
      const fileName = `alislar_${new Date().toISOString().split('T')[0]}.xlsx`;
      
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

export default PurchasesController;