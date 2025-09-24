/**
 * PostgreSQL Database Service - Production Ready
 * Turkish ERP Reporter Artsistem - New Authentication System
 * 
 * Features:
 * - MD5 Password Authentication (reliable with Node.js pg library)
 * - Role-based user management
 * - Connection pooling optimized for Turkish business data
 * - Turkish locale and timezone support
 * - Production-ready error handling and monitoring
 */

import { Pool, PoolClient, PoolConfig, QueryResult } from 'pg';
import { EventEmitter } from 'events';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Environment variable helpers
function getEnvVar(key: string, defaultValue?: string): string {
  const value = process.env[key];
  if (!value && !defaultValue) {
    throw new Error(`Required environment variable ${key} is not set`);
  }
  return value || defaultValue || '';
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  return value ? parseInt(value, 10) : defaultValue;
}

function getEnvBoolean(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  return value ? value.toLowerCase() === 'true' : defaultValue;
}

// Database user types
export type DatabaseUser = 'app' | 'readonly' | 'admin' | 'monitor';

// Connection pool configuration
export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  max: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
  ssl: boolean;
}

// Database service class
export class DatabaseService extends EventEmitter {
  private static instance: DatabaseService;
  private pools: Map<DatabaseUser, Pool> = new Map();
  private isInitialized = false;
  private metrics = {
    totalConnections: 0,
    activeQueries: 0,
    errorCount: 0,
    slowQueries: 0,
    lastHealthCheck: new Date(),
  };

  constructor() {
    super();
    if (DatabaseService.instance) {
      return DatabaseService.instance;
    }
    DatabaseService.instance = this;
  }

  /**
   * Initialize database service with all user pools
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      console.log('🔗 Initializing PostgreSQL Database Service...');

      // Create connection pools for all database users
      await this.createPool('app');
      await this.createPool('readonly');
      await this.createPool('admin');
      await this.createPool('monitor');

      // Test all connections
      await this.testConnections();

      this.isInitialized = true;
      console.log('✅ PostgreSQL Database Service initialized successfully');
      console.log(`📊 Connection pools created: ${this.pools.size} users`);

    } catch (error) {
      console.error('❌ Failed to initialize database service:', error);
      throw new Error(`Database initialization failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Create connection pool for specific user type
   */
  private async createPool(userType: DatabaseUser): Promise<void> {
    const config = this.getConfigForUser(userType);
    
    console.log(`🔧 Creating connection pool for ${userType} user...`);
    
    const poolConfig: PoolConfig = {
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      
      // Pool settings optimized for Turkish business workload
      min: Math.max(1, Math.floor(config.max * 0.1)),
      max: config.max,
      idleTimeoutMillis: config.idleTimeoutMillis,
      connectionTimeoutMillis: config.connectionTimeoutMillis,
      
      // Turkish locale settings
      options: '-c timezone=Europe/Istanbul -c lc_time=tr_TR.UTF-8 -c lc_monetary=tr_TR.UTF-8',
      
      // SSL configuration
      ssl: config.ssl,
      
      // Application identification
      application_name: `reporter-artsistem-${userType}`,
      
      // Keep alive for reliability
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    };

    const pool = new Pool(poolConfig);

    // Add event listeners for monitoring
    pool.on('connect', (client: PoolClient) => {
      this.metrics.totalConnections++;
      this.emit('connect', { userType, client });
      
      // Set Turkish locale for the session
      client.query("SET lc_time = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET lc_monetary = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET timezone = 'Europe/Istanbul'").catch(console.warn);
    });

    pool.on('remove', () => {
      this.emit('disconnect', { userType });
    });

    pool.on('error', (err: Error) => {
      this.metrics.errorCount++;
      console.error(`Database pool error (${userType}):`, err);
      this.emit('error', { userType, error: err });
    });

    this.pools.set(userType, pool);
    console.log(`✅ Pool created for ${userType} user`);
  }

  /**
   * Get database configuration for specific user type
   */
  private getConfigForUser(userType: DatabaseUser): DatabaseConfig {
    const baseConfig = {
      host: getEnvVar('DB_HOST', 'localhost'),
      port: getEnvNumber('DB_PORT', 5432),
      database: getEnvVar('DB_NAME', 'artsistem'),
      idleTimeoutMillis: getEnvNumber('DB_IDLE_TIMEOUT', 30000),
      connectionTimeoutMillis: getEnvNumber('DB_CONNECTION_TIMEOUT', 10000),
      ssl: getEnvBoolean('DB_SSL', false),
    };

    switch (userType) {
      case 'app':
        return {
          ...baseConfig,
          user: getEnvVar('DB_USER', 'artsistem_app'),
          password: getEnvVar('DB_PASSWORD', 'artsistem_secure_2024'),
          max: getEnvNumber('DB_MAX_CONNECTIONS', 20),
        };
      
      case 'readonly':
        return {
          ...baseConfig,
          user: getEnvVar('DB_READONLY_USER', 'artsistem_readonly'),
          password: getEnvVar('DB_READONLY_PASSWORD', 'readonly_secure_2024'),
          max: getEnvNumber('DB_MAX_CONNECTIONS', 20) * 0.5, // Smaller pool for read-only
        };
      
      case 'admin':
        return {
          ...baseConfig,
          user: getEnvVar('DB_ADMIN_USER', 'artsistem_admin'),
          password: getEnvVar('DB_ADMIN_PASSWORD', 'admin_secure_2024'),
          max: 5, // Limited pool for admin operations
        };
      
      case 'monitor':
        return {
          ...baseConfig,
          user: getEnvVar('DB_MONITOR_USER', 'artsistem_monitor'),
          password: getEnvVar('DB_MONITOR_PASSWORD', 'monitor_secure_2024'),
          max: 3, // Minimal pool for monitoring
        };
      
      default:
        throw new Error(`Unknown user type: ${userType}`);
    }
  }

  /**
   * Execute query with specific user type
   */
  public async query<T = any>(
    sql: string,
    params: any[] = [],
    userType: DatabaseUser = 'app',
    options: { timeout?: number } = {}
  ): Promise<QueryResult<T>> {
    const { timeout = 30000 } = options;
    const pool = this.pools.get(userType);
    
    if (!pool) {
      throw new Error(`Pool for user type '${userType}' not found. Is the database service initialized?`);
    }

    const startTime = Date.now();
    this.metrics.activeQueries++;

    try {
      // Set query timeout
      const queryPromise = pool.query(sql, params);
      const timeoutPromise = new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Query timeout')), timeout)
      );

      const result = await Promise.race([queryPromise, timeoutPromise]) as QueryResult<T>;
      
      const duration = Date.now() - startTime;
      
      // Track slow queries
      const slowQueryThreshold = getEnvNumber('SLOW_QUERY_THRESHOLD', 1000);
      if (duration > slowQueryThreshold) {
        this.metrics.slowQueries++;
        console.warn(`🐌 Slow query detected (${duration}ms, ${userType}):`, sql.substring(0, 100));
      }

      this.emit('query', { sql, params, duration, rowCount: result.rowCount, userType });
      
      return result;

    } catch (error: any) {
      this.metrics.errorCount++;
      const duration = Date.now() - startTime;
      
      console.error(`Query failed (${userType}, ${duration}ms):`, {
        error: error.message,
        sql: sql.substring(0, 200),
        params: params.slice(0, 5),
      });

      this.emit('queryError', { sql, params, error, userType, duration });
      throw error;

    } finally {
      this.metrics.activeQueries--;
    }
  }

  /**
   * Execute query and return single result
   */
  public async querySingle<T = any>(
    sql: string,
    params: any[] = [],
    userType: DatabaseUser = 'app'
  ): Promise<T | null> {
    const result = await this.query<T>(sql, params, userType);
    return result.rows.length > 0 ? result.rows[0] : null;
  }

  /**
   * Execute transaction with specific user type
   */
  public async transaction<T>(
    callback: (client: PoolClient) => Promise<T>,
    userType: DatabaseUser = 'app'
  ): Promise<T> {
    const pool = this.pools.get(userType);
    
    if (!pool) {
      throw new Error(`Pool for user type '${userType}' not found`);
    }

    const client = await pool.connect();
    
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
   * Test all database connections
   */
  private async testConnections(): Promise<void> {
    console.log('🔍 Testing database connections...');

    for (const [userType, pool] of this.pools) {
      try {
        const result = await pool.query('SELECT current_user, current_database(), version() as db_version');
        const user = result.rows[0];
        console.log(`✅ ${userType}: Connected as ${user.current_user} to ${user.current_database}`);
      } catch (error) {
        console.error(`❌ ${userType}: Connection failed:`, error);
        throw new Error(`Connection test failed for ${userType} user`);
      }
    }
  }

  /**
   * Health check for all connections
   */
  public async healthCheck(): Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks: Record<string, { status: boolean; message: string; duration?: number }>;
    metrics: typeof this.metrics;
  }> {
    const checks: Record<string, { status: boolean; message: string; duration?: number }> = {};

    // Test each user connection
    for (const [userType] of this.pools) {
      const startTime = Date.now();
      try {
        await this.query('SELECT 1', [], userType, { timeout: 5000 });
        checks[`${userType}_connection`] = {
          status: true,
          message: `${userType} user connection is healthy`,
          duration: Date.now() - startTime
        };
      } catch (error: any) {
        checks[`${userType}_connection`] = {
          status: false,
          message: `${userType} connection failed: ${error.message}`,
          duration: Date.now() - startTime
        };
      }
    }

    // Check business data availability
    try {
      const businessData = await this.query(
        'SELECT COUNT(*) as total FROM raw_stoklar UNION ALL SELECT COUNT(*) FROM raw_cariler',
        [],
        'readonly',
        { timeout: 5000 }
      );
      const totalRecords = businessData.rows.reduce((sum, row) => sum + parseInt(row.count || '0'), 0);
      checks.business_data = {
        status: totalRecords > 0,
        message: `Business data available: ${totalRecords} records`
      };
    } catch (error: any) {
      checks.business_data = {
        status: false,
        message: `Business data check failed: ${error.message}`
      };
    }

    // Determine overall status
    const passedChecks = Object.values(checks).filter(check => check.status).length;
    const totalChecks = Object.keys(checks).length;
    
    let status: 'healthy' | 'degraded' | 'unhealthy';
    if (passedChecks === totalChecks) {
      status = 'healthy';
    } else if (checks.app_connection?.status) {
      status = 'degraded';
    } else {
      status = 'unhealthy';
    }

    this.metrics.lastHealthCheck = new Date();

    return { status, checks, metrics: this.getMetrics() };
  }

  /**
   * Get database metrics
   */
  public getMetrics() {
    const poolMetrics: Record<string, any> = {};
    
    for (const [userType, pool] of this.pools) {
      poolMetrics[userType] = {
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      };
    }

    return {
      ...this.metrics,
      pools: poolMetrics,
      poolCount: this.pools.size,
    };
  }

  /**
   * Close all database connections
   */
  public async destroy(): Promise<void> {
    console.log('🔄 Closing database connection pools...');

    const closePromises = Array.from(this.pools.values()).map(pool => pool.end());
    await Promise.all(closePromises);

    this.pools.clear();
    this.isInitialized = false;

    console.log('✅ Database service shut down successfully');
  }

  /**
   * Check if service is ready
   */
  public isReady(): boolean {
    return this.isInitialized && this.pools.size > 0;
  }
}

// Export singleton instance
export const databaseService = new DatabaseService();
export default databaseService;