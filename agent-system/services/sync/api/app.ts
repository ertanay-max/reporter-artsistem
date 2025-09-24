import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { SyncService } from '../sync-service';
import { SyncRoutes, createRateLimiter, errorHandler } from './sync-routes';
import { DatabaseService } from '../database/database-service';
import { logger } from '../utils/logger';

export class SyncApp {
  private app: Application;
  private syncService: SyncService;
  private databaseService: DatabaseService;
  private syncRoutes: SyncRoutes;

  constructor() {
    this.app = express();
    this.databaseService = new DatabaseService();
    this.syncService = new SyncService(this.databaseService);
    this.syncRoutes = new SyncRoutes(this.syncService);
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
    }));

    // CORS configuration
    this.app.use(cors({
      origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }));

    // Compression
    this.app.use(compression());

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Rate limiting
    this.app.use('/api/', createRateLimiter());

    // Request logging
    this.app.use((req, res, next) => {
      logger.info('API Request', {
        method: req.method,
        path: req.path,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        timestamp: new Date().toISOString(),
      });
      next();
    });

    // Health check middleware
    this.app.use('/health', (req, res) => {
      res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
      });
    });
  }

  private setupRoutes(): void {
    // API documentation
    this.app.get('/api', (req: Request, res: Response) => {
      res.json({
        name: 'Reporter Artsistem Sync API',
        version: '1.0.0',
        description: 'API for syncing data from ERP system with chunked processing',
        endpoints: {
          'POST /api/sync/start': 'Start a full sync or sync with specific data types',
          'POST /api/sync/start/:dataType': 'Start sync for a specific data type',
          'GET /api/sync/status': 'Get all active sync statuses',
          'GET /api/sync/status/:jobId': 'Get status of a specific sync job',
          'GET /api/sync/history': 'Get sync history',
          'GET /api/sync/statistics': 'Get sync statistics',
          'POST /api/sync/cancel/:jobId': 'Cancel a running sync job',
          'GET /api/sync/health': 'Health check endpoint',
          'GET /api/sync/dashboard': 'Get dashboard data for monitoring UI',
        },
        dataTypes: ['stoklar', 'cariler', 'alislar', 'satislar', 'envanter'],
        examples: {
          startSync: {
            url: 'POST /api/sync/start',
            body: {
              dataTypes: ['stoklar', 'satislar'],
              filters: {
                dateFrom: '2024-01-01',
                dateTo: '2024-12-31'
              },
              chunkSize: 1000,
              forceFullSync: false
            }
          },
          startSpecificSync: {
            url: 'POST /api/sync/start/satislar',
            body: {
              filters: {
                dateFrom: '2024-01-01',
                dateTo: '2024-01-31'
              },
              chunkSize: 500
            }
          }
        }
      });
    });

    // Sync routes
    this.app.use('/api/sync', this.syncRoutes.getRouter());

    // WebSocket endpoint for real-time updates (placeholder)
    this.app.get('/api/sync/events', (req: Request, res: Response) => {
      res.json({
        message: 'WebSocket endpoint for real-time sync updates',
        note: 'Implementation would require WebSocket server setup'
      });
    });

    // 404 handler
    this.app.use('*', (req: Request, res: Response) => {
      res.status(404).json({
        success: false,
        message: 'Endpoint not found',
        path: req.path,
        method: req.method,
        availableEndpoints: [
          'GET /api',
          'GET /health',
          'POST /api/sync/start',
          'GET /api/sync/status',
          'GET /api/sync/history',
          'GET /api/sync/statistics',
          'GET /api/sync/dashboard'
        ]
      });
    });
  }

  private setupErrorHandling(): void {
    // Global error handler
    this.app.use(errorHandler);

    // Graceful shutdown handlers
    process.on('SIGTERM', this.gracefulShutdown.bind(this));
    process.on('SIGINT', this.gracefulShutdown.bind(this));

    // Unhandled rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Promise Rejection', {
        reason: reason,
        promise: promise
      });
    });

    // Uncaught exception handler
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception', {
        error: error.message,
        stack: error.stack
      });
      
      // Graceful shutdown on uncaught exception
      this.gracefulShutdown();
    });
  }

  private async gracefulShutdown(): Promise<void> {
    logger.info('Starting graceful shutdown...');

    try {
      // Stop accepting new requests
      if (this.server) {
        this.server.close(() => {
          logger.info('HTTP server closed');
        });
      }

      // Cleanup sync service
      await this.syncService.cleanup();

      // Close database connections
      await this.databaseService.close();

      logger.info('Graceful shutdown completed');
      process.exit(0);

    } catch (error) {
      logger.error('Error during graceful shutdown', { error: error.message });
      process.exit(1);
    }
  }

  private server: any;

  public start(port: number = parseInt(process.env.PORT || '3001')): void {
    this.server = this.app.listen(port, () => {
      logger.info(`Sync API server started`, {
        port,
        environment: process.env.NODE_ENV || 'development',
        pid: process.pid
      });

      // Set up sync service event listeners
      this.setupSyncEventListeners();
    });

    this.server.on('error', (error: any) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${port} is already in use`);
        process.exit(1);
      } else {
        logger.error('Server error', { error: error.message });
      }
    });
  }

  private setupSyncEventListeners(): void {
    // Listen to sync events for real-time updates
    this.syncService.on('syncCompleted', (progress) => {
      logger.info('Sync completed', {
        syncId: progress.id,
        dataType: progress.dataType,
        duration: progress.endTime ? 
          progress.endTime.getTime() - progress.startTime.getTime() : null,
        processedRecords: progress.processedRecords
      });
    });

    this.syncService.on('syncFailed', (progress) => {
      logger.error('Sync failed', {
        syncId: progress.id,
        dataType: progress.dataType,
        error: progress.lastError?.message
      });
    });

    this.syncService.on('syncCancelled', (progress) => {
      logger.warn('Sync cancelled', {
        syncId: progress.id,
        dataType: progress.dataType
      });
    });

    // In a real implementation, these events could be broadcast via WebSocket
    // to connected clients for real-time dashboard updates
  }

  public getApp(): Application {
    return this.app;
  }

  public getSyncService(): SyncService {
    return this.syncService;
  }

  public getDatabaseService(): DatabaseService {
    return this.databaseService;
  }
}

// Factory function for creating the app
export function createSyncApp(): SyncApp {
  return new SyncApp();
}