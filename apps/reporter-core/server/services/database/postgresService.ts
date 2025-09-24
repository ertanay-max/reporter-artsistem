/**
 * Minimal PostgreSQL Service Layer
 * Reporter Artsistem - Minimal 5-Table System
 */

import { Pool, PoolClient, QueryResult } from 'pg';
import { config } from '../../config';
import { createDatabaseError } from '../../middleware/errorHandler';
import logger from '../../config/logger';

// Simple interfaces for minimal system
interface QueryOptions {
  page?: number;
  limit?: number;
  search?: string;
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    totalRecords: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

class MinimalPostgresService {
  private static instance: MinimalPostgresService;
  private pool: Pool | null = null;
  private isInitialized = false;

  constructor() {
    if (MinimalPostgresService.instance) {
      return MinimalPostgresService.instance;
    }
    MinimalPostgresService.instance = this;
  }

  /**
   * Initialize PostgreSQL connection pool
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      // Create connection pool
      const poolConfig: any = {
        host: config.database.host,
        port: config.database.port,
        user: config.database.user,
        database: config.database.database,
        max: config.database.max || 10,
        idleTimeoutMillis: config.database.idleTimeoutMillis || 30000,
        connectionTimeoutMillis: config.database.connectionTimeoutMillis || 10000,
        ssl: config.database.ssl
      };

      // Only set password if explicitly provided (for trust authentication)
      if (config.database.password && config.database.password.trim() !== '') {
        poolConfig.password = config.database.password;
      }

      this.pool = new Pool(poolConfig);

      // Test connection
      const client = await this.pool.connect();
      await client.query('SELECT 1');
      client.release();

      this.isInitialized = true;
      logger.info('✅ Minimal PostgreSQL service initialized');

    } catch (error) {
      logger.error('Failed to initialize minimal PostgreSQL service', error);
      throw createDatabaseError('Failed to initialize database service', 500);
    }
  }

  /**
   * Execute a query with error handling and logging
   */
  public async query(text: string, params: any[] = []): Promise<QueryResult> {
    if (!this.pool) {
      throw createDatabaseError('Database not initialized', 500);
    }

    const startTime = Date.now();
    let client: PoolClient | null = null;

    try {
      client = await this.pool.connect();
      const result = await client.query(text, params);
      
      const duration = Date.now() - startTime;
      logger.info('Database query executed', {
        query: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
        params: params.length,
        duration,
        rows: result.rowCount
      });

      return result;

    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error('Database query failed', {
        query: text.substring(0, 100) + (text.length > 100 ? '...' : ''),
        params,
        duration,
        error
      });
      
      throw createDatabaseError(
        `Database query failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        500
      );
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  /**
   * Get data from any of the 5 raw tables with pagination
   */
  public async getTableData<T>(
    tableName: string, 
    options: QueryOptions = {}
  ): Promise<PaginatedResponse<T>> {
    const { page = 1, limit = 100, search } = options;
    const offset = (page - 1) * limit;

    // Validate table name
    const allowedTables = ['raw_stoklar', 'raw_cariler', 'raw_satislar', 'raw_alislar', 'raw_envanter'];
    if (!allowedTables.includes(tableName)) {
      throw createDatabaseError('Invalid table name', 400);
    }

    let whereClause = '';
    let params: any[] = [];

    // Simple search implementation
    if (search) {
      if (tableName === 'raw_stoklar') {
        whereClause = 'WHERE stok_kod ILIKE $1 OR stok_adi ILIKE $1';
        params.push(`%${search}%`);
      } else if (tableName === 'raw_cariler') {
        whereClause = 'WHERE cari_kod ILIKE $1 OR cari_unvan ILIKE $1';
        params.push(`%${search}%`);
      } else if (tableName === 'raw_satislar' || tableName === 'raw_alislar') {
        whereClause = 'WHERE belge_no ILIKE $1 OR cari_kod ILIKE $1 OR stok_kod ILIKE $1';
        params.push(`%${search}%`);
      } else if (tableName === 'raw_envanter') {
        whereClause = 'WHERE stok_kod ILIKE $1 OR depo ILIKE $1';
        params.push(`%${search}%`);
      }
    }

    // Count query
    const countQuery = `SELECT COUNT(*) FROM ${tableName} ${whereClause}`;
    const countResult = await this.query(countQuery, search ? params : []);
    const totalRecords = parseInt(countResult.rows[0].count);

    // Data query
    const dataQuery = `
      SELECT * FROM ${tableName} 
      ${whereClause}
      ORDER BY created_at DESC 
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
    params.push(limit, offset);

    const dataResult = await this.query(dataQuery, params);
    const totalPages = Math.ceil(totalRecords / limit);

    return {
      data: dataResult.rows as T[],
      pagination: {
        page,
        limit,
        totalRecords,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    };
  }

  /**
   * Insert data into a table
   */
  public async insertData(tableName: string, data: any): Promise<QueryResult> {
    // Validate table name
    const allowedTables = ['raw_stoklar', 'raw_cariler', 'raw_satislar', 'raw_alislar', 'raw_envanter'];
    if (!allowedTables.includes(tableName)) {
      throw createDatabaseError('Invalid table name', 400);
    }

    const columns = Object.keys(data).filter(key => key !== 'id');
    const values = columns.map(col => data[col]);
    const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');

    const query = `
      INSERT INTO ${tableName} (${columns.join(', ')}) 
      VALUES (${placeholders})
      RETURNING id
    `;

    return this.query(query, values);
  }

  /**
   * Get table statistics
   */
  public async getTableStats(tableName: string): Promise<any> {
    // Validate table name
    const allowedTables = ['raw_stoklar', 'raw_cariler', 'raw_satislar', 'raw_alislar', 'raw_envanter'];
    if (!allowedTables.includes(tableName)) {
      throw createDatabaseError('Invalid table name', 400);
    }

    const countResult = await this.query(`SELECT COUNT(*) FROM ${tableName}`);
    const lastUpdatedResult = await this.query(`SELECT MAX(created_at) as last_updated FROM ${tableName}`);

    return {
      tableName,
      rowCount: parseInt(countResult.rows[0].count),
      lastUpdated: lastUpdatedResult.rows[0].last_updated,
      status: 'OK'
    };
  }

  /**
   * Get health check information
   */
  public async getHealthCheck(): Promise<any> {
    try {
      const result = await this.query('SELECT NOW() as server_time, version() as version');
      
      return {
        status: 'connected',
        serverTime: result.rows[0].server_time,
        version: result.rows[0].version,
        poolSize: this.pool?.totalCount || 0,
        idleConnections: this.pool?.idleCount || 0,
        waitingConnections: this.pool?.waitingCount || 0
      };
    } catch (error) {
      return {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Close database connections
   */
  public async destroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
      this.isInitialized = false;
      logger.info('PostgreSQL service shut down');
    }
  }

  /**
   * Check if service is initialized
   */
  public isReady(): boolean {
    return this.isInitialized && this.pool !== null;
  }
}

// Export singleton instance
const minimalPostgresService = new MinimalPostgresService();
export default minimalPostgresService;