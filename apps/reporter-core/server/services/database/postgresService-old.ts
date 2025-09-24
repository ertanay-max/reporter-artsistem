/**
 * PostgreSQL Service Layer
 * Turkish ERP Reporter Artsistem
 */

import { Pool, PoolClient, QueryResult } from 'pg';
import { config } from '../../config';
import { createDatabaseError } from '../../middleware/errorHandler';
import logger, { logDatabaseOperation } from '../../config/logger';
import database from '../../../lib/database';
// Monitoring imports removed per user request - no analytics/monitoring features
import { 
  SalesTransaction, 
  PurchaseTransaction, 
  InventoryMovement, 
  StockItem,
  TurkishCompany,
  QueryOptions,
  PaginatedResponse,
  SearchFilter,
  SortOption
} from '../../types/turkishERP';

// Use enhanced database service
let isInitialized = false;

// Query builder utility
class QueryBuilder {
  private query: string = '';
  private params: any[] = [];
  private paramIndex: number = 1;

  select(fields: string[]): this {
    this.query = `SELECT ${fields.join(', ')}`;
    return this;
  }

  from(table: string, alias?: string): this {
    this.query += ` FROM ${table}${alias ? ` AS ${alias}` : ''}`;
    return this;
  }

  join(table: string, condition: string, type: 'INNER' | 'LEFT' | 'RIGHT' = 'INNER'): this {
    this.query += ` ${type} JOIN ${table} ON ${condition}`;
    return this;
  }

  where(condition: string, value?: any): this {
    const hasWhere = this.query.includes('WHERE');
    this.query += hasWhere ? ` AND ${condition}` : ` WHERE ${condition}`;
    
    if (value !== undefined) {
      this.params.push(value);
      this.query = this.query.replace('?', `$${this.paramIndex++}`);
    }
    
    return this;
  }

  orderBy(field: string, direction: 'ASC' | 'DESC' = 'ASC'): this {
    const hasOrderBy = this.query.includes('ORDER BY');
    this.query += hasOrderBy ? `, ${field} ${direction}` : ` ORDER BY ${field} ${direction}`;
    return this;
  }

  limit(count: number): this {
    this.query += ` LIMIT $${this.paramIndex++}`;
    this.params.push(count);
    return this;
  }

  offset(count: number): this {
    this.query += ` OFFSET $${this.paramIndex++}`;
    this.params.push(count);
    return this;
  }

  build(): { query: string; params: any[] } {
    return { query: this.query, params: this.params };
  }
}

class PostgresService {
  /**
   * Initialize database connection pool with enhanced features
   */
  async initialize(): Promise<void> {
    try {
      if (!isInitialized) {
        // Use the enhanced database service
        const healthCheck = await database.healthCheck();
        
        if (healthCheck.status === 'unhealthy') {
          throw new Error(`Database health check failed: ${JSON.stringify(healthCheck.checks)}`);
        }
        
        // Set up database event monitoring
        database.onDatabaseEvent('error', (event: any) => {
          logger.error('Database error event', event);
        });
        
        database.onDatabaseEvent('query', (event: any) => {
          if (event.duration > 5000) {
            logger.warn('Slow query detected', {
              query: event.query.substring(0, 100),
              duration: event.duration,
              rowCount: event.rowCount
            });
          }
        });
        
        isInitialized = true;
        logger.info('Enhanced PostgreSQL service initialized successfully', {
          status: healthCheck.status,
          checks: Object.keys(healthCheck.checks).length
        });
      }
    } catch (error) {
      logger.error('Failed to initialize enhanced PostgreSQL service', { error });
      throw createDatabaseError('Enhanced connection service initialization failed');
    }
  }

  /**
   * Get connection pool (with fallback to enhanced service)
   */
  getPool(): Pool {
    if (!isInitialized) {
      throw createDatabaseError('Enhanced database service not initialized');
    }
    return database.getPrimaryPool();
  }

  /**
   * Get read-only connection pool for reporting
   */
  getReadOnlyPool(): Pool {
    if (!isInitialized) {
      throw createDatabaseError('Enhanced database service not initialized');
    }
    return database.getReadOnlyPool();
  }

  /**
   * Execute query with enhanced connection pool and monitoring
   */
  async executeQuery<T = any>(query: string, params: any[] = [], userId?: string, options: { readOnly?: boolean } = {}): Promise<T[]> {
    const operation = this.getQueryOperation(query);
    const table = this.extractTableName(query);
    const startTime = Date.now();
    
    try {
      // Use enhanced database service with automatic retry
      const result = await database.executeQuery<T>(query, params, {
        readOnly: options.readOnly || false,
        timeout: 30000,
        retries: 2
      });
      
      const duration = Date.now() - startTime;
      
      logDatabaseOperation(operation, table, result.length, userId);
      
      if (config.dev?.debugSql) {
        logger.debug('SQL Query executed', { 
          query: query.substring(0, 200), 
          params: params.slice(0, 5), 
          duration, 
          rowCount: result.length,
          readOnly: options.readOnly
        });
      }
      
      return result;
    } catch (error: any) {
      logger.error('Database query failed', { 
        error: error.message, 
        query: query.substring(0, 200), 
        params: params.slice(0, 5),
        userId
      });
      throw createDatabaseError(`Query execution failed: ${error.message}`);
    }
  }

  /**
   * Execute query and return single result
   */
  async executeQuerySingle<T = any>(query: string, params: any[] = [], userId?: string, options: { readOnly?: boolean } = {}): Promise<T | null> {
    const results = await this.executeQuery<T>(query, params, userId, options);
    return results.length > 0 ? results[0] : null;
  }

  /**
   * Execute transaction with enhanced error handling
   */
  async executeTransaction<T>(callback: (client: PoolClient) => Promise<T>, userId?: string): Promise<T> {
    const client = await database.getConnection(false);
    
    try {
      await client.query('BEGIN');
      
      // Set user context for auditing
      if (userId) {
        await client.query("SET LOCAL app.user_id = $1", [userId]);
        await client.query("SET LOCAL app.session_id = $1", [userId + '_' + Date.now()]);
      }
      
      const result = await callback(client);
      await client.query('COMMIT');
      
      logDatabaseOperation('TRANSACTION', 'multiple_tables', 1, userId);
      return result;
    } catch (error: any) {
      await client.query('ROLLBACK');
      logger.error('Enhanced transaction failed', { error: error.message, userId });
      throw createDatabaseError(`Enhanced transaction failed: ${error.message}`);
    } finally {
      client.release();
    }
  }

  /**
   * Build paginated query
   */
  buildPaginatedQuery(
    baseQuery: string,
    options: QueryOptions,
    baseParams: any[] = []
  ): { query: string; params: any[]; countQuery: string } {
    const builder = new QueryBuilder();
    let paramIndex = baseParams.length + 1;
    const params = [...baseParams];

    // Apply filters
    let query = baseQuery;
    if (options.filters && options.filters.length > 0) {
      const filterConditions = options.filters.map(filter => {
        const paramPlaceholder = `$${paramIndex++}`;
        params.push(this.formatFilterValue(filter));
        
        switch (filter.operator) {
          case 'eq': return `${filter.field} = ${paramPlaceholder}`;
          case 'ne': return `${filter.field} != ${paramPlaceholder}`;
          case 'gt': return `${filter.field} > ${paramPlaceholder}`;
          case 'gte': return `${filter.field} >= ${paramPlaceholder}`;
          case 'lt': return `${filter.field} < ${paramPlaceholder}`;
          case 'lte': return `${filter.field} <= ${paramPlaceholder}`;
          case 'like': return `${filter.field} ILIKE ${paramPlaceholder}`;
          case 'in': return `${filter.field} = ANY(${paramPlaceholder})`;
          default: return `${filter.field} = ${paramPlaceholder}`;
        }
      });
      
      const whereClause = query.includes('WHERE') ? ' AND ' : ' WHERE ';
      query += whereClause + filterConditions.join(' AND ');
    }

    // Apply search
    if (options.search) {
      const searchCondition = `(
        sto_isim ILIKE $${paramIndex} OR 
        sto_kod ILIKE $${paramIndex} OR 
        description ILIKE $${paramIndex}
      )`;
      params.push(`%${options.search}%`);
      paramIndex++;
      
      const whereClause = query.includes('WHERE') ? ' AND ' : ' WHERE ';
      query += whereClause + searchCondition;
    }

    // Count query for pagination
    const countQuery = `SELECT COUNT(*) as total FROM (${query}) as count_query`;

    // Apply sorting
    if (options.sort && options.sort.length > 0) {
      const sortClauses = options.sort.map(sort => `${sort.field} ${sort.direction.toUpperCase()}`);
      query += ` ORDER BY ${sortClauses.join(', ')}`;
    }

    // Apply pagination
    const page = options.page || 1;
    const limit = Math.min(options.limit || 50, 100); // Max 100 records per page
    const offset = (page - 1) * limit;

    query += ` LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
    params.push(limit, offset);

    return { query, params, countQuery };
  }

  /**
   * Format filter value based on operator
   */
  private formatFilterValue(filter: SearchFilter): any {
    switch (filter.operator) {
      case 'like':
        return `%${filter.value}%`;
      case 'in':
        return Array.isArray(filter.value) ? filter.value : [filter.value];
      default:
        return filter.value;
    }
  }

  /**
   * Execute paginated query
   */
  async executePaginatedQuery<T>(
    baseQuery: string,
    options: QueryOptions,
    baseParams: any[] = [],
    userId?: string
  ): Promise<PaginatedResponse<T>> {
    const { query, params, countQuery } = this.buildPaginatedQuery(baseQuery, options, baseParams);

    // Execute count query
    const countResult = await this.executeQuerySingle<{ total: number }>(countQuery, params.slice(0, -2), userId);
    const total = countResult?.total || 0;

    // Execute data query
    const data = await this.executeQuery<T>(query, params, userId);

    // Calculate pagination info
    const page = options.page || 1;
    const limit = Math.min(options.limit || 50, 100);
    const totalPages = Math.ceil(total / limit);

    return {
      success: true,
      data,
      message: `Retrieved ${data.length} records`,
      timestamp: new Date().toISOString(),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    };
  }

  // Turkish-specific business queries

  /**
   * Get sales transactions with Turkish business logic (updated for new schema)
   */
  async getSalesTransactions(options: QueryOptions, userId?: string): Promise<PaginatedResponse<SalesTransaction>> {
    const baseQuery = `
      SELECT 
        rs.id, 
        rs.seri as "invoiceNumber", 
        rs.tarih as "invoiceDate",
        rs."carI_UNVANI" as "customerName", 
        rs.vkn as "customerTaxNumber",
        rs."stoK_ADI" as "productName", 
        CAST(rs.miktar AS DECIMAL) as "quantity",
        rs.satis as "unitPrice", 
        rs."satiS_TUTAR" as "lineTotal",
        rs."toplaM_KAR" as "profit", 
        rs.doviz as "currency",
        rs."carI_IL" as "customerCity",
        rs.marka as "brand",
        rs.created_at as "createdAt", 
        rs.updated_at as "updatedAt"
      FROM raw_satislar rs
      WHERE rs.sync_status = 'synced'
    `;

    return this.executePaginatedQuery<SalesTransaction>(baseQuery, options, [], userId);
  }

  /**
   * Get purchase transactions (updated for new schema)
   */
  async getPurchaseTransactions(options: QueryOptions, userId?: string): Promise<PaginatedResponse<PurchaseTransaction>> {
    const baseQuery = `
      SELECT 
        ra.id, 
        ra.seri as "invoiceNumber", 
        ra.tarih as "invoiceDate",
        ra."carI_ADI" as "supplierName", 
        ra."carI_KOD" as "supplierCode",
        ra."stoK_ADI" as "productName", 
        ra.miktar as "quantity",
        ra."aliş" as "unitPrice", 
        ra."aL_TUTAR" as "lineTotal",
        ra."aL_DOVIZ" as "currency",
        ra."usD_TOPLAM" as "totalUSD",
        ra.marka as "brand",
        ra.created_at as "createdAt", 
        ra.updated_at as "updatedAt"
      FROM raw_alislar ra
      WHERE ra.sync_status = 'synced'
    `;

    return this.executePaginatedQuery<PurchaseTransaction>(baseQuery, options, [], userId);
  }

  /**
   * Get inventory data with Turkish stock calculations (updated for new schema)
   */
  async getInventoryData(options: QueryOptions, userId?: string): Promise<PaginatedResponse<StockItem>> {
    const baseQuery = `
      SELECT 
        re.id, 
        re.stok_kodu as "stockCode", 
        re.stok_adi as "stockName",
        re.eldeki_miktar as "currentStock", 
        re.maliyet as "unitCost",
        re.envanter_degeri as "inventoryValue",
        re.son_hareket_tarihi as "lastMovementDate",
        re.depo_no as "warehouseNumber",
        re.created_at as "createdAt", 
        re.updated_at as "updatedAt"
      FROM raw_envanter re
      WHERE re.sync_status = 'synced'
    `;

    return this.executePaginatedQuery<StockItem>(baseQuery, options, [], userId);
  }

  /**
   * Get stock master data
   */
  async getStockMaster(options: QueryOptions, userId?: string): Promise<PaginatedResponse<any>> {
    const baseQuery = `
      SELECT 
        rs.id,
        rs.sto_kod as "stockCode",
        rs.sto_isim as "stockName",
        rs.sto_marka as "brand",
        rs.sto_doviz_cinsi as "currency",
        rs.sto_kat1_adi as "category1",
        rs.sto_kat2_adi as "category2",
        rs.sto_kat3_adi as "category3",
        rs.bar_kodu as "barcode",
        rs.sto_uretici_kodu as "manufacturerCode",
        rs.created_at as "createdAt",
        rs.updated_at as "updatedAt"
      FROM raw_stoklar rs
      WHERE rs.sync_status = 'synced'
    `;

    return this.executePaginatedQuery<any>(baseQuery, options, [], userId);
  }

  /**
   * Get customer master data
   */
  async getCustomers(options: QueryOptions, userId?: string): Promise<PaginatedResponse<any>> {
    const baseQuery = `
      SELECT 
        rc.id,
        rc.cari_kod as "customerCode",
        rc.cari_unvan as "customerName",
        rc.cari_vdaire_no as "taxOffice",
        rc.adr_il as "city",
        rc.cari_doviz_cinsi as "currency",
        rc.cari_temsilci_kodu as "representativeCode",
        rc.created_at as "createdAt",
        rc.updated_at as "updatedAt"
      FROM raw_cariler rc
      WHERE rc.sync_status = 'synced'
    `;

    return this.executePaginatedQuery<any>(baseQuery, options, [], userId);
  }

  /**
   * Get Turkish KDV summary by period
   */
  async getKDVSummary(startDate: string, endDate: string, userId?: string): Promise<any> {
    const query = `
      SELECT 
        DATE_TRUNC('month', st.tarih) as "period",
        SUM(CASE WHEN st.kdv_rate = 1 THEN st.kdv_amount ELSE 0 END) as "kdv1",
        SUM(CASE WHEN st.kdv_rate = 8 THEN st.kdv_amount ELSE 0 END) as "kdv8",
        SUM(CASE WHEN st.kdv_rate = 18 THEN st.kdv_amount ELSE 0 END) as "kdv18",
        SUM(CASE WHEN st.kdv_rate = 20 THEN st.kdv_amount ELSE 0 END) as "kdv20",
        SUM(st.kdv_amount) as "totalKDV",
        SUM(st.satis_tutar) as "totalAmount"
      FROM sales_transactions st
      WHERE st.tarih BETWEEN $1 AND $2
        AND st.is_active = true
      GROUP BY DATE_TRUNC('month', st.tarih)
      ORDER BY period DESC
    `;

    return this.executeQuery(query, [startDate, endDate], userId);
  }

  /**
   * Get top customers by sales volume
   */
  async getTopCustomers(limit: number = 10, userId?: string): Promise<any[]> {
    const query = `
      SELECT 
        st.cari_unvani as "customerName",
        st.vkn as "taxNumber",
        COUNT(*) as "transactionCount",
        SUM(st.satis_tutar) as "totalSales",
        AVG(st.satis_tutar) as "averageOrderValue",
        MAX(st.tarih) as "lastOrderDate"
      FROM sales_transactions st
      WHERE st.is_active = true
        AND st.tarih >= CURRENT_DATE - INTERVAL '12 months'
      GROUP BY st.cari_unvani, st.vkn
      ORDER BY totalSales DESC
      LIMIT $1
    `;

    return this.executeQuery(query, [limit], userId);
  }

  /**
   * Get stock movement analysis
   */
  async getStockMovementAnalysis(stockCode?: string, userId?: string): Promise<any[]> {
    let query = `
      SELECT 
        inv.stok_kodu as "stockCode",
        inv.stok_adi as "stockName",
        inv.eldeki_miktar as "currentStock",
        inv.sat_adet_mevcut_ay as "monthlySold",
        inv.ciro_mevcut_ay as "monthlyRevenue",
        CASE 
          WHEN inv.sat_adet_mevcut_ay > 0 THEN inv.eldeki_miktar / inv.sat_adet_mevcut_ay
          ELSE 999
        END as "stockTurnoverDays",
        CASE 
          WHEN inv.eldeki_miktar <= inv.critical_stock_level THEN 'CRITICAL'
          WHEN inv.eldeki_miktar <= inv.min_stock_level THEN 'LOW'
          WHEN inv.eldeki_miktar >= inv.max_stock_level THEN 'HIGH'
          ELSE 'NORMAL'
        END as "stockStatus"
      FROM inventory_data inv
      WHERE inv.is_active = true
    `;

    const params: any[] = [];
    if (stockCode) {
      query += ` AND inv.stok_kodu = $1`;
      params.push(stockCode);
    }

    query += ` ORDER BY inv.stok_kodu`;

    return this.executeQuery(query, params, userId);
  }

  /**
   * Get financial summary for Turkish business reporting
   */
  async getFinancialSummary(year: number, month?: number, userId?: string): Promise<any> {
    let dateFilter = `EXTRACT(YEAR FROM st.tarih) = $1`;
    const params: any[] = [year];

    if (month) {
      dateFilter += ` AND EXTRACT(MONTH FROM st.tarih) = $2`;
      params.push(month);
    }

    const query = `
      WITH sales_summary AS (
        SELECT 
          COUNT(*) as sales_count,
          SUM(st.satis_tutar) as total_sales,
          SUM(st.toplam_kar) as total_profit
        FROM sales_transactions st
        WHERE ${dateFilter} AND st.is_active = true
      ),
      purchase_summary AS (
        SELECT 
          COUNT(*) as purchase_count,
          SUM(pt.al_tutar) as total_purchases
        FROM purchase_transactions pt
        WHERE ${dateFilter} AND pt.is_active = true
      ),
      kdv_summary AS (
        SELECT 
          SUM(CASE WHEN st.kdv_rate = 1 THEN st.kdv_amount ELSE 0 END) as kdv1_total,
          SUM(CASE WHEN st.kdv_rate = 8 THEN st.kdv_amount ELSE 0 END) as kdv8_total,
          SUM(CASE WHEN st.kdv_rate = 18 THEN st.kdv_amount ELSE 0 END) as kdv18_total,
          SUM(CASE WHEN st.kdv_rate = 20 THEN st.kdv_amount ELSE 0 END) as kdv20_total
        FROM sales_transactions st
        WHERE ${dateFilter} AND st.is_active = true
      )
      SELECT 
        ss.sales_count,
        ss.total_sales,
        ss.total_profit,
        ps.purchase_count,
        ps.total_purchases,
        ks.kdv1_total,
        ks.kdv8_total,
        ks.kdv18_total,
        ks.kdv20_total,
        (ks.kdv1_total + ks.kdv8_total + ks.kdv18_total + ks.kdv20_total) as total_kdv,
        CASE 
          WHEN ss.total_sales > 0 THEN (ss.total_profit / ss.total_sales) * 100
          ELSE 0
        END as profit_margin
      FROM sales_summary ss
      CROSS JOIN purchase_summary ps
      CROSS JOIN kdv_summary ks
    `;

    return this.executeQuerySingle(query, params, userId);
  }

  /**
   * Insert/Update sales transaction
   */
  async insertSalesTransaction(data: any, userId?: string): Promise<string> {
    const query = `
      INSERT INTO sales_transactions (
        seri, fat_no, tarih, yil, ay, gun, vade,
        cari_kodu, cari_unvani, vkn,
        sevk_ilce, sevk_il, sevk_ulke, cari_ilce, cari_il, cari_ulke,
        satici, temsilci,
        stok_kodu, stok_adi, marka, temel_kat, kat1, kat2, kat3, kat4, kat5,
        miktar, doviz,
        alis, satis, usd_alis, usd_satis, satis_tutar, b_kar, toplam_kar,
        kaynak, depo_no, sth_adr_no, teslim_turu,
        created_at, updated_at, is_active, created_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10,
        $11, $12, $13, $14, $15, $16,
        $17, $18,
        $19, $20, $21, $22, $23, $24, $25, $26, $27,
        $28, $29,
        $30, $31, $32, $33, $34, $35, $36,
        $37, $38, $39, $40,
        NOW(), NOW(), true, $41
      )
      ON CONFLICT (seri, fat_no, stok_kodu) 
      DO UPDATE SET
        miktar = EXCLUDED.miktar,
        satis_tutar = EXCLUDED.satis_tutar,
        toplam_kar = EXCLUDED.toplam_kar,
        updated_at = NOW(),
        updated_by = EXCLUDED.created_by
      RETURNING id
    `;

    const params = [
      data.seri, data.fatNo, data.tarih, data.yil, data.ay, data.gun, data.vade,
      data.carI_KODU, data.carI_UNVANI, data.vkn,
      data.sevK_ILCE, data.sevK_IL, data.sevK_ULKE, data.carI_ILCE, data.carI_IL, data.carI_ULKE,
      data.satici, data.temsilci,
      data.stoK_KODU, data.stoK_ADI, data.marka, data.temelKat, data.kat1, data.kat2, data.kat3, data.kat4, data.kat5,
      data.miktar, data.doviz,
      data.alis, data.satis, data.usD_ALIS, data.usD_SATIS, data.satiS_TUTAR, data.b_KAR, data.toplaM_KAR,
      data.kaynak, data.depO_NO, data.stH_ADR_NO, data.tesliM_TURU,
      userId
    ];

    const result = await this.executeQuerySingle<{ id: string }>(query, params, userId);
    logDatabaseOperation('INSERT', 'sales_transactions', 1, userId);
    
    return result?.id || '';
  }

  /**
   * Close database connections (enhanced)
   */
  async close(): Promise<void> {
    try {
      await database.closePool();
      isInitialized = false;
      logger.info('Enhanced PostgreSQL service closed');
    } catch (error) {
      logger.error('Error closing enhanced PostgreSQL service', { error });
    }
  }

  /**
   * Get database metrics and health status
   */
  async getMetrics(): Promise<any> {
    return database.getMetrics();
  }

  /**
   * Perform comprehensive health check
   */
  async comprehensiveHealthCheck(): Promise<any> {
    return database.healthCheck();
  }

  /**
   * Execute a raw query (used by controllers)
   */
  async query(query: string, params: any[] = []): Promise<QueryResult> {
    try {
      return await this.getPool().query(query, params);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      logger.error('Database query failed', { error, query, params });
      throw createDatabaseError(`Query execution failed: ${errorMessage}`);
    }
  }

  /**
   * Begin transaction
   */
  async beginTransaction(): Promise<void> {
    await this.getPool().query('BEGIN');
  }

  /**
   * Commit transaction
   */
  async commitTransaction(): Promise<void> {
    await this.getPool().query('COMMIT');
  }

  /**
   * Rollback transaction
   */
  async rollbackTransaction(): Promise<void> {
    await this.getPool().query('ROLLBACK');
  }

  /**
   * Health check (enhanced)
   */
  async healthCheck(): Promise<boolean> {
    try {
      const healthResult = await database.healthCheck();
      return healthResult.status !== 'unhealthy';
    } catch (error) {
      logger.error('Enhanced database health check failed', { error });
      return false;
    }
  }

  /**
   * Check database connection
   */
  async checkConnection(): Promise<boolean> {
    try {
      await this.query('SELECT 1');
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get query operation type
   */
  private getQueryOperation(query: string): string {
    const upperQuery = query.trim().toUpperCase();
    if (upperQuery.startsWith('SELECT')) return 'SELECT';
    if (upperQuery.startsWith('INSERT')) return 'INSERT';
    if (upperQuery.startsWith('UPDATE')) return 'UPDATE';
    if (upperQuery.startsWith('DELETE')) return 'DELETE';
    if (upperQuery.startsWith('CREATE')) return 'CREATE';
    if (upperQuery.startsWith('ALTER')) return 'ALTER';
    if (upperQuery.startsWith('DROP')) return 'DROP';
    if (upperQuery.startsWith('BEGIN')) return 'BEGIN';
    if (upperQuery.startsWith('COMMIT')) return 'COMMIT';
    if (upperQuery.startsWith('ROLLBACK')) return 'ROLLBACK';
    return 'OTHER';
  }

  /**
   * Extract table name from query
   */
  private extractTableName(query: string): string {
    const upperQuery = query.trim().toUpperCase();
    
    // SELECT queries
    if (upperQuery.startsWith('SELECT')) {
      const fromMatch = upperQuery.match(/FROM\s+([^\s,\(]+)/);
      if (fromMatch) return fromMatch[1].toLowerCase();
    }
    
    // INSERT queries
    if (upperQuery.startsWith('INSERT')) {
      const intoMatch = upperQuery.match(/INSERT\s+INTO\s+([^\s,\(]+)/);
      if (intoMatch) return intoMatch[1].toLowerCase();
    }
    
    // UPDATE queries
    if (upperQuery.startsWith('UPDATE')) {
      const updateMatch = upperQuery.match(/UPDATE\s+([^\s,\(]+)/);
      if (updateMatch) return updateMatch[1].toLowerCase();
    }
    
    // DELETE queries
    if (upperQuery.startsWith('DELETE')) {
      const fromMatch = upperQuery.match(/DELETE\s+FROM\s+([^\s,\(]+)/);
      if (fromMatch) return fromMatch[1].toLowerCase();
    }
    
    return 'unknown';
  }

  /**
   * Log sync result for monitoring
   */
  async logSyncResult(progress: any): Promise<void> {
    const query = `
      INSERT INTO sync_results (
        sync_id, data_type, status, start_time, end_time,
        total_records, processed_records, successful_records, failed_records,
        error_message, metadata, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
    `;
    
    const params = [
      progress.id,
      progress.dataType,
      progress.status,
      progress.startTime,
      progress.endTime,
      progress.totalRecords,
      progress.processedRecords,
      progress.successfulRecords,
      progress.failedRecords,
      progress.errorMessage,
      JSON.stringify(progress.metadata || {})
    ];

    try {
      await this.executeQuery(query, params);
    } catch (error) {
      logger.error('Failed to log sync result', { error, progress: progress.id });
    }
  }

  /**
   * Get sync statistics for monitoring
   */
  async getSyncStatistics(): Promise<any[]> {
    const query = `
      SELECT 
        data_type,
        status,
        COUNT(*) as count,
        AVG(EXTRACT(EPOCH FROM (end_time - start_time)) * 1000) as avg_duration_ms,
        SUM(total_records) as total_records,
        SUM(successful_records) as successful_records,
        SUM(failed_records) as failed_records,
        MAX(created_at) as last_sync
      FROM sync_results
      WHERE created_at > NOW() - INTERVAL '24 hours'
      GROUP BY data_type, status
      ORDER BY data_type, status
    `;

    try {
      return await this.executeQuery(query);
    } catch (error) {
      logger.error('Failed to get sync statistics', { error });
      return [];
    }
  }

  /**
   * Get sync history for monitoring
   */
  async getSyncHistory(limit: number = 50): Promise<any[]> {
    const query = `
      SELECT 
        sync_id, data_type, status, start_time, end_time,
        total_records, processed_records, successful_records, failed_records,
        error_message, created_at,
        EXTRACT(EPOCH FROM (end_time - start_time)) * 1000 as duration_ms
      FROM sync_results
      ORDER BY created_at DESC
      LIMIT $1
    `;

    try {
      return await this.executeQuery(query, [limit]);
    } catch (error) {
      logger.error('Failed to get sync history', { error });
      return [];
    }
  }
}

export { PostgresService };
export default new PostgresService();