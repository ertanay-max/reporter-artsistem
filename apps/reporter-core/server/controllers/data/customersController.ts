/**
 * Cari Data Controller
 * Turkish ERP Reporter Artsistem - Cari Management
 */

import { Request, Response, NextFunction } from 'express';
import { ERPDataService, ERPApiError } from '../../services/external/erpDataService';
import { databaseService } from '../../../lib/database-new';
import logger from '../../config/logger';
import moment from 'moment-timezone';

export interface CustomerQueryParams {
  page?: number;
  limit?: number;
  cari_kodu?: string;
  cari_adi?: string;
  sync?: boolean;
  cache?: boolean;
}

export class CustomersController {
  private erpService: ERPDataService;
  private dbService = databaseService;

  constructor() {
    this.erpService = new ERPDataService();
    // Ensure database service is initialized
    if (!this.dbService.isReady()) {
      this.dbService.initialize().catch(err => 
        logger.error('Failed to initialize database service in CustomersController', err)
      );
    }
  }

  /**
   * Get customer data with optional sync from ERP
   * GET /api/data/customers
   */
  async getCustomerData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `customers_${Date.now()}`;
    
    try {
      const params = this.validateQueryParams(req.query);
      
      logger.info(`[${requestId}] Customer data request`, {
        params,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      let result;
      let dataSource = 'database';

      // If sync is requested or no data in database, fetch from ERP
      if (params.sync || await this.shouldFetchFromERP()) {
        logger.info(`[${requestId}] Fetching customer data from ERP`);
        
        const erpResponse = await this.erpService.getCustomerData();
        
        if (erpResponse.success) {
          // Save to database
          const saveResult = await this.saveCustomerDataToDatabase(erpResponse.data, requestId);
          logger.info(`[${requestId}] Saved ${saveResult.inserted} customer records to database`);
          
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
        logger.info(`[${requestId}] Fetching customer data from database`);
        
        const dbData = await this.fetchCustomerDataFromDatabase(params, requestId);
        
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
      
      logger.info(`[${requestId}] Customer data request completed`, {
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
      
      logger.error(`[${requestId}] Customer data request failed`, {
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
   * Sync customer data from ERP to database
   * POST /api/data/customers/sync
   */
  async syncCustomerData(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `customers_sync_${Date.now()}`;
    
    try {
      const { force = false } = req.body;
      
      logger.info(`[${requestId}] Customer sync initiated`, {
        force,
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      // Check if recent sync exists (unless forced)
      if (!force) {
        const lastSync = await this.getLastSyncInfo('customers');
        if (lastSync && moment().diff(moment(lastSync.completed_at), 'hours') < 12) { // 12 hours for customers
          return res.status(200).json({
            success: true,
            message: 'Recent sync found, skipping. Use force=true to override.',
            lastSync,
            requestId
          });
        }
      }

      // Log sync start
      const syncLogId = await this.logSyncStart('customers', requestId);

      const erpResponse = await this.erpService.getCustomerData();
      
      if (!erpResponse.success) {
        await this.logSyncError(syncLogId, 'Failed to fetch from ERP');
        throw new Error('Failed to fetch customer data from ERP');
      }

      const saveResult = await this.saveCustomerDataToDatabase(erpResponse.data, requestId);
      
      // Log sync completion
      await this.logSyncComplete(syncLogId, saveResult);

      const duration = Date.now() - startTime;

      logger.info(`[${requestId}] Customer sync completed`, {
        duration,
        recordsProcessed: erpResponse.recordCount,
        recordsInserted: saveResult.inserted,
        recordsUpdated: saveResult.updated
      });

      res.status(200).json({
        success: true,
        message: 'Customer data synchronized successfully',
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
      
      logger.error(`[${requestId}] Customer sync failed`, {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration
      });

      next(error);
    }
  }

  /**
   * Get customer summary statistics
   * GET /api/data/customers/summary
   */
  async getCustomerSummary(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `customers_summary_${Date.now()}`;
    
    try {
      logger.info(`[${requestId}] Customer summary request`);

      const summaryQuery = `
        SELECT 
          COUNT(*) as total_customers
        FROM raw_cariler
      `;

      // Customer analytics with sales data
      const customerAnalyticsQuery = `
        SELECT 
          c.cari_kod,
          c.cari_unvan,
          c.adr_il,
          c.cari_doviz_cinsi,
          COUNT(*) as total_customers_in_city
        FROM raw_cariler c
        WHERE c.sync_status = 'synced'
        GROUP BY c.cari_kod, c.cari_unvan, c.adr_il, c.cari_doviz_cinsi
        ORDER BY c.cari_unvan ASC
        LIMIT 10
      `;

      const [summaryResult, analyticsResult] = await Promise.all([
        this.dbService.query(summaryQuery, [], 'readonly'),
        this.dbService.query(customerAnalyticsQuery, [], 'readonly')
      ]);

      const duration = Date.now() - startTime;

      res.status(200).json({
        success: true,
        data: {
          summary: summaryResult.rows[0],
          topCustomers: analyticsResult.rows
        },
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      logger.error(`[${requestId}] Customer summary request failed`, error);
      next(error);
    }
  }

  /**
   * Get specific customer details with transaction history
   * GET /api/data/customers/:cari_kodu
   */
  async getCustomerDetails(req: Request, res: Response, next: NextFunction) {
    const startTime = Date.now();
    const requestId = `customer_details_${Date.now()}`;
    
    try {
      const { cari_kodu } = req.params;
      
      if (!cari_kodu) {
        return res.status(400).json({
          success: false,
          error: 'cari_kodu parameter is required',
          requestId
        });
      }

      logger.info(`[${requestId}] Customer details request for ${cari_kodu}`);

      // Get customer basic info
      const customerQuery = `
        SELECT * FROM raw_cariler 
        WHERE cari_kod = $1
      `;

      // Get recent sales transactions
      const salesQuery = `
        SELECT 
          tarih, fat_no, stok_kodu, stok_adi, miktar, 
          satis_tutar, toplam_kar, doviz
        FROM sales_transactions 
        WHERE cari_kodu = $1 
        ORDER BY tarih DESC 
        LIMIT 20
      `;

      // Get sales summary for this customer
      const summaryQuery = `
        SELECT 
          COUNT(*) as total_transactions,
          SUM(satis_tutar) as total_sales_usd,
          SUM(toplam_kar) as total_profit_usd,
          AVG(satis_tutar) as avg_transaction_usd,
          MAX(tarih) as last_transaction_date,
          MIN(tarih) as first_transaction_date
        FROM sales_transactions 
        WHERE cari_kodu = $1
      `;

      const [customerResult, salesResult, summaryResult] = await Promise.all([
        this.dbService.query(customerQuery, [cari_kodu], 'readonly'),
        this.dbService.query(salesQuery, [cari_kodu], 'readonly'),
        this.dbService.query(summaryQuery, [cari_kodu], 'readonly')
      ]);

      if (customerResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'Customer not found',
          requestId
        });
      }

      const duration = Date.now() - startTime;

      res.status(200).json({
        success: true,
        data: {
          customer: customerResult.rows[0],
          recentTransactions: salesResult.rows,
          summary: summaryResult.rows[0]
        },
        requestId,
        timing: {
          duration,
          timestamp: moment().tz('Europe/Istanbul').toISOString()
        }
      });

    } catch (error) {
      logger.error(`[${requestId}] Customer details request failed`, error);
      next(error);
    }
  }

  /**
   * Clear customer data cache
   * DELETE /api/data/customers/cache
   */
  async clearCustomerCache(req: Request, res: Response) {
    try {
      this.erpService.clearCache('customers');
      
      logger.info('Customer cache cleared', {
        userAgent: req.get('User-Agent'),
        ip: req.ip
      });

      res.status(200).json({
        success: true,
        message: 'Customer cache cleared successfully',
        timestamp: moment().tz('Europe/Istanbul').toISOString()
      });

    } catch (error) {
      logger.error('Failed to clear customer cache', error);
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
  private validateQueryParams(query: any): CustomerQueryParams {
    const params: CustomerQueryParams = {};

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
    if (query.cari_adi) params.cari_adi = String(query.cari_adi).trim();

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
      // Check if we have recent customer data (within last 12 hours)
      const recentData = await this.dbService.query(`
        SELECT COUNT(*) as count 
        FROM raw_cariler 
        WHERE updated_at > NOW() - INTERVAL '12 hours'
        LIMIT 1
      `, [], 'readonly');

      return parseInt(recentData.rows[0]?.count || '0') === 0;
    } catch (error) {
      logger.warn('Failed to check database for recent customer data, defaulting to ERP fetch', error);
      return true;
    }
  }

  /**
   * Save customer data to PostgreSQL database
   */
  private async saveCustomerDataToDatabase(data: any[], requestId: string) {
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
              INSERT INTO raw_cariler (
                cari_kod, cari_unvan, cari_vdaire_no, cari_temsilci_kodu, adr_il, cari_doviz_cinsi, sync_status
              ) VALUES (
                $1, $2, $3, $4, $5, $6, 'synced'
              )
              ON CONFLICT (cari_kod) 
              DO UPDATE SET
                cari_unvan = EXCLUDED.cari_unvan,
                cari_vdaire_no = EXCLUDED.cari_vdaire_no,
                cari_temsilci_kodu = EXCLUDED.cari_temsilci_kodu,
                adr_il = EXCLUDED.adr_il,
                cari_doviz_cinsi = EXCLUDED.cari_doviz_cinsi,
                sync_status = 'synced',
                updated_at = CURRENT_TIMESTAMP
            `;

            const values = [
              record.cari_kod, 
              record.cari_unvan,
              record.cari_vdaire_no || null,
              record.cari_temsilci_kodu || null,
              record.adr_il || null,
              record.cari_doviz_cinsi || 'USD'
            ];

            const insertResult = await client.query(query, values);
            
            // Check if this was an insert or update based on affected rows
            if (insertResult.rowCount && insertResult.rowCount > 0) {
              result.inserted++;
            }

          } catch (error) {
            const errorMsg = `Failed to save customer record ${record.cari_kod}: ${error instanceof Error ? error.message : 'Unknown error'}`;
            result.errors.push(errorMsg);
            logger.warn(`[${requestId}] ${errorMsg}`);
          }
        }
      }, 'app');
      
      logger.info(`[${requestId}] Customer data saved successfully`, {
        inserted: result.inserted,
        errors: result.errors.length
      });

    } catch (error) {
      logger.error(`[${requestId}] Failed to save customer data to database`, error);
      throw error;
    }

    return result;
  }

  /**
   * Fetch customer data from PostgreSQL database
   */
  private async fetchCustomerDataFromDatabase(params: CustomerQueryParams, requestId: string) {
    try {
      let whereConditions: string[] = [];
      let queryParams: any[] = [];
      let paramIndex = 1;

      // Filters
      if (params.cari_kodu) {
        whereConditions.push(`cari_kod = $${paramIndex}`);
        queryParams.push(params.cari_kodu);
        paramIndex++;
      }

      if (params.cari_adi) {
        whereConditions.push(`cari_unvan ILIKE $${paramIndex}`);
        queryParams.push(`%${params.cari_adi}%`);
        paramIndex++;
      }

      // Build the main query
      const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';
      
      // Get total count
      const countQuery = `SELECT COUNT(*) as total FROM raw_cariler ${whereClause}`;
      const countResult = await this.dbService.query(countQuery, queryParams, 'readonly');
      const total = parseInt(countResult.rows[0].total);

      // Pagination
      const page = params.page || 1;
      const limit = params.limit || 100;
      const offset = (page - 1) * limit;

      // Get data with pagination
      const dataQuery = `
        SELECT 
          cari_kod, 
          cari_unvan, 
          cari_vdaire_no, 
          cari_temsilci_kodu, 
          adr_il, 
          cari_doviz_cinsi,
          created_at,
          updated_at
        FROM raw_cariler 
        ${whereClause}
        ORDER BY cari_unvan ASC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      
      queryParams.push(limit, offset);
      const dataResult = await this.dbService.query(dataQuery, queryParams, 'readonly');

      logger.info(`[${requestId}] Fetched ${dataResult.rows.length} customer records from database`);

      return {
        records: dataResult.rows,
        total
      };

    } catch (error) {
      logger.error(`[${requestId}] Failed to fetch customer data from database`, error);
      throw error;
    }
  }

  /**
   * Create pagination metadata
   */
  private createPagination(data: any[], params: CustomerQueryParams, total?: number) {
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

export default CustomersController;