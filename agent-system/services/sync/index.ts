#!/usr/bin/env node

import dotenv from 'dotenv';
import { createSyncApp } from './api/app';
import { logger } from './utils/logger';

// Load environment variables
dotenv.config();

// Validate required environment variables
const requiredEnvVars = [
  'DB_HOST',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
  'ERP_API_URL'
];

const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
if (missingVars.length > 0) {
  logger.error('Missing required environment variables', { missingVars });
  console.error(`Missing required environment variables: ${missingVars.join(', ')}`);
  console.error('Please set these variables in your .env file or environment');
  process.exit(1);
}

// Set default values for optional environment variables
process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'INFO';
process.env.NODE_ENV = process.env.NODE_ENV || 'development';
process.env.PORT = process.env.PORT || '3001';

async function startSyncService(): Promise<void> {
  try {
    logger.info('Starting Reporter Artsistem Sync Service...', {
      nodeEnv: process.env.NODE_ENV,
      logLevel: process.env.LOG_LEVEL,
      erpUrl: process.env.ERP_API_URL,
      database: process.env.DB_NAME,
    });

    // Create and start the sync app
    const app = createSyncApp();
    const port = parseInt(process.env.PORT!);
    
    app.start(port);

    // Log startup success
    logger.info('Reporter Artsistem Sync Service started successfully', {
      port,
      pid: process.pid,
      version: '1.0.0',
      endpoints: [
        `http://localhost:${port}/api`,
        `http://localhost:${port}/health`,
        `http://localhost:${port}/api/sync/dashboard`,
      ]
    });

    // Test database connection
    const dbService = app.getDatabaseService();
    const dbConnected = await dbService.checkConnection();
    if (!dbConnected) {
      logger.error('Database connection failed during startup');
      throw new Error('Database connection failed');
    }
    logger.info('Database connection verified');

    // Test ERP connection
    const syncService = app.getSyncService();
    const healthCheck = await syncService.healthCheck();
    logger.info('ERP connection health check', { health: healthCheck });

    if (!healthCheck.erpConnection) {
      logger.warn('ERP connection failed during startup - sync operations may fail');
    }

  } catch (error) {
    logger.error('Failed to start Sync Service', {
      error: error.message,
      stack: error.stack
    });
    console.error('Failed to start Sync Service:', error.message);
    process.exit(1);
  }
}

// Start the service
startSyncService().catch((error) => {
  logger.error('Unhandled error during startup', { error: error.message });
  console.error('Unhandled startup error:', error);
  process.exit(1);
});

// Handle process signals
process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down gracefully');
});

process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down gracefully');
});

export { createSyncApp };