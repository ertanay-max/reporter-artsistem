/**
 * PostgreSQL Database Connection Service
 * Reporter Artsistem - Production Ready
 */

import { Pool, PoolConfig } from 'pg';

// Database configuration optimized for large datasets (2.1M+ records)
const createDatabaseConfig = (): PoolConfig => {
  const isDevelopment = process.env.NODE_ENV === 'development';
  
  return {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5433'), // Verified: Docker maps 5432->5433
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '', // Using TRUST authentication
    database: process.env.DB_NAME || 'artsistem',
    
    // Optimized connection pool settings for large dataset operations
    min: parseInt(process.env.DB_POOL_MIN || (isDevelopment ? '2' : '5')),
    max: parseInt(process.env.DB_POOL_MAX || (isDevelopment ? '10' : '25')),
    idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '60000'), // Increased for development
    connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '15000'), // Increased timeout
    
    // Query timeout for large operations
    query_timeout: parseInt(process.env.DB_QUERY_TIMEOUT || '120000'), // 2 minutes for large queries
    
    // Turkish locale settings
    options: '-c timezone=Europe/Istanbul -c statement_timeout=120000',
    
    // Application identification
    application_name: `reporter-artsistem-${isDevelopment ? 'dev' : 'prod'}`,
    
    // Enhanced keep alive settings for reliability
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
    
    // SSL configuration (disabled for local development)
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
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
      // Set Turkish timezone for the session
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
 * Comprehensive database health check
 */
export async function testConnection(): Promise<boolean> {
  try {
    const result = await executeQuery('SELECT current_user, current_database(), version() as db_version, now() as server_time');
    const info = result.rows[0];
    console.log(`✅ Connected as ${info.current_user} to ${info.current_database}`);
    console.log(`📊 PostgreSQL version: ${info.db_version.split(' ')[1]}`);
    console.log(`⏰ Server time: ${info.server_time} (Europe/Istanbul)`);
    return true;
  } catch (error) {
    console.error('❌ Connection test failed:', error);
    return false;
  }
}

/**
 * Database health check with table verification
 */
export async function healthCheck(): Promise<{
  connected: boolean;
  tables: Array<{ name: string; count: number; size: string }>;
  totalRecords: number;
}> {
  const healthData = {
    connected: false,
    tables: [] as Array<{ name: string; count: number; size: string }>,
    totalRecords: 0
  };

  try {
    // Test basic connection
    const connected = await testConnection();
    if (!connected) return healthData;
    
    healthData.connected = true;

    // Check all raw tables
    const tableQuery = `
      SELECT 
        table_name,
        pg_size_pretty(pg_total_relation_size('public.'||table_name)) as table_size
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name LIKE 'raw_%'
      ORDER BY table_name
    `;
    
    const tablesResult = await executeQuery(tableQuery);
    
    // Get record counts for each table
    for (const table of tablesResult.rows) {
      try {
        const countResult = await executeQuery(`SELECT COUNT(*) as count FROM ${table.table_name}`);
        const count = parseInt(countResult.rows[0].count);
        
        healthData.tables.push({
          name: table.table_name,
          count: count,
          size: table.table_size
        });
        
        healthData.totalRecords += count;
      } catch (error) {
        console.warn(`Warning: Could not count records in ${table.table_name}:`, error);
        healthData.tables.push({
          name: table.table_name,
          count: 0,
          size: table.table_size
        });
      }
    }

    console.log(`📈 Total records across all tables: ${healthData.totalRecords.toLocaleString('tr-TR')}`);
    
    return healthData;
    
  } catch (error) {
    console.error('Health check failed:', error);
    return healthData;
  }
}

/**
 * Connection retry logic with exponential backoff
 */
export async function connectWithRetry(maxRetries: number = 3): Promise<Pool> {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Database connection attempt ${attempt}/${maxRetries}...`);
      
      const pool = getPool();
      const connected = await testConnection();
      
      if (connected) {
        console.log(`✅ Database connection established on attempt ${attempt}`);
        return pool;
      } else {
        throw new Error('Connection test failed');
      }
      
    } catch (error: any) {
      lastError = error;
      console.error(`❌ Connection attempt ${attempt} failed:`, error.message);
      
      if (attempt < maxRetries) {
        const delay = Math.min(1000 * Math.pow(2, attempt), 10000); // Max 10s delay
        console.log(`⏳ Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw new Error(`Failed to connect to database after ${maxRetries} attempts: ${lastError?.message}`);
}

export default { getPool, executeQuery, closePool, testConnection };