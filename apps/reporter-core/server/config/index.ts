/**
 * Configuration Manager
 * Turkish Business Reporter System
 */

import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

// Validate required environment variables
const requiredEnvVars = [
  'DB_HOST',
  'DB_PORT',
  'DB_USER',
  'DB_NAME',
  'JWT_SECRET'
];

const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);
if (missingEnvVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
}

// Server configuration
export const serverConfig = {
  port: parseInt(process.env.SERVER_PORT || '3002'),
  env: process.env.NODE_ENV || 'development',
  logLevel: process.env.LOG_LEVEL || 'info',
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production'
};

// Database configuration
export const databaseConfig = {
  host: process.env.DB_HOST!,
  port: parseInt(process.env.DB_PORT!),
  user: process.env.DB_USER!,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME!,
  max: parseInt(process.env.DB_MAX_CONNECTIONS || '10'),
  idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
  connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '2000'),
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
};

// Authentication configuration
export const authConfig = {
  jwtSecret: process.env.JWT_SECRET!,
  jwtExpire: process.env.JWT_EXPIRE || '24h',
  jwtRefreshExpire: process.env.JWT_REFRESH_EXPIRE || '7d',
  apiKeySecret: process.env.API_KEY_SECRET || 'default-api-secret',
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12')
};

// Turkish business configuration
export const businessConfig = {
  timezone: process.env.BUSINESS_TIMEZONE || 'Europe/Istanbul',
  locale: process.env.BUSINESS_LOCALE || 'tr-TR',
  currency: process.env.BUSINESS_CURRENCY || 'TRY',
  kdvRates: process.env.KDV_RATES?.split(',').map(rate => parseInt(rate)) || [1, 8, 18, 20],
  defaultKdvRate: parseInt(process.env.DEFAULT_KDV_RATE || '20'),
  taxOffice: {
    apiUrl: process.env.TAX_OFFICE_API_URL || 'https://efatura.gib.gov.tr',
    username: process.env.TAX_OFFICE_USERNAME || '',
    password: process.env.TAX_OFFICE_PASSWORD || '',
    environment: process.env.TAX_OFFICE_ENVIRONMENT || 'test'
  }
};

// Rate limiting configuration
export const rateLimitConfig = {
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  skipSuccessfulRequests: process.env.RATE_LIMIT_SKIP_SUCCESS_REQUESTS === 'true'
};

// CORS configuration
export const corsConfig = {
  origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000', 'http://localhost:3001'],
  credentials: process.env.CORS_CREDENTIALS === 'true'
};

// File upload configuration
export const uploadConfig = {
  maxSize: parseInt(process.env.UPLOAD_MAX_SIZE || '10485760'), // 10MB
  allowedTypes: process.env.UPLOAD_ALLOWED_TYPES?.split(',') || [
    'image/jpeg',
    'image/png',
    'application/pdf',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ],
  destination: process.env.UPLOAD_DEST || './uploads'
};

// Email configuration
export const emailConfig = {
  smtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || ''
    }
  },
  from: process.env.EMAIL_FROM || 'noreply@artsistem.com'
};

// External integrations configuration
export const integrationsConfig = {
  erp: {
    apiUrl: process.env.ERP_API_URL || '',
    apiKey: process.env.ERP_API_KEY || '',
    syncInterval: parseInt(process.env.ERP_SYNC_INTERVAL || '300000') // 5 minutes
  },
  bank: {
    apiUrl: process.env.BANK_API_URL || '',
    apiKey: process.env.BANK_API_KEY || ''
  },
  currency: {
    apiUrl: process.env.CURRENCY_API_URL || 'https://api.exchangerate-api.com/v4/latest',
    apiKey: process.env.CURRENCY_API_KEY || ''
  }
};

// Cache configuration (Redis)
export const cacheConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || '',
  db: parseInt(process.env.REDIS_DB || '0'),
  ttl: parseInt(process.env.CACHE_TTL || '3600') // 1 hour
};

// Monitoring configuration
export const monitoringConfig = {
  enabled: process.env.ENABLE_METRICS === 'true',
  port: parseInt(process.env.METRICS_PORT || '9090'),
  sentryDsn: process.env.SENTRY_DSN || '',
  newRelicLicense: process.env.NEW_RELIC_LICENSE_KEY || ''
};

// Backup configuration
export const backupConfig = {
  enabled: process.env.BACKUP_ENABLED === 'true',
  schedule: process.env.BACKUP_SCHEDULE || '0 2 * * *', // Daily at 2 AM
  retentionDays: parseInt(process.env.BACKUP_RETENTION_DAYS || '30'),
  s3: {
    bucket: process.env.BACKUP_S3_BUCKET || '',
    region: process.env.BACKUP_S3_REGION || 'eu-west-1'
  }
};

// Development configuration
export const devConfig = {
  debugSql: process.env.DEBUG_SQL === 'true',
  mockExternalApis: process.env.MOCK_EXTERNAL_APIS === 'true',
  disableAuth: process.env.DISABLE_AUTH === 'true'
};

// Export all configurations
export const config = {
  server: serverConfig,
  database: databaseConfig,
  auth: authConfig,
  business: businessConfig,
  rateLimit: rateLimitConfig,
  cors: corsConfig,
  upload: uploadConfig,
  email: emailConfig,
  integrations: integrationsConfig,
  cache: cacheConfig,
  monitoring: monitoringConfig,
  backup: backupConfig,
  dev: devConfig
};

export default config;