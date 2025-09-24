/**
 * Express.js Server for Reporter Artsistem
 * Minimal 5-Table PostgreSQL System - Main Server Entry Point
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import moment from 'moment-timezone';
import path from 'path';

// Import custom middleware and configurations
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/logging';
// Simple validation middleware (auth removed in minimal system)
import logger from './config/logger';

import { databaseService } from '../lib/database-new';

// Import route modules (minimal system)
import dataRoutes from './routes/data';
import mockDataRoutes from './routes/mock-data';

// Load environment variables
dotenv.config();

// Remove timezone setup for minimal system

// Create Express application
const app: Express = express();

// Server configuration (Industry Standard)
const PORT = process.env.PORT || process.env.API_PORT || 8000;
const NODE_ENV = process.env.NODE_ENV || 'development';

// Trust proxy for rate limiting behind reverse proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// CORS configuration (Industry Standard - Environment Based)
const corsOptions = {
  origin: NODE_ENV === 'development' 
    ? true  // Allow all origins in development
    : process.env.ALLOWED_ORIGINS?.split(',') || [
        'https://reporter.artsistem.com',
        'https://app.artsistem.com'
      ],
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Requested-With']
};

app.use(cors(corsOptions));

// Compression middleware
app.use(compression());

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging
if (NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }));
}

// Custom request logger middleware
app.use(requestLogger);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: NODE_ENV === 'development' ? 1000 : 100, // limit each IP to 100 requests per windowMs in production
  message: {
    error: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED',
    details: 'Rate limit: 100 requests per 15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api', limiter);

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  const healthData = {
    status: 'OK',
    timestamp: new Date().toISOString(),
    server: 'Reporter Artsistem Minimal Backend',
    version: process.env.npm_package_version || '1.0.0',
    environment: NODE_ENV,
    uptime: process.uptime(),
    memory: process.memoryUsage()
  };
  
  res.status(200).json(healthData);
});

// API Documentation endpoint
app.get('/api', (req: Request, res: Response) => {
  res.json({
    message: 'Reporter Artsistem Minimal API',
    version: '3.0.0',
    description: 'Minimal 5-table PostgreSQL system',
    endpoints: {
      data: '/api/data - Access to 5 raw tables (stoklar, cariler, satislar, alislar, envanter)'
    },
    tables: ['raw_stoklar', 'raw_cariler', 'raw_satislar', 'raw_alislar', 'raw_envanter']
  });
});

// API Routes (minimal system)
app.use('/api/data', dataRoutes);
app.use('/api/mock-data', mockDataRoutes);

// Serve static files for uploaded documents/reports
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Error handling middleware (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Initialize essential services only
async function initializeEssentialServices() {
  try {
    // Initialize new database service with role-based authentication
    await databaseService.initialize();
    logger.info('✅ Database service initialized');

    logger.info('✅ Essential services initialized');
  } catch (error) {
    logger.error('❌ Failed to initialize essential services', { error });
  }
}

// Start server
const server = app.listen(PORT, async () => {
  logger.info(`🚀 Reporter Artsistem Minimal Server running on port ${PORT}`);
  logger.info(`📍 Environment: ${NODE_ENV}`);
  logger.info(`🔒 Security: Helmet, CORS, Rate Limiting enabled`);
  logger.info(`📊 5-Table System: PostgreSQL database enabled`);
  
  // Initialize essential services
  await initializeEssentialServices();
  
  if (NODE_ENV === 'development') {
    logger.info(`📖 API Documentation: http://localhost:${PORT}/api`);
    logger.info(`❤️ Health Check: http://localhost:${PORT}/health`);
    logger.info(`📊 Data Endpoints: http://localhost:${PORT}/api/data`);
  }
});

// Handle server errors
server.on('error', (error: any) => {
  if (error.syscall !== 'listen') {
    throw error;
  }

  const bind = typeof PORT === 'string' ? 'Pipe ' + PORT : 'Port ' + PORT;

  switch (error.code) {
    case 'EACCES':
      logger.error(`${bind} requires elevated privileges`);
      process.exit(1);
      break;
    case 'EADDRINUSE':
      logger.error(`${bind} is already in use`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});

export default app;