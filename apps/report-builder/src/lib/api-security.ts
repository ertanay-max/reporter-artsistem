/**
 * API Security Middleware
 * Comprehensive security layer for Reporter Artsistem API endpoints
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';

// Request tracking for security monitoring
const requestTracker = new Map<string, { count: number; lastRequest: number }>();

/**
 * Security configuration
 */
export const SECURITY_CONFIG = {
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 100, // Max requests per window
    skipSuccessfulRequests: false,
    skipFailedRequests: false,
  },
  cors: {
    allowedOrigins: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      process.env.NEXTAUTH_URL || '',
    ].filter(Boolean),
    allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type', 
      'Authorization', 
      'X-API-Key',
      'X-Request-ID',
      'X-Client-Version',
    ],
  },
  apiKeys: {
    adminKey: process.env.ADMIN_API_KEY,
    readOnlyKey: process.env.READONLY_API_KEY,
    syncKey: process.env.SYNC_API_KEY,
  },
};

/**
 * API Key validation levels
 */
export enum APIKeyLevel {
  ADMIN = 'admin',
  SYNC = 'sync', 
  READONLY = 'readonly',
  PUBLIC = 'public',
}

/**
 * Request validation schemas
 */
export const RequestSchemas = {
  syncStart: z.object({
    tables: z.array(z.string()).optional(),
    force: z.boolean().optional(),
    safeMode: z.boolean().default(true),
  }),
  
  systemTables: z.object({
    category: z.enum(['sync', 'logs', 'metadata', 'system', 'all']).optional(),
    includeEmpty: z.boolean().optional(),
  }),
  
  syncStatus: z.object({
    tables: z.string().optional(), // comma-separated table names
    detailed: z.boolean().optional(),
  }),
};

/**
 * Security middleware wrapper
 */
export function withSecurity(
  handler: (req: NextRequest) => Promise<NextResponse>,
  options: {
    requiresAuth?: APIKeyLevel;
    schema?: z.ZodSchema;
    rateLimit?: { windowMs: number; maxRequests: number };
  } = {}
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    try {
      // Generate request ID for tracing
      const requestId = generateRequestId();
      req.headers.set('X-Request-ID', requestId);

      // Apply CORS headers
      const corsResponse = applyCORS(req);
      if (corsResponse) return corsResponse;

      // Apply rate limiting
      const rateLimitResponse = await applyRateLimit(req, options.rateLimit);
      if (rateLimitResponse) return rateLimitResponse;

      // Validate API key if required
      if (options.requiresAuth && options.requiresAuth !== APIKeyLevel.PUBLIC) {
        const authResponse = validateAPIKey(req, options.requiresAuth);
        if (authResponse) return authResponse;
      }

      // Validate request body/query parameters
      if (options.schema) {
        const validationResponse = await validateRequest(req, options.schema);
        if (validationResponse) return validationResponse;
      }

      // Log request for monitoring
      logSecureRequest(req, requestId);

      // Execute the handler
      const response = await handler(req);

      // Add security headers to response
      addSecurityHeaders(response, requestId);

      return response;

    } catch (error) {
      console.error('🔒 API Security Error:', error);
      
      return NextResponse.json({
        success: false,
        error: 'SECURITY_ERROR',
        message: 'Request processing failed due to security policy',
        timestamp: new Date().toISOString(),
      }, { status: 500 });
    }
  };
}

/**
 * CORS handler
 */
function applyCORS(req: NextRequest): NextResponse | null {
  const origin = req.headers.get('origin');
  
  if (req.method === 'OPTIONS') {
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': origin && SECURITY_CONFIG.cors.allowedOrigins.includes(origin) 
          ? origin : 'null',
        'Access-Control-Allow-Methods': SECURITY_CONFIG.cors.allowedMethods.join(', '),
        'Access-Control-Allow-Headers': SECURITY_CONFIG.cors.allowedHeaders.join(', '),
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  return null;
}

/**
 * Rate limiting implementation
 */
async function applyRateLimit(
  req: NextRequest, 
  customLimit?: { windowMs: number; maxRequests: number }
): Promise<NextResponse | null> {
  const clientId = getClientIdentifier(req);
  const now = Date.now();
  const limit = customLimit || SECURITY_CONFIG.rateLimit;
  
  const clientData = requestTracker.get(clientId) || { count: 0, lastRequest: now };
  
  // Reset counter if window has passed
  if (now - clientData.lastRequest > limit.windowMs) {
    clientData.count = 0;
    clientData.lastRequest = now;
  }

  clientData.count++;
  requestTracker.set(clientId, clientData);

  if (clientData.count > limit.maxRequests) {
    const resetTime = clientData.lastRequest + limit.windowMs;
    const retryAfter = Math.ceil((resetTime - now) / 1000);
    
    console.warn(`🚫 Rate limit exceeded for ${clientId}: ${clientData.count}/${limit.maxRequests}`);
    
    return NextResponse.json({
      success: false,
      error: 'RATE_LIMIT_EXCEEDED',
      message: `Too many requests. Limit: ${limit.maxRequests} per ${limit.windowMs/1000/60} minutes`,
      retryAfter,
      resetTime: new Date(resetTime).toISOString(),
    }, {
      status: 429,
      headers: {
        'Retry-After': retryAfter.toString(),
        'X-RateLimit-Limit': limit.maxRequests.toString(),
        'X-RateLimit-Remaining': Math.max(0, limit.maxRequests - clientData.count).toString(),
        'X-RateLimit-Reset': new Date(resetTime).toISOString(),
      },
    });
  }

  return null;
}

/**
 * API Key validation
 */
function validateAPIKey(req: NextRequest, requiredLevel: APIKeyLevel): NextResponse | null {
  const apiKey = req.headers.get('X-API-Key') || req.headers.get('Authorization')?.replace('Bearer ', '');
  
  if (!apiKey) {
    return NextResponse.json({
      success: false,
      error: 'AUTHENTICATION_REQUIRED',
      message: 'API key is required for this endpoint',
      hint: 'Include X-API-Key header or Authorization: Bearer <token>',
    }, { status: 401 });
  }

  const validKeys = {
    [APIKeyLevel.ADMIN]: SECURITY_CONFIG.apiKeys.adminKey,
    [APIKeyLevel.SYNC]: SECURITY_CONFIG.apiKeys.syncKey,
    [APIKeyLevel.READONLY]: SECURITY_CONFIG.apiKeys.readOnlyKey,
  };

  // Check if provided key matches any valid key at or above required level
  const keyHierarchy = [APIKeyLevel.ADMIN, APIKeyLevel.SYNC, APIKeyLevel.READONLY];
  const requiredIndex = keyHierarchy.indexOf(requiredLevel);
  
  for (let i = 0; i <= requiredIndex; i++) {
    const levelKey = validKeys[keyHierarchy[i] as keyof typeof validKeys];
    if (levelKey && apiKey === levelKey) {
      // Valid key found
      req.headers.set('X-API-Key-Level', keyHierarchy[i]);
      return null;
    }
  }

  console.warn(`🔐 Invalid API key attempt: ${apiKey.substring(0, 8)}...`);
  
  return NextResponse.json({
    success: false,
    error: 'INVALID_API_KEY',
    message: 'Invalid or insufficient API key permissions',
    requiredLevel,
  }, { status: 403 });
}

/**
 * Request validation
 */
async function validateRequest(req: NextRequest, schema: z.ZodSchema): Promise<NextResponse | null> {
  try {
    let data: any = {};
    
    // Parse request data based on method
    if (req.method === 'GET') {
      const url = new URL(req.url);
      data = Object.fromEntries(url.searchParams.entries());
    } else if (req.method === 'POST' || req.method === 'PUT') {
      const contentType = req.headers.get('content-type') || '';
      
      if (contentType.includes('application/json')) {
        data = await req.json();
      } else if (contentType.includes('application/x-www-form-urlencoded')) {
        const formData = await req.formData();
        data = Object.fromEntries(formData.entries());
      }
    }

    // Validate with schema
    const result = schema.safeParse(data);
    
    if (!result.success) {
      console.warn('📝 Request validation failed:', result.error.issues);
      
      return NextResponse.json({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Request data validation failed',
        issues: result.error.issues.map(issue => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code,
        })),
      }, { status: 400 });
    }

    // Store validated data for handler access
    req.headers.set('X-Validated-Data', JSON.stringify(result.data));
    
    return null;
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'REQUEST_PARSING_ERROR',
      message: 'Could not parse request data',
    }, { status: 400 });
  }
}

/**
 * Security headers
 */
function addSecurityHeaders(response: NextResponse, requestId: string): void {
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-Request-ID', requestId);
  response.headers.set('X-API-Version', '2.0.0');
  
  // CORS headers
  const origin = response.headers.get('origin');
  if (origin && SECURITY_CONFIG.cors.allowedOrigins.includes(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    response.headers.set('Access-Control-Allow-Credentials', 'true');
  }
}

/**
 * Request logging
 */
function logSecureRequest(req: NextRequest, requestId: string): void {
  const clientId = getClientIdentifier(req);
  const method = req.method;
  const url = new URL(req.url);
  const pathname = url.pathname;
  const apiKeyLevel = req.headers.get('X-API-Key-Level') || 'none';
  
  console.log(`🔒 API Request [${requestId}]: ${method} ${pathname} - Client: ${clientId}, Auth: ${apiKeyLevel}`);
  
  // Log performance tracking
  const userAgent = req.headers.get('user-agent') || 'unknown';
  const contentLength = req.headers.get('content-length') || '0';
  
  console.log(`📊 Request Details [${requestId}]: UA: ${userAgent.substring(0, 50)}, Size: ${contentLength}B`);
}

/**
 * Helper functions
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

function getClientIdentifier(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  const realIp = req.headers.get('x-real-ip');
  const userAgent = req.headers.get('user-agent') || '';
  
  const ip = forwarded ? forwarded.split(',')[0].trim() : realIp || 'unknown';
  const clientHash = Buffer.from(`${ip}:${userAgent}`).toString('base64').substring(0, 8);
  
  return `${ip}_${clientHash}`;
}

/**
 * SQL injection protection utility
 */
export function sanitizeQueryParams(params: Record<string, any>): Record<string, any> {
  const sanitized: Record<string, any> = {};
  
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string') {
      // Remove potentially dangerous SQL characters
      sanitized[key] = value
        .replace(/[';\\x00\\n\\r\\x1a"']/g, '')
        .replace(/\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC)\b/gi, '')
        .trim();
    } else if (typeof value === 'number') {
      sanitized[key] = Math.floor(Number(value)) || 0;
    } else if (typeof value === 'boolean') {
      sanitized[key] = Boolean(value);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map(v => 
        typeof v === 'string' ? v.replace(/[';\\x00\\n\\r\\x1a"']/g, '').trim() : v
      );
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

/**
 * Input validation utilities
 */
export const ValidationUtils = {
  isValidTableName: (name: string): boolean => {
    return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name) && name.length <= 63;
  },
  
  isValidColumns: (columns: string[]): boolean => {
    return columns.every(col => ValidationUtils.isValidTableName(col));
  },
  
  sanitizeNumber: (value: any, defaultValue: number = 0): number => {
    const num = Number(value);
    return isNaN(num) ? defaultValue : Math.floor(num);
  },
  
  sanitizeBoolean: (value: any): boolean => {
    return value === 'true' || value === true || value === 1 || value === '1';
  },
};

export default { withSecurity, RequestSchemas, ValidationUtils, sanitizeQueryParams };