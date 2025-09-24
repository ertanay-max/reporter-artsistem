/**
 * PostgreSQL Database Connection Service
 * Reporter Artsistem - Production Ready
 */

import { Pool, PoolConfig } from 'pg';

// Database configuration
const createDatabaseConfig = (): PoolConfig => {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_USER || 'reporter_app',
    password: process.env.DB_PASSWORD || '', // Using TRUST authentication
    database: process.env.DB_NAME || 'artsistem',
    
    // Connection pool settings
    min: parseInt(process.env.DB_POOL_MIN || '5'),
    max: parseInt(process.env.DB_POOL_MAX || '20'),
    idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
    connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
    
    // Turkish locale settings
    options: '-c timezone=Europe/Istanbul -c lc_time=tr_TR.UTF-8 -c lc_monetary=tr_TR.UTF-8',
    
    // Application identification
    application_name: 'reporter-artsistem-app',
    
    // Keep alive for reliability
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  };
};

// Global connection pool
let pool: Pool | null = null;

/**
 * Get database connection pool
 */
export function getPool(): Pool {
  if (!pool) {
    const config = createDatabaseConfig();
    pool = new Pool(config);

    // Add connection event listeners
    pool.on('connect', (client) => {
      console.log('Database connection established');
      // Set Turkish locale for the session
      client.query("SET lc_time = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET lc_monetary = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET timezone = 'Europe/Istanbul'").catch(console.warn);
    });

    pool.on('error', (err) => {
      console.error('Database pool error:', err);
    });
  }
  
  return pool;
}

/**
 * Execute query with proper error handling
 */
export async function executeQuery<T = any>(
  sql: string,
  params: any[] = [],
  options: { timeout?: number } = {}
): Promise<{ rows: T[]; rowCount: number }> {
  const { timeout = 30000 } = options;
  const dbPool = getPool();
  
  try {
    console.log('Executing query:', sql.substring(0, 100) + (sql.length > 100 ? '...' : ''));
    console.log('Query params:', params.slice(0, 3));
    
    const queryPromise = dbPool.query(sql, params);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('Query timeout')), timeout)
    );

    const result = await Promise.race([queryPromise, timeoutPromise]);
    
    console.log(`Query executed successfully, returned ${result.rowCount} rows`);
    
    return {
      rows: result.rows as T[],
      rowCount: result.rowCount || 0
    };

  } catch (error: any) {
    console.error('Database query error:', error.message);
    console.error('Failed query:', sql.substring(0, 200));
    console.error('Query params:', params.slice(0, 5));
    
    throw new Error(`Database query error: ${error.message}`);
  }
}

/**
 * Close database pool
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    console.log('Database pool closed');
  }
}

/**
 * Test database connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    const result = await executeQuery('SELECT current_user, current_database(), version() as db_version');
    const info = result.rows[0];
    console.log(`Connected as ${info.current_user} to ${info.current_database}`);
    return true;
  } catch (error) {
    console.error('Connection test failed:', error);
    return false;
  }
}

export default { getPool, executeQuery, closePool, testConnection };