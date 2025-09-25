/**
 * Next.js Middleware for API Monitoring and Rate Limiting
 * Automatically tracks all API requests and responses
 */

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

interface RequestMetrics {
  method: string;
  pathname: string;
  timestamp: number;
  userAgent?: string;
  ip?: string;
}

// Store request metrics in memory (in production, use Redis or database)
const requestMetrics: Map<string, RequestMetrics[]> = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX_REQUESTS = 100; // Max requests per minute per IP

export function middleware(request: NextRequest) {
  const startTime = performance.now();
  const { pathname, search } = request.nextUrl;
  const method = request.method;
  const userAgent = request.headers.get('user-agent') || 'unknown';
  const ip = request.ip || request.headers.get('x-forwarded-for') || 'unknown';

  // Skip monitoring for static assets
  if (pathname.startsWith('/_next/') || 
      pathname.startsWith('/favicon.') || 
      pathname.endsWith('.css') || 
      pathname.endsWith('.js') ||
      pathname.endsWith('.map')) {
    return NextResponse.next();
  }

  // Rate limiting for API routes
  if (pathname.startsWith('/api/')) {
    const rateLimitKey = `${ip}:${pathname}`;
    const now = Date.now();
    const windowStart = now - RATE_LIMIT_WINDOW;
    
    // Get existing requests for this IP and endpoint
    const existingRequests = requestMetrics.get(rateLimitKey) || [];
    const recentRequests = existingRequests.filter(req => req.timestamp > windowStart);
    
    // Check rate limit
    if (recentRequests.length >= RATE_LIMIT_MAX_REQUESTS) {
      console.warn(`🚨 Rate limit exceeded for ${ip} on ${pathname}`);
      
      const response = NextResponse.json(
        { 
          error: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests. Please try again later.',
          retryAfter: Math.ceil(RATE_LIMIT_WINDOW / 1000),
        },
        { 
          status: 429,
          headers: {
            'Retry-After': Math.ceil(RATE_LIMIT_WINDOW / 1000).toString(),
            'X-RateLimit-Limit': RATE_LIMIT_MAX_REQUESTS.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': Math.ceil((now + RATE_LIMIT_WINDOW) / 1000).toString(),
          }
        }
      );
      
      return response;
    }
    
    // Add current request to tracking
    recentRequests.push({
      method,
      pathname,
      timestamp: now,
      userAgent,
      ip,
    });
    
    requestMetrics.set(rateLimitKey, recentRequests);
    
    // Clean up old entries periodically
    if (Math.random() < 0.01) { // 1% chance to clean up
      requestMetrics.forEach((requests, key) => {
        const filtered = requests.filter(req => req.timestamp > windowStart);
        if (filtered.length === 0) {
          requestMetrics.delete(key);
        } else {
          requestMetrics.set(key, filtered);
        }
      });
    }
  }

  // Create response with performance tracking
  const response = NextResponse.next();

  // Add performance headers for debugging
  if (process.env.NODE_ENV === 'development') {
    response.headers.set('X-Request-Start-Time', startTime.toString());
    response.headers.set('X-Request-Path', `${pathname}${search}`);
    response.headers.set('X-Request-Method', method);
  }

  // Add security headers
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('X-XSS-Protection', '1; mode=block');

  // Add CORS headers for API routes
  if (pathname.startsWith('/api/')) {
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }

  // Log API requests in development
  if (process.env.NODE_ENV === 'development' && pathname.startsWith('/api/')) {
    const duration = performance.now() - startTime;
    console.log(`🌐 ${method} ${pathname}${search} - ${duration.toFixed(2)}ms [${ip}]`);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public/).*)',
  ],
};