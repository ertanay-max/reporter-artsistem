/**
 * Simple PostgreSQL Database Service
 * Turkish ERP Reporter Artsistem - Simplified Authentication
 * 
 * Features:
 * - Simple postgres/postgres authentication
 * - Direct connection to raw data tables
 * - Optimized for Turkish business data queries
 */

import { Pool, PoolClient, QueryResult } from 'pg';

// Simple database configuration - Docker PostgreSQL
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5433'),
  user: process.env.DB_USER || 'postgres',
  // Password handled in getPool() function
  database: process.env.DB_NAME || 'artsistem',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  ssl: false,
};

// Global pool instance - force recreation
let pool: Pool | null = null;

/**
 * Get or create database pool
 */
function getPool(): Pool {
  // Force recreation for debugging
  if (pool) {
    pool.end();
    pool = null;
  }
  
  if (!pool) {
    // Create config - use password from environment
    const poolConfig = {
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: process.env.DB_PASSWORD || 'postgres', // Use password from environment
      database: dbConfig.database,
      max: dbConfig.max,
      idleTimeoutMillis: dbConfig.idleTimeoutMillis,
      connectionTimeoutMillis: dbConfig.connectionTimeoutMillis,
      ssl: dbConfig.ssl,
    } as any;
    
    pool = new Pool(poolConfig);
    
    pool.on('error', (err) => {
      console.error('Database pool error:', err);
    });
    
    pool.on('connect', (client) => {
      // Set Turkish locale for the session
      client.query("SET lc_time = 'tr_TR.UTF-8'").catch(() => {});
      client.query("SET lc_monetary = 'tr_TR.UTF-8'").catch(() => {});
      client.query("SET timezone = 'Europe/Istanbul'").catch(() => {});
    });
  }
  return pool;
}

/**
 * Execute a database query
 */
export async function query<T = any>(
  sql: string,
  params: any[] = []
): Promise<QueryResult<T>> {
  const dbPool = getPool();
  
  try {
    const result = await dbPool.query(sql, params);
    return result;
  } catch (error) {
    console.error('Database query error:', {
      error: error instanceof Error ? error.message : 'Unknown error',
      sql: sql.substring(0, 200),
      params: params.slice(0, 5),
    });
    throw error;
  }
}

/**
 * Execute query and return single result
 */
export async function querySingle<T = any>(
  sql: string,
  params: any[] = []
): Promise<T | null> {
  const result = await query<T>(sql, params);
  return result.rows.length > 0 ? result.rows[0] : null;
}

/**
 * Execute transaction
 */
export async function transaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const dbPool = getPool();
  const client = await dbPool.connect();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Test database connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    console.log('🔍 Testing connection with config:', {
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      authMode: 'PASSWORD',
      database: dbConfig.database
    });
    
    const result = await query('SELECT current_user, current_database(), version() as db_version');
    const user = result.rows[0];
    console.log(`✅ Connected as ${user.current_user} to ${user.current_database}`);
    return true;
  } catch (error) {
    console.error('❌ Database connection test failed:', error);
    return false;
  }
}

/**
 * Close database pool
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

/**
 * Health check
 */
export async function healthCheck(): Promise<{
  status: 'healthy' | 'unhealthy';
  message: string;
  timestamp: string;
}> {
  try {
    await query('SELECT 1', [], );
    return {
      status: 'healthy',
      message: 'Database connection is healthy',
      timestamp: new Date().toISOString()
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      message: `Database connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      timestamp: new Date().toISOString()
    };
  }
}

export default { query, querySingle, transaction, testConnection, closePool, healthCheck };