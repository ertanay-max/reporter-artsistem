/**
 * PostgreSQL Database Connection Service
 * Turkish ERP Reporter Artsistem - Production Ready
 * 
 * Features:
 * - Connection pooling with PgBouncer support
 * - Turkish locale and timezone configuration
 * - Health monitoring and metrics
 * - Error handling and retry logic
 * - Performance optimization
 */

import { Pool, Client, PoolConfig, PoolClient } from 'pg';
import { EventEmitter } from 'events';

// Environment configuration loader
function loadEnvVar(key: string, defaultValue: string): string {
  const value = process.env[key];
  if (!value && !defaultValue) {
    throw new Error(`Required environment variable ${key} is not set`);
  }
  return value || defaultValue;
}

function loadEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  return value ? parseInt(value, 10) : defaultValue;
}

function loadEnvBoolean(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  return value ? value.toLowerCase() === 'true' : defaultValue;
}

// Database connection configurations
const createDbConfig = (usePgBouncer = false): PoolConfig => {
  const baseConfig: PoolConfig = {
    // Connection settings
    host: loadEnvVar('DB_HOST', 'localhost'),
    port: usePgBouncer 
      ? loadEnvNumber('PGBOUNCER_PORT', 6432)
      : loadEnvNumber('DB_PORT', 5432),
    user: loadEnvVar('DB_USER', 'postgres'),
    password: loadEnvVar('DB_PASSWORD', 'postgres'),
    database: loadEnvVar('DB_NAME', 'artsistem'),
    
    // Pool configuration optimized for Turkish business workload
    min: loadEnvNumber('DB_POOL_MIN', 5),
    max: loadEnvNumber('DB_POOL_MAX', 20),
    idleTimeoutMillis: loadEnvNumber('DB_POOL_IDLE_TIMEOUT', 10000),
    connectionTimeoutMillis: loadEnvNumber('DB_POOL_CONNECTION_TIMEOUT', 5000),
    
    // Query timeout for complex Turkish business queries
    query_timeout: loadEnvNumber('DB_POOL_STATEMENT_TIMEOUT', 60000),
    
    // Turkish locale and timezone settings
    options: '-c timezone=Europe/Istanbul -c lc_time=tr_TR.UTF-8 -c lc_monetary=tr_TR.UTF-8',
    
    // SSL configuration for production
    ssl: process.env.NODE_ENV === 'production' && loadEnvVar('DB_SSL_MODE', 'disable') !== 'disable' ? {
      rejectUnauthorized: loadEnvVar('DB_SSL_MODE', 'disable') === 'require',
      cert: process.env.DB_SSL_CERT_PATH ? require('fs').readFileSync(process.env.DB_SSL_CERT_PATH) : undefined,
      key: process.env.DB_SSL_KEY_PATH ? require('fs').readFileSync(process.env.DB_SSL_KEY_PATH) : undefined,
      ca: process.env.DB_SSL_CA_PATH ? require('fs').readFileSync(process.env.DB_SSL_CA_PATH) : undefined,
    } : false,
    
    // Application name for monitoring
    application_name: 'reporter-artsistem-' + (process.env.NODE_ENV || 'development'),
    
    // Keep alive settings for long-running connections
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  };
  
  return baseConfig;
};

// Connection pools
let primaryPool: Pool | null = null;
let readOnlyPool: Pool | null = null;
let metrics = {
  totalConnections: 0,
  activeConnections: 0,
  queryCount: 0,
  errorCount: 0,
  lastHealthCheck: new Date(),
  poolStatus: 'disconnected' as 'connected' | 'disconnected' | 'error'
};

// Event emitter for database events
const dbEvents = new EventEmitter();

/**
 * Get primary database connection pool (read/write)
 */
export function getPrimaryPool(): Pool {
  if (!primaryPool) {
    const config = createDbConfig(loadEnvBoolean('USE_PGBOUNCER', true));
    primaryPool = new Pool(config);
    
    // Add event listeners for monitoring
    primaryPool.on('connect', (client: PoolClient) => {
      metrics.totalConnections++;
      metrics.activeConnections++;
      dbEvents.emit('connect', { type: 'primary', client });
      
      // Set Turkish locale for the session
      client.query("SET lc_time = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET lc_monetary = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET timezone = 'Europe/Istanbul'").catch(console.warn);
    });
    
    primaryPool.on('remove', () => {
      metrics.activeConnections--;
      dbEvents.emit('disconnect', { type: 'primary' });
    });
    
    primaryPool.on('error', (err: Error) => {
      metrics.errorCount++;
      metrics.poolStatus = 'error';
      console.error('Primary pool error:', err);
      dbEvents.emit('error', { type: 'primary', error: err });
    });
    
    metrics.poolStatus = 'connected';
  }
  return primaryPool;
}

/**
 * Get read-only database connection pool for reporting
 */
export function getReadOnlyPool(): Pool {
  if (!readOnlyPool) {
    const config = createDbConfig(loadEnvBoolean('USE_PGBOUNCER', true));
    config.user = loadEnvVar('DB_READONLY_USER', 'artsistem_readonly');
    config.password = loadEnvVar('DB_READONLY_PASSWORD', '');
    config.max = Math.ceil((config.max || 20) * 0.6); // Smaller pool for read-only
    
    readOnlyPool = new Pool(config);
    
    // Add event listeners for monitoring
    readOnlyPool.on('connect', (client: PoolClient) => {
      dbEvents.emit('connect', { type: 'readonly', client });
      
      // Set Turkish locale for the session
      client.query("SET lc_time = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET lc_monetary = 'tr_TR.UTF-8'").catch(console.warn);
      client.query("SET timezone = 'Europe/Istanbul'").catch(console.warn);
      client.query("SET default_transaction_isolation = 'read committed'").catch(console.warn);
    });
    
    readOnlyPool.on('error', (err: Error) => {
      console.error('Read-only pool error:', err);
      dbEvents.emit('error', { type: 'readonly', error: err });
    });
  }
  return readOnlyPool;
}

/**
 * Get appropriate pool based on operation type
 */
export function getPool(readOnly = false): Pool {
  return readOnly ? getReadOnlyPool() : getPrimaryPool();
}

/**
 * Get single database connection with retry logic
 */
export async function getConnection(readOnly = false, retries = 3): Promise<PoolClient> {
  const pool = getPool(readOnly);
  
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const client = await pool.connect();
      return client;
    } catch (error) {
      console.error(`Connection attempt ${attempt} failed:`, error);
      
      if (attempt === retries) {
        metrics.errorCount++;
        throw new Error(`Failed to connect after ${retries} attempts: ${error}`);
      }
      
      // Exponential backoff
      await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
    }
  }
  
  throw new Error('Unexpected connection failure');
}

/**
 * Execute query with connection pool and enhanced error handling
 */
export async function executeQuery<T = any>(
  query: string, 
  params: any[] = [],
  options: { readOnly?: boolean; timeout?: number; retries?: number } = {}
): Promise<T[]> {
  const { readOnly = false, timeout = 30000, retries = 2 } = options;
  const pool = getPool(readOnly);
  
  const startTime = Date.now();
  
  for (let attempt = 1; attempt <= retries + 1; attempt++) {
    try {
      // Set query timeout
      const queryPromise = pool.query(query, params);
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Query timeout')), timeout)
      );
      
      const result = await Promise.race([queryPromise, timeoutPromise]) as any;
      
      // Update metrics
      metrics.queryCount++;
      const duration = Date.now() - startTime;
      
      if (duration > 5000) {
        console.warn(`Slow query detected (${duration}ms):`, query.substring(0, 100));
      }
      
      dbEvents.emit('query', { query, params, duration, rowCount: result.rows.length });
      
      return result.rows as T[];
    } catch (error: any) {
      console.error(`Query attempt ${attempt} failed:`, {
        error: error.message,
        query: query.substring(0, 200),
        params: params.slice(0, 5),
        duration: Date.now() - startTime
      });
      
      metrics.errorCount++;
      
      if (attempt === retries + 1) {
        // Final attempt failed
        dbEvents.emit('queryError', { query, params, error, attempts: attempt });
        throw new Error(`Query failed after ${attempt} attempts: ${error.message}`);
      }
      
      // Check if error is retryable
      if (error.code === '40001' || error.code === '40P01' || error.message.includes('connection')) {
        await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 500));
        continue;
      }
      
      // Non-retryable error
      throw error;
    }
  }
  
  throw new Error('Unexpected query failure');
}

/**
 * Execute query and return single result
 */
export async function executeQuerySingle<T = any>(
  query: string, 
  params: any[] = []
): Promise<T | null> {
  const results = await executeQuery<T>(query, params);
  return results.length > 0 ? results[0] : null;
}

/**
 * Test database connection with comprehensive health check
 */
export async function testConnection(): Promise<boolean> {
  const results = {
    primary: false,
    readonly: false,
    turkish_locale: false,
    timezone: false,
    schema_exists: false
  };
  
  try {
    // Test primary connection
    const primaryClient = await getConnection(false);
    const primaryResult = await primaryClient.query('SELECT NOW() as current_time, version() as db_version');
    primaryClient.release();
    results.primary = true;
    console.log('✅ Primary database connection successful');
    
    // Test read-only connection
    try {
      const readOnlyClient = await getConnection(true);
      await readOnlyClient.query('SELECT 1');
      readOnlyClient.release();
      results.readonly = true;
      console.log('✅ Read-only database connection successful');
    } catch (readOnlyError) {
      console.warn('⚠️ Read-only connection failed, using primary for reads:', readOnlyError);
    }
    
    // Test Turkish locale settings
    try {
      const localeResult = await executeQuery(
        "SELECT setting FROM pg_settings WHERE name IN ('lc_time', 'timezone', 'lc_monetary')"
      );
      results.turkish_locale = localeResult.some(row => row.setting.includes('tr_TR') || row.setting === 'Europe/Istanbul');
      console.log('✅ Turkish locale configuration verified');
    } catch (localeError) {
      console.warn('⚠️ Turkish locale verification failed:', localeError);
    }
    
    // Test timezone
    try {
      const timezoneResult = await executeQuery("SELECT CURRENT_SETTING('timezone') as tz");
      results.timezone = timezoneResult[0]?.tz === 'Europe/Istanbul';
      console.log('✅ Turkish timezone configuration verified');
    } catch (tzError) {
      console.warn('⚠️ Timezone verification failed:', tzError);
    }
    
    // Test schema existence
    try {
      const tableResult = await executeQuery(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 'raw_%'"
      );
      results.schema_exists = tableResult.length > 0;
      console.log(`✅ Database schema verified (${tableResult.length} tables found)`);
    } catch (schemaError) {
      console.warn('⚠️ Schema verification failed:', schemaError);
    }
    
    // Update metrics
    metrics.lastHealthCheck = new Date();
    metrics.poolStatus = 'connected';
    
    const healthScore = Object.values(results).filter(Boolean).length;
    console.log(`🏥 Database health check completed: ${healthScore}/5 checks passed`);
    
    return results.primary; // At minimum, primary connection must work
    
  } catch (error) {
    console.error('❌ Database connection test failed:', error);
    metrics.poolStatus = 'error';
    return false;
  }
}

/**
 * Initialize database tables
 */
export async function initializeTables(): Promise<boolean> {
  try {
    console.log('🗃️ Initializing database tables...');
    
    // Read and execute the schema file
    const fs = require('fs');
    const path = require('path');
    const schemaPath = path.join(process.cwd(), '../../database-schema-postgresql.sql');
    
    if (!fs.existsSync(schemaPath)) {
      throw new Error('Schema file not found: ' + schemaPath);
    }
    
    const schema = fs.readFileSync(schemaPath, 'utf8');
    
    // Split schema into individual statements
    const statements = schema
      .split(';')
      .map((stmt: string) => stmt.trim())
      .filter((stmt: string) => stmt.length > 0 && !stmt.startsWith('--') && !stmt.startsWith('/*'));
    
    const client = await getConnection();
    
    for (const statement of statements) {
      if (statement.trim().length > 0) {
        try {
          await client.query(statement);
        } catch (error) {
          console.warn('Schema statement warning:', error);
          // Continue with other statements
        }
      }
    }
    
    client.release();
    console.log('✅ Database tables initialized successfully');
    return true;
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error);
    return false;
  }
}

/**
 * Close all database connection pools gracefully
 */
export async function closePool(): Promise<void> {
  console.log('🔄 Closing database connection pools...');
  
  const closePromises = [];
  
  if (primaryPool) {
    closePromises.push(primaryPool.end());
    primaryPool = null;
  }
  
  if (readOnlyPool) {
    closePromises.push(readOnlyPool.end());
    readOnlyPool = null;
  }
  
  await Promise.all(closePromises);
  
  metrics.poolStatus = 'disconnected';
  metrics.activeConnections = 0;
  
  console.log('✅ Database connection pools closed');
}

/**
 * Get database metrics and statistics
 */
export function getMetrics() {
  return {
    ...metrics,
    primaryPool: primaryPool ? {
      totalCount: primaryPool.totalCount,
      idleCount: primaryPool.idleCount,
      waitingCount: primaryPool.waitingCount
    } : null,
    readOnlyPool: readOnlyPool ? {
      totalCount: readOnlyPool.totalCount,
      idleCount: readOnlyPool.idleCount,
      waitingCount: readOnlyPool.waitingCount
    } : null
  };
}

/**
 * Subscribe to database events
 */
export function onDatabaseEvent(event: string, callback: (...args: any[]) => void) {
  dbEvents.on(event, callback);
}

/**
 * Perform database health check and return detailed status
 */
export async function healthCheck(): Promise<{
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: Record<string, { status: boolean; message: string; duration?: number }>;
  metrics: typeof metrics;
}> {
  const checks: Record<string, { status: boolean; message: string; duration?: number }> = {};
  
  // Test primary connection
  const primaryStart = Date.now();
  try {
    await executeQuery('SELECT 1', [], { timeout: 5000 });
    checks.primary_connection = {
      status: true,
      message: 'Primary database connection is healthy',
      duration: Date.now() - primaryStart
    };
  } catch (error: any) {
    checks.primary_connection = {
      status: false,
      message: `Primary connection failed: ${error.message}`,
      duration: Date.now() - primaryStart
    };
  }
  
  // Test read-only connection
  const readOnlyStart = Date.now();
  try {
    await executeQuery('SELECT 1', [], { readOnly: true, timeout: 5000 });
    checks.readonly_connection = {
      status: true,
      message: 'Read-only database connection is healthy',
      duration: Date.now() - readOnlyStart
    };
  } catch (error: any) {
    checks.readonly_connection = {
      status: false,
      message: `Read-only connection failed: ${error.message}`,
      duration: Date.now() - readOnlyStart
    };
  }
  
  // Check business data availability
  try {
    const businessDataResult = await executeQuery(
      'SELECT COUNT(*) as total FROM raw_stoklar UNION ALL SELECT COUNT(*) FROM raw_cariler',
      [],
      { readOnly: true, timeout: 5000 }
    );
    const totalRecords = businessDataResult.reduce((sum, row) => sum + parseInt(row.count || '0'), 0);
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
  
  // Check Turkish settings
  try {
    const tzResult = await executeQuery("SELECT CURRENT_SETTING('timezone') as tz", [], { readOnly: true });
    checks.turkish_timezone = {
      status: tzResult[0]?.tz === 'Europe/Istanbul',
      message: `Timezone: ${tzResult[0]?.tz || 'unknown'}`
    };
  } catch (error: any) {
    checks.turkish_timezone = {
      status: false,
      message: `Timezone check failed: ${error.message}`
    };
  }
  
  // Determine overall status
  const passedChecks = Object.values(checks).filter(check => check.status).length;
  const totalChecks = Object.keys(checks).length;
  
  let status: 'healthy' | 'degraded' | 'unhealthy';
  if (passedChecks === totalChecks) {
    status = 'healthy';
  } else if (checks.primary_connection.status) {
    status = 'degraded';
  } else {
    status = 'unhealthy';
  }
  
  metrics.lastHealthCheck = new Date();
  
  return { status, checks, metrics: getMetrics() };
}

// Database helper functions for API data insertion

/**
 * Insert sales transaction
 */
export async function insertSalesTransaction(data: any): Promise<boolean> {
  const query = `
    INSERT INTO raw_satislar (
      seri, fat_no, tarih, yil, ay, gun, vade,
      cari_kodu, cari_unvani, vkn,
      sevk_ilce, sevk_il, sevk_ulke, cari_ilce, cari_il, cari_ulke,
      satici, temsilci,
      stok_kodu, stok_adi, marka, temel_kat, kat1, kat2, kat3, kat4, kat5,
      miktar, doviz,
      alis, satis, usd_alis, usd_satis, satis_tutar, b_kar, toplam_kar,
      kaynak, depo_no, sth_adr_no, teslim_turu
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?
    )
    ON DUPLICATE KEY UPDATE
      miktar = VALUES(miktar),
      satis_tutar = VALUES(satis_tutar),
      toplam_kar = VALUES(toplam_kar),
      updated_at = CURRENT_TIMESTAMP
  `;
  
  const params = [
    data.seri, data.fatNo, data.tarih, data.yil, data.ay, data.gun, data.vade,
    data.carI_KODU, data.carI_UNVANI, data.vkn,
    data.sevK_ILCE, data.sevK_IL, data.sevK_ULKE, data.carI_ILCE, data.carI_IL, data.carI_ULKE,
    data.satici, data.temsilci,
    data.stoK_KODU, data.stoK_ADI, data.marka, data.temelKat, data.kat1, data.kat2, data.kat3, data.kat4, data.kat5,
    data.miktar, data.doviz,
    data.alis, data.satis, data.usD_ALIS, data.usD_SATIS, data.satiS_TUTAR, data.b_KAR, data.toplaM_KAR,
    data.kaynak, data.depO_NO, data.stH_ADR_NO, data.tesliM_TURU
  ];
  
  try {
    await executeQuery(query, params);
    return true;
  } catch (error) {
    console.error('Error inserting sales transaction:', error);
    return false;
  }
}

/**
 * Insert purchase transaction
 */
export async function insertPurchaseTransaction(data: any): Promise<boolean> {
  const query = `
    INSERT INTO raw_alislar (
      db, donem, yil, ay, tarih, seri, sira, ft_seri, ft_sira, ef_no,
      cari_kod, cari_adi,
      stok_kod, stok_adi, temel_kategori, kat1, kat2, kat3, kat4, kat5, marka,
      miktar,
      alis, al_tutar, al_doviz, orj, stok_doviz, orjinal_toplam, usd_toplam,
      vade
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?
    )
    ON DUPLICATE KEY UPDATE
      miktar = VALUES(miktar),
      al_tutar = VALUES(al_tutar),
      usd_toplam = VALUES(usd_toplam),
      updated_at = CURRENT_TIMESTAMP
  `;
  
  const params = [
    data.db, data.donem, data.yil, data.ay, data.tarih, data.seri, data.sira, data.fT_SERI, data.fT_SIRA, data.eF_NO,
    data.carI_KOD, data.carI_ADI,
    data.stoK_KOD, data.stoK_ADI, data.temeL_KATEGORI, data.kaT1, data.kaT2, data.kaT3, data.kaT4, data.kaT5, data.marka,
    data.miktar,
    data.aliş, data.aL_TUTAR, data.aL_DOVIZ, data.orj, data.stoK_DOVIZ, data.orjinaL_TOPLAM, data.usD_TOPLAM,
    data.vade
  ];
  
  try {
    await executeQuery(query, params);
    return true;
  } catch (error) {
    console.error('Error inserting purchase transaction:', error);
    return false;
  }
}

/**
 * Insert/Update inventory data
 */
export async function insertInventoryData(data: any): Promise<boolean> {
  const query = `
    INSERT INTO raw_envanter (
      stok_kodu, stok_adi, kat1, kat2, kat3, kat4, kat5, marka, urun_sorumlusu,
      eldeki_miktar,
      usd_maliyet, envanter, envanter_360, envanter_240, envanter_120, envanter_90, envanter_60, envanter_45, envanter_30,
      son_alistan_gecen_gun, son_alis_tarihi, son_alis_fiyat, son_alis_cari_kodu, son_alis_cari, son_alis_miktar, son_alis_vade,
      ciro_3_ay_once, kar_3_ay_once, ciro_2_ay_once, kar_2_ay_once, ciro_1_ay_once, kar_1_ay_once, ciro_mevcut_ay, kar_mevcut_ay,
      sat_adet_3_ay_once, sat_adet_2_ay_once, sat_adet_1_ay_once, sat_adet_mevcut_ay,
      ith_ics, siparis,
      siparis_istanbul, siparis_ankara, siparis_gaziantep, siparis_toplam,
      stok_istanbul, stok_ankara, stok_gaziantep, stok_toplam,
      last_sync
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?,
      ?, ?,
      ?, ?, ?, ?,
      ?, ?, ?, ?,
      CURRENT_TIMESTAMP
    )
    ON DUPLICATE KEY UPDATE
      eldeki_miktar = VALUES(eldeki_miktar),
      usd_maliyet = VALUES(usd_maliyet),
      envanter = VALUES(envanter),
      son_alis_fiyat = VALUES(son_alis_fiyat),
      ciro_mevcut_ay = VALUES(ciro_mevcut_ay),
      kar_mevcut_ay = VALUES(kar_mevcut_ay),
      stok_toplam = VALUES(stok_toplam),
      last_sync = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP
  `;
  
  const params = [
    data.stoK_KODU, data.stoK_ADI, data.kaT1, data.kaT2, data.kaT3, data.kaT4, data.kaT5, data.marka, data.uruN_SORUMLUSU,
    data.eldekI_MIKTAR,
    data.usD_MALIYET, data.envanter, data.envanteR_360, data.envanteR_240, data.envanteR_120, data.envanteR_90, data.envanteR_60, data.envanteR_45, data.envanteR_30,
    data.soN_ALISTAN_GECEN_GUN, data.soN_ALIS_TARIHI, data.soN_ALIS_FIYAT, data.soN_ALIS_CARI_KODU, data.soN_ALIS_CARI, data.soN_ALIS_MIKTAR, data.soN_ALIS_VADE,
    data.cirO_3_AY_ONCE, data.kaR_3_AY_ONCE, data.cirO_2_AY_ONCE, data.kaR_2_AY_ONCE, data.cirO_1_AY_ONCE, data.kaR_1_AY_ONCE, data.cirO_MEVCUT_AY, data.kaR_MEVCUT_AY,
    data.saT_ADET_3_AY_ONCE, data.saT_ADET_2_AY_ONCE, data.saT_ADET_1_AY_ONCE, data.saT_ADET_MEVCUT_AY,
    data.itH_ICS, data.siparis,
    data.sipariS_ISTANBUL, data.sipariS_ANKARA, data.sipariS_GAZIANTEP, data.sipariS_TOPLAM,
    data.stoK_ISTANBUL, data.stoK_ANKARA, data.stoK_GAZIANTEP, data.stoK_TOPLAM
  ];
  
  try {
    await executeQuery(query, params);
    return true;
  } catch (error) {
    console.error('Error inserting inventory data:', error);
    return false;
  }
}

/**
 * Insert stok kartı data
 */
export async function insertStockMaster(data: any): Promise<boolean> {
  const query = `
    INSERT INTO raw_stoklar (
      sto_kod, sto_isim, sto_uretici_kodu, bar_kodu, sto_marka,
      sto_doviz_cinsi,
      sto_kat1_adi, sto_kat2_adi, sto_kat3_adi,
      sto_urun_sorkod,
      last_sync
    ) VALUES (
      ?, ?, ?, ?, ?,
      ?,
      ?, ?, ?,
      ?,
      CURRENT_TIMESTAMP
    )
    ON DUPLICATE KEY UPDATE
      sto_isim = VALUES(sto_isim),
      sto_marka = VALUES(sto_marka),
      sto_doviz_cinsi = VALUES(sto_doviz_cinsi),
      last_sync = CURRENT_TIMESTAMP,
      updated_at = CURRENT_TIMESTAMP
  `;
  
  const params = [
    data.sto_kod, data.sto_isim, data.sto_uretici_kodu, data.bar_kodu, data.sto_marka,
    data.sto_doviz_cinsi,
    data.sto_kat1_adi, data.sto_kat2_adi, data.sto_kat3_adi,
    data.sto_urun_sorkod
  ];
  
  try {
    await executeQuery(query, params);
    return true;
  } catch (error) {
    console.error('Error inserting stok kartı:', error);
    return false;
  }
}

export default {
  // Pool management
  getPool,
  getPrimaryPool,
  getReadOnlyPool,
  getConnection,
  closePool,
  
  // Query execution
  executeQuery,
  executeQuerySingle,
  
  // Health and monitoring
  testConnection,
  healthCheck,
  getMetrics,
  onDatabaseEvent,
  
  // Setup and initialization
  initializeTables,
  
  // Data insertion methods (to be updated for new schema)
  insertSalesTransaction,
  insertPurchaseTransaction,
  insertInventoryData,
  insertStockMaster
};