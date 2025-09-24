/**
 * Error Handling Middleware
 * Turkish Business Reporter System
 */

import { Request, Response, NextFunction } from 'express';
import logger, { logSecurityEvent } from '../config/logger';

// Custom error interface
export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
  isOperational?: boolean;
}

// Create custom error
export const createError = (message: string, statusCode: number = 500, code?: string, details?: any): AppError => {
  const error: AppError = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  error.details = details;
  error.isOperational = true;
  return error;
};

// Validation error handler
export const createValidationError = (field: string, message: string, value?: any): AppError => {
  return createError(`Validation failed for field '${field}': ${message}`, 400, 'VALIDATION_ERROR', {
    field,
    value,
    message
  });
};

// Database error handler
export const createDatabaseError = (operation: string, details?: any): AppError => {
  return createError(`Database operation failed: ${operation}`, 500, 'DATABASE_ERROR', details);
};

// Authentication error handler
export const createAuthError = (message: string = 'Authentication failed'): AppError => {
  return createError(message, 401, 'AUTH_ERROR');
};

// Authorization error handler
export const createAuthorizationError = (resource: string = 'resource'): AppError => {
  return createError(`Access denied to ${resource}`, 403, 'AUTHORIZATION_ERROR', { resource });
};

// Turkish business specific errors
export const createKDVError = (message: string, details?: any): AppError => {
  return createError(`KDV Calculation Error: ${message}`, 400, 'KDV_ERROR', details);
};

export const createInvoiceError = (message: string, details?: any): AppError => {
  return createError(`Invoice Error: ${message}`, 400, 'INVOICE_ERROR', details);
};

export const createBusinessRuleError = (rule: string, details?: any): AppError => {
  return createError(`Turkish Business Rule Violation: ${rule}`, 400, 'BUSINESS_RULE_ERROR', details);
};

// Error response formatter
const formatErrorResponse = (error: AppError, includeStack: boolean = false) => {
  const response: any = {
    error: true,
    message: error.message,
    code: error.code || 'UNKNOWN_ERROR',
    timestamp: new Date().toISOString(),
    timezone: 'Europe/Istanbul'
  };

  if (error.details) {
    response.details = error.details;
  }

  if (includeStack && error.stack) {
    response.stack = error.stack;
  }

  return response;
};

// Main error handler middleware
export const errorHandler = (
  error: AppError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // Default error values
  const statusCode = error.statusCode || 500;
  const isDevelopment = process.env.NODE_ENV === 'development';

  // Log error
  logger.error('Error occurred', {
    message: error.message,
    code: error.code,
    statusCode,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    stack: error.stack,
    details: error.details
  });

  // Log security events for suspicious errors
  if (statusCode === 401 || statusCode === 403) {
    logSecurityEvent('Authentication/Authorization Error', {
      message: error.message,
      url: req.url,
      method: req.method,
      headers: req.headers
    }, req.ip);
  }

  // Handle specific error types
  if (error.name === 'ValidationError') {
    const response = formatErrorResponse(
      createValidationError('input', error.message),
      isDevelopment
    );
    res.status(400).json(response);
    return;
  }

  if (error.name === 'CastError') {
    const response = formatErrorResponse(
      createError('Invalid data format', 400, 'CAST_ERROR'),
      isDevelopment
    );
    res.status(400).json(response);
    return;
  }

  if (error.name === 'JsonWebTokenError') {
    const response = formatErrorResponse(
      createAuthError('Invalid token'),
      isDevelopment
    );
    res.status(401).json(response);
    return;
  }

  if (error.name === 'TokenExpiredError') {
    const response = formatErrorResponse(
      createAuthError('Token expired'),
      isDevelopment
    );
    res.status(401).json(response);
    return;
  }

  // PostgreSQL specific errors
  if (error.code === '23505') { // Unique violation
    const response = formatErrorResponse(
      createError('Duplicate entry detected', 409, 'DUPLICATE_ERROR'),
      isDevelopment
    );
    res.status(409).json(response);
    return;
  }

  if (error.code === '23503') { // Foreign key violation
    const response = formatErrorResponse(
      createError('Referenced record not found', 400, 'FOREIGN_KEY_ERROR'),
      isDevelopment
    );
    res.status(400).json(response);
    return;
  }

  if (error.code === '23502') { // Not null violation
    const response = formatErrorResponse(
      createError('Required field missing', 400, 'NOT_NULL_ERROR'),
      isDevelopment
    );
    res.status(400).json(response);
    return;
  }

  // Handle operational vs programming errors
  if (error.isOperational) {
    const response = formatErrorResponse(error, isDevelopment);
    res.status(statusCode).json(response);
  } else {
    // Programming error - don't leak details in production
    const response = formatErrorResponse(
      createError('Internal server error', 500, 'INTERNAL_ERROR'),
      isDevelopment
    );
    res.status(500).json(response);
  }
};

// 404 Not Found handler
export const notFoundHandler = (req: Request, res: Response, next: NextFunction): void => {
  const error = createError(
    `Route not found: ${req.method} ${req.url}`,
    404,
    'NOT_FOUND',
    {
      method: req.method,
      url: req.url,
      availableRoutes: [
        'GET /health',
        'GET /api',
        'POST /api/auth/login',
        'GET /api/business/*',
        'GET /api/data/*',
        'GET /api/reports/*'
      ]
    }
  );

  next(error);
};

// Async error wrapper
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Validation result handler
export const handleValidationErrors = (req: Request, res: Response, next: NextFunction) => {
  const { validationResult } = require('express-validator');
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    const error = createValidationError(
      'multiple_fields',
      'Multiple validation errors occurred',
      errors.array()
    );
    return next(error);
  }
  
  next();
};