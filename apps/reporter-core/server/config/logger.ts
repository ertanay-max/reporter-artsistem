/**
 * Winston Logger Configuration
 * Turkish Business Reporter System
 */

import winston from 'winston';
import moment from 'moment-timezone';
import path from 'path';

// Custom timestamp format for Turkish timezone
const turkishTimestamp = () => {
  return moment().tz('Europe/Istanbul').format('YYYY-MM-DD HH:mm:ss.SSS');
};

// Custom format for log messages
const customFormat = winston.format.combine(
  winston.format.timestamp({ format: turkishTimestamp }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ level, message, timestamp, stack, ...meta }) => {
    let log = `${timestamp} [${level.toUpperCase()}]: ${message}`;
    
    // Add stack trace for errors
    if (stack) {
      log += `\n${stack}`;
    }
    
    // Add metadata if present
    if (Object.keys(meta).length > 0) {
      log += `\n${JSON.stringify(meta, null, 2)}`;
    }
    
    return log;
  })
);

// Development format with colors
const developmentFormat = winston.format.combine(
  winston.format.colorize(),
  customFormat
);

// Production format without colors
const productionFormat = winston.format.combine(
  customFormat
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: process.env.NODE_ENV === 'production' ? productionFormat : developmentFormat,
  defaultMeta: {
    service: 'reporter-artsistem-api',
    timezone: 'Europe/Istanbul'
  },
  transports: []
});

// Console transport for all environments
logger.add(new winston.transports.Console({
  handleExceptions: true,
  handleRejections: true
}));

// File transports for production
if (process.env.NODE_ENV === 'production') {
  // Ensure logs directory exists
  const logsDir = path.join(process.cwd(), 'logs');
  
  // All logs
  logger.add(new winston.transports.File({
    filename: path.join(logsDir, 'app.log'),
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    tailable: true,
    handleExceptions: true,
    handleRejections: true
  }));
  
  // Error logs only
  logger.add(new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    tailable: true,
    handleExceptions: true,
    handleRejections: true
  }));
  
  // Business logs for audit trail
  logger.add(new winston.transports.File({
    filename: path.join(logsDir, 'business.log'),
    level: 'info',
    maxsize: 10485760, // 10MB
    maxFiles: 10,
    tailable: true,
    format: winston.format.combine(
      winston.format.timestamp({ format: turkishTimestamp }),
      winston.format.json()
    )
  }));
}

// Business-specific logging functions
export const logBusinessOperation = (operation: string, data: any, userId?: string) => {
  logger.info('Business Operation', {
    operation,
    userId,
    data: JSON.stringify(data),
    timestamp: turkishTimestamp(),
    type: 'business'
  });
};

export const logSecurityEvent = (event: string, details: any, ip?: string, userId?: string) => {
  logger.warn('Security Event', {
    event,
    userId,
    ip,
    details: JSON.stringify(details),
    timestamp: turkishTimestamp(),
    type: 'security'
  });
};

export const logDatabaseOperation = (operation: string, table: string, affected: number, userId?: string) => {
  logger.info('Database Operation', {
    operation,
    table,
    affected,
    userId,
    timestamp: turkishTimestamp(),
    type: 'database'
  });
};

export const logApiRequest = (method: string, url: string, statusCode: number, responseTime: number, ip?: string, userId?: string) => {
  logger.info('API Request', {
    method,
    url,
    statusCode,
    responseTime,
    ip,
    userId,
    timestamp: turkishTimestamp(),
    type: 'api'
  });
};

export const logTurkishBusinessEvent = (eventType: string, details: any, userId?: string) => {
  logger.info('Turkish Business Event', {
    eventType,
    details: JSON.stringify(details),
    userId,
    timestamp: turkishTimestamp(),
    type: 'turkish-business',
    timezone: 'Europe/Istanbul'
  });
};

export default logger;