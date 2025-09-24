/**
 * Request Logging Middleware
 * Turkish Business Reporter System
 */

import { Request, Response, NextFunction } from 'express';
import { logApiRequest } from '../config/logger';

// Extended request interface for logging
export interface LoggedRequest extends Request {
  startTime?: number;
  userId?: string;
  apiKey?: string;
}

// Request logger middleware
export const requestLogger = (req: LoggedRequest, res: Response, next: NextFunction): void => {
  // Record start time
  req.startTime = Date.now();
  
  // Extract user info from token if available
  const authHeader = req.headers.authorization;
  if (authHeader) {
    try {
      // This will be populated by auth middleware later
      req.userId = 'unknown';
    } catch (error) {
      // Ignore invalid tokens here, let auth middleware handle it
    }
  }

  // Extract API key if present
  req.apiKey = req.headers['x-api-key'] as string;

  // Override res.end to log response
  const originalEnd = res.end;
  res.end = function(chunk?: any, encoding?: any): Response {
    // Calculate response time
    const responseTime = Date.now() - (req.startTime || Date.now());
    
    // Log API request
    logApiRequest(
      req.method,
      req.url,
      res.statusCode,
      responseTime,
      req.ip,
      req.userId
    );
    
    // Call original end and return this for chaining
    originalEnd.call(this, chunk, encoding);
    return this;
  };

  next();
};

// Business operation logger
export const logBusinessOperation = (operation: string) => {
  return (req: LoggedRequest, res: Response, next: NextFunction): void => {
    // Log business operation start
    const startTime = Date.now();
    
    // Override res.json to log completion
    const originalJson = res.json;
    res.json = function(data: any) {
      const duration = Date.now() - startTime;
      
      // Import logger here to avoid circular dependency
      const { logTurkishBusinessEvent } = require('../config/logger');
      
      logTurkishBusinessEvent(operation, {
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        duration,
        success: res.statusCode < 400,
        inputData: req.body ? Object.keys(req.body) : [],
        outputSize: JSON.stringify(data).length
      }, req.userId);
      
      return originalJson.call(this, data);
    };
    
    next();
  };
};

// Audit logger for sensitive operations
export const auditLogger = (action: string, resourceType: string) => {
  return (req: LoggedRequest, res: Response, next: NextFunction): void => {
    const originalJson = res.json;
    res.json = function(data: any) {
      // Import logger here to avoid circular dependency
      const { logBusinessOperation } = require('../config/logger');
      
      logBusinessOperation(`${action}_${resourceType}`, {
        action,
        resourceType,
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        success: res.statusCode < 400,
        timestamp: new Date().toISOString(),
        inputData: req.body,
        params: req.params,
        query: req.query
      }, req.userId);
      
      return originalJson.call(this, data);
    };
    
    next();
  };
};

// Security event logger
export const securityLogger = (event: string) => {
  return (req: LoggedRequest, res: Response, next: NextFunction): void => {
    // Import logger here to avoid circular dependency
    const { logSecurityEvent } = require('../config/logger');
    
    logSecurityEvent(event, {
      method: req.method,
      url: req.url,
      headers: {
        'user-agent': req.get('User-Agent'),
        'authorization': req.get('Authorization') ? 'present' : 'absent',
        'x-api-key': req.get('X-API-Key') ? 'present' : 'absent'
      },
      body: req.body ? Object.keys(req.body) : [],
      params: req.params,
      query: req.query
    }, req.ip, req.userId);
    
    next();
  };
};