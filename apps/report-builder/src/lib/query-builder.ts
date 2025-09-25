/**
 * Safe Query Builder
 * Protection against SQL injection with parameterized queries
 */

import { executeQuery } from '@/lib/database';

interface QueryOptions {
  timeout?: number;
  maxRows?: number;
  allowedTables?: string[];
  allowedColumns?: string[];
}

/**
 * Safe query builder with SQL injection protection
 */
export class SafeQueryBuilder {
  private static readonly ALLOWED_TABLES = [
    'raw_stoklar', 'raw_cariler', 'raw_envanter', 'raw_satislar', 'raw_alislar',
    'table_sync_status', 'sync_logs', 'sync_sessions', 'sync_progress'
  ];

  private static readonly SYSTEM_TABLES_PATTERN = /^(pg_|information_schema\.)/;

  /**
   * Validate table name against whitelist
   */
  static validateTableName(tableName: string): boolean {
    // Must be alphanumeric with underscores only
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(tableName)) {
      return false;
    }
    
    // Must not exceed PostgreSQL identifier limit
    if (tableName.length > 63) {
      return false;
    }
    
    // Check if it's a system table (allowed for metadata queries)
    if (this.SYSTEM_TABLES_PATTERN.test(tableName)) {
      return true;
    }
    
    // Check against allowed tables
    return this.ALLOWED_TABLES.includes(tableName);
  }

  /**
   * Validate column name
   */
  static validateColumnName(columnName: string): boolean {
    return /^[a-zA-Z_][a-zA-Z0-9_]*(\.[a-zA-Z_][a-zA-Z0-9_]*)?$/.test(columnName) 
           && columnName.length <= 63;
  }

  /**
   * Build safe system tables query
   */
  static buildSystemTablesQuery(options: {
    includeEmpty?: boolean;
    category?: string;
    excludeTables?: string[];
  } = {}): { query: string; params: any[] } {
    const { includeEmpty = true, category = 'all', excludeTables = [] } = options;
    
    // Default excluded tables (main business tables)
    const defaultExcludes = ['raw_stoklar', 'raw_cariler', 'raw_envanter', 'raw_satislar', 'raw_alislar'];
    const allExcludes = [...defaultExcludes, ...excludeTables];

    let query = `
      SELECT 
        t.table_name,
        COALESCE(s.n_tup_ins + s.n_tup_upd + s.n_tup_del, 0) as row_count,
        pg_size_pretty(pg_total_relation_size(quote_ident(t.table_name))) as table_size,
        s.last_vacuum as last_updated,
        s.last_analyze as last_analyzed,
        pg_total_relation_size(quote_ident(t.table_name)) as size_bytes
      FROM information_schema.tables t
      LEFT JOIN pg_stat_user_tables s ON s.relname = t.table_name
      WHERE t.table_schema = 'public'
        AND t.table_type = 'BASE TABLE'
    `;

    const params: any[] = [];
    let paramIndex = 1;

    // Exclude specific tables
    if (allExcludes.length > 0) {
      const placeholders = allExcludes.map(() => `$${paramIndex++}`).join(', ');
      query += ` AND t.table_name NOT IN (${placeholders})`;
      params.push(...allExcludes);
    }

    // Include/exclude empty tables
    if (!includeEmpty) {
      query += ` AND COALESCE(s.n_tup_ins + s.n_tup_upd + s.n_tup_del, 0) > 0`;
    }

    // Category filtering
    if (category !== 'all') {
      switch (category) {
        case 'sync':
          query += ` AND (t.table_name LIKE '%sync%' OR t.table_name = 'table_sync_status')`;
          break;
        case 'logs':
          query += ` AND t.table_name LIKE '%log%'`;
          break;
        case 'metadata':
          query += ` AND (t.table_name LIKE '%metadata%' OR t.table_name LIKE '%meta%')`;
          break;
        case 'system':
          query += ` AND t.table_name NOT LIKE '%sync%' AND t.table_name NOT LIKE '%log%' AND t.table_name NOT LIKE '%metadata%'`;
          break;
      }
    }

    query += ` ORDER BY size_bytes DESC`;

    return { query, params };
  }

  /**
   * Build safe sync status query
   */
  static buildSyncStatusQuery(options: {
    tableNames?: string[];
    detailed?: boolean;
  } = {}): { query: string; params: any[] } {
    const { tableNames, detailed = false } = options;

    let query = `
      SELECT 
        table_name,
        last_successful_sync,
        last_sync_attempt,
        last_record_count,
        last_sync_duration,
        sync_type,
        last_error,
        last_success,
        consecutive_failures,
        metadata,
        status_category,
        seconds_since_last_sync
        ${detailed ? ', created_at, updated_at, sync_metadata' : ''}
      FROM v_table_sync_status
    `;

    const params: any[] = [];

    // Filter by specific tables if provided
    if (tableNames && tableNames.length > 0) {
      // Validate all table names
      const validTableNames = tableNames.filter(name => this.validateTableName(name));
      
      if (validTableNames.length === 0) {
        throw new Error('No valid table names provided');
      }

      query += ` WHERE table_name = ANY($1)`;
      params.push(validTableNames);
    }

    query += ` ORDER BY (metadata->>'priority')::INTEGER NULLS LAST, table_name`;

    return { query, params };
  }

  /**
   * Build safe table record count query
   */
  static buildTableCountQuery(tableNames: string[]): { query: string; params: any[] } {
    // Validate all table names
    const validTableNames = tableNames.filter(name => this.validateTableName(name));
    
    if (validTableNames.length === 0) {
      throw new Error('No valid table names provided for count query');
    }

    // Build dynamic UNION query with parameterized table names
    const unions = validTableNames.map((tableName, index) => {
      return `SELECT '${tableName}' as table_name, COUNT(*) as current_count FROM ${this.escapeIdentifier(tableName)}`;
    });

    const query = unions.join(' UNION ALL ');
    
    return { query, params: [] }; // No parameters needed as we're validating and escaping identifiers
  }

  /**
   * Execute safe query with validation
   */
  static async executeSafeQuery<T = any>(
    queryBuilder: () => { query: string; params: any[] },
    options: QueryOptions = {}
  ): Promise<{ rows: T[]; rowCount: number; queryTime: number }> {
    const startTime = performance.now();
    
    try {
      const { query, params } = queryBuilder();
      
      // Validate query doesn't contain dangerous patterns
      this.validateQuerySafety(query);
      
      const result = await executeQuery<T>(query, params, {
        timeout: options.timeout || 30000
      });
      
      const queryTime = Math.round(performance.now() - startTime);
      
      // Limit rows if specified
      let rows = result.rows;
      if (options.maxRows && rows.length > options.maxRows) {
        console.warn(`Query returned ${rows.length} rows, limiting to ${options.maxRows}`);
        rows = rows.slice(0, options.maxRows);
      }
      
      return {
        rows,
        rowCount: result.rowCount,
        queryTime
      };
      
    } catch (error) {
      const queryTime = Math.round(performance.now() - startTime);
      console.error(`Safe query execution failed (${queryTime}ms):`, error);
      throw error;
    }
  }

  /**
   * Validate query doesn't contain dangerous patterns
   */
  private static validateQuerySafety(query: string): void {
    const dangerousPatterns = [
      /;\s*(DROP|DELETE|UPDATE|INSERT|CREATE|ALTER|TRUNCATE)\s+/gi,
      /UNION(?!\s+ALL\s+SELECT)/gi, // UNION without ALL in our controlled context
      /--[^\n]*$/gm, // SQL comments
      /\/\*.*?\*\//gs, // Multi-line comments
      /xp_cmdshell/gi,
      /sp_executesql/gi,
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(query)) {
        throw new Error(`Query contains potentially dangerous pattern: ${pattern.source}`);
      }
    }
  }

  /**
   * Safely escape SQL identifiers (table/column names)
   */
  private static escapeIdentifier(identifier: string): string {
    if (!this.validateTableName(identifier)) {
      throw new Error(`Invalid identifier: ${identifier}`);
    }
    
    // Use quote_ident function for PostgreSQL
    return `"${identifier.replace(/"/g, '""')}"`;
  }

  /**
   * Get table metadata safely
   */
  static async getTableMetadata(tableName: string): Promise<{
    exists: boolean;
    rowCount: number;
    sizeBytes: number;
    lastVacuum: string | null;
    indexes: string[];
  }> {
    if (!this.validateTableName(tableName)) {
      throw new Error(`Invalid table name: ${tableName}`);
    }

    const { query, params } = {
      query: `
        SELECT 
          EXISTS(SELECT 1 FROM information_schema.tables WHERE table_name = $1 AND table_schema = 'public') as exists,
          COALESCE((SELECT n_tup_ins + n_tup_upd + n_tup_del FROM pg_stat_user_tables WHERE relname = $1), 0) as row_count,
          COALESCE((SELECT pg_total_relation_size(quote_ident($1))), 0) as size_bytes,
          (SELECT last_vacuum FROM pg_stat_user_tables WHERE relname = $1) as last_vacuum,
          COALESCE((
            SELECT array_agg(indexname) 
            FROM pg_indexes 
            WHERE tablename = $1 AND schemaname = 'public'
          ), '{}') as indexes
      `,
      params: [tableName]
    };

    const result = await this.executeSafeQuery<{
      exists: boolean;
      row_count: number;
      size_bytes: number;
      last_vacuum: string | null;
      indexes: string[];
    }>(() => ({ query, params }));

    const row = result.rows[0];
    
    return {
      exists: row?.exists || false,
      rowCount: row?.row_count || 0,
      sizeBytes: row?.size_bytes || 0,
      lastVacuum: row?.last_vacuum || null,
      indexes: row?.indexes || []
    };
  }
}

export default SafeQueryBuilder;