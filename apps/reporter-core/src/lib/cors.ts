/**
 * CORS Configuration for Next.js API Routes
 * Handles cross-origin requests from frontend applications
 */

import { NextRequest, NextResponse } from 'next/server';

// CORS configuration
const CORS_CONFIG = {
  allowedOrigins: [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3001',
    // Add production origins here when deployed
    process.env.FRONTEND_URL,
    process.env.ALLOWED_ORIGINS?.split(',') || []
  ].flat().filter(Boolean),
  
  allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-API-Key',
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Request-Method',
    'Access-Control-Request-Headers'
  ],
  
  credentials: true,
  maxAge: 86400 // 24 hours
};

/**
 * Get CORS headers for a response
 */
export function getCorsHeaders(origin?: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': CORS_CONFIG.allowedMethods.join(', '),
    'Access-Control-Allow-Headers': CORS_CONFIG.allowedHeaders.join(', '),
    'Access-Control-Max-Age': CORS_CONFIG.maxAge.toString(),
  };

  // In development, allow all origins
  if (process.env.NODE_ENV === 'development') {
    headers['Access-Control-Allow-Origin'] = origin || '*';
  } else {
    // In production, check against allowed origins
    if (origin && CORS_CONFIG.allowedOrigins.includes(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
    }
  }

  if (CORS_CONFIG.credentials) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return headers;
}

/**
 * Handle preflight CORS requests
 */
export function handlePreflightRequest(request: NextRequest): NextResponse {
  const origin = request.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  return new NextResponse(null, {
    status: 200,
    headers: corsHeaders
  });
}

/**
 * Add CORS headers to an existing response
 */
export function addCorsHeaders(response: NextResponse, request: NextRequest): NextResponse {
  const origin = request.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  Object.entries(corsHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  return response;
}

/**
 * Create a new response with CORS headers
 */
export function createCorsResponse(
  data: any, 
  request: NextRequest, 
  options: { status?: number; headers?: Record<string, string> } = {}
): NextResponse {
  const { status = 200, headers = {} } = options;
  const origin = request.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  return NextResponse.json(data, {
    status,
    headers: {
      ...corsHeaders,
      ...headers
    }
  });
}