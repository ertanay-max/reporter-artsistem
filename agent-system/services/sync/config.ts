import { SyncConfig } from './types';

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  erp: {
    baseUrl: process.env.API_BASE_URL || process.env.ERP_API_URL || 'http://10.12.15.4:8098',
    timeout: 30000, // 30 seconds
    retryAttempts: 3,
    retryDelay: 1000, // 1 second
    username: process.env.API_USERNAME || 'apiuser_local',
    password: process.env.API_PASSWORD || 'x6TZluUgNl3zlMyt',
    rateLimit: {
      requests: 10, // requests per window
      windowMs: 1000, // 1 second window
    },
  },
  chunks: {
    defaultSize: 1000,
    maxSize: 5000,
    sizes: {
      stoklar: 2000,    // Stok verileri genellikle daha az
      cariler: 1500,    // Cari veriler orta boyut
      alislar: 1000,    // Alış verileri büyük olabilir
      satislar: 1000,   // Satış verileri büyük olabilir
      envanter: 1500,   // Envanter verileri orta boyut
    },
  },
  database: {
    batchSize: 500,
    transactionTimeout: 60000, // 1 minute
    connectionPool: {
      min: 2,
      max: 10,
    },
  },
  monitoring: {
    progressUpdateInterval: 5000, // 5 seconds
    metricsRetentionDays: 30,
  },
};

export const API_ENDPOINTS = {
  stoklar: '/api/stok/get-aktif-stoklar',
  cariler: '/api/cari/get-aktif-cariler',
  alislar: '/api/satis-alis-envanter/get-alislar?beginDate=01.01.2024',
  satislar: '/api/satis-alis-envanter/get-satislar?beginDate=01.01.2024',
  envanter: '/api/satis-alis-envanter/get-envanter',
} as const;

export const DATABASE_TABLES = {
  stoklar: 'raw_stoklar',
  cariler: 'raw_cariler',
  alislar: 'raw_alislar',
  satislar: 'raw_satislar',
  envanter: 'raw_envanter',
  syncLog: 'api_sync_log',
  syncMetrics: 'sync_metrics',
  syncErrors: 'sync_errors',
} as const;

export const BUSINESS_RULES = {
  turkish: {
    vknLength: 10,
    tcknLength: 11,
    supportedCurrencies: ['TL', 'USD', 'EUR'],
    kdvRates: [0, 1, 8, 18, 20], // Common Turkish VAT rates
    maxDecimalPlaces: 4,
  },
  validation: {
    requiredFields: {
      stoklar: ['sto_kod', 'sto_isim'],
      cariler: ['cari_kod', 'cari_unvan'],
      alislar: ['seri', 'sira', 'tarih', 'cari_kod', 'stok_kod', 'miktar'],
      satislar: ['seri', 'fat_no', 'tarih', 'cari_kodu', 'stok_kodu', 'miktar'],
      envanter: ['stok_kodu'],
    },
    maxLengths: {
      kodu: 50,
      adi: 255,
      aciklama: 1000,
      vkn: 10,
      tckn: 11,
    },
  },
  performance: {
    slowQueryThreshold: 5000, // 5 seconds
    maxMemoryUsage: 500 * 1024 * 1024, // 500 MB
    maxConcurrentChunks: 3,
  },
};

export const ERROR_CODES = {
  API_TIMEOUT: 'API_TIMEOUT',
  API_RATE_LIMIT: 'API_RATE_LIMIT',
  API_UNAUTHORIZED: 'API_UNAUTHORIZED',
  API_NOT_FOUND: 'API_NOT_FOUND',
  API_SERVER_ERROR: 'API_SERVER_ERROR',
  DATABASE_CONNECTION: 'DATABASE_CONNECTION',
  DATABASE_CONSTRAINT: 'DATABASE_CONSTRAINT',
  DATABASE_TIMEOUT: 'DATABASE_TIMEOUT',
  VALIDATION_REQUIRED_FIELD: 'VALIDATION_REQUIRED_FIELD',
  VALIDATION_INVALID_FORMAT: 'VALIDATION_INVALID_FORMAT',
  VALIDATION_BUSINESS_RULE: 'VALIDATION_BUSINESS_RULE',
  MEMORY_LIMIT_EXCEEDED: 'MEMORY_LIMIT_EXCEEDED',
  CHUNK_PROCESSING_FAILED: 'CHUNK_PROCESSING_FAILED',
  SYNC_CANCELLED: 'SYNC_CANCELLED',
  SYNC_ALREADY_RUNNING: 'SYNC_ALREADY_RUNNING',
} as const;

export function getConfigForEnvironment(): SyncConfig {
  const env = process.env.NODE_ENV || 'development';
  
  const envConfig: Partial<SyncConfig> = {};
  
  if (env === 'production') {
    envConfig.chunks = {
      ...DEFAULT_SYNC_CONFIG.chunks,
      defaultSize: 2000, // Larger chunks in production
      sizes: {
        stoklar: 3000,
        cariler: 2500,
        alislar: 1500,
        satislar: 1500,
        envanter: 2000,
      },
    };
    envConfig.database = {
      ...DEFAULT_SYNC_CONFIG.database,
      batchSize: 1000,
      connectionPool: {
        min: 5,
        max: 20,
      },
    };
  } else if (env === 'test') {
    envConfig.chunks = {
      ...DEFAULT_SYNC_CONFIG.chunks,
      defaultSize: 100, // Smaller chunks for testing
      sizes: {
        stoklar: 100,
        cariler: 100,
        alislar: 50,
        satislar: 50,
        envanter: 100,
      },
    };
    envConfig.erp = {
      ...DEFAULT_SYNC_CONFIG.erp,
      timeout: 5000,
      retryAttempts: 1,
    };
  }
  
  return {
    ...DEFAULT_SYNC_CONFIG,
    ...envConfig,
  };
}

export function validateConfig(config: SyncConfig): void {
  if (!config.erp.baseUrl) {
    throw new Error('ERP base URL is required');
  }
  
  if (config.chunks.defaultSize <= 0 || config.chunks.defaultSize > config.chunks.maxSize) {
    throw new Error('Invalid chunk size configuration');
  }
  
  if (config.database.batchSize <= 0) {
    throw new Error('Database batch size must be positive');
  }
  
  if (config.erp.retryAttempts < 0 || config.erp.retryAttempts > 10) {
    throw new Error('Retry attempts must be between 0 and 10');
  }
}