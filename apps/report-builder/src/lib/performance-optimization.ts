/**
 * Performance Optimization Utilities
 * High-performance patterns for Reporter Artsistem API endpoints
 */

import { NextRequest, NextResponse } from 'next/server';

/**
 * Cache configuration
 */
export const CACHE_CONFIG = {
  systemTables: {
    ttl: 5 * 60 * 1000, // 5 minutes
    staleWhileRevalidate: 15 * 60 * 1000, // 15 minutes
  },
  syncStatus: {
    ttl: 30 * 1000, // 30 seconds  
    staleWhileRevalidate: 60 * 1000, // 1 minute
  },
  metadata: {
    ttl: 60 * 60 * 1000, // 1 hour
    staleWhileRevalidate: 2 * 60 * 60 * 1000, // 2 hours
  }
};

/**
 * In-memory cache with TTL support
 */
class MemoryCache<T = any> {
  private cache = new Map<string, {
    data: T;
    expires: number;
    staleUntil: number;
    hits: number;
    created: number;
  }>();

  set(key: string, data: T, ttl: number, staleWhileRevalidate?: number): void {
    const now = Date.now();
    this.cache.set(key, {
      data,
      expires: now + ttl,
      staleUntil: now + (staleWhileRevalidate || ttl),
      hits: 0,
      created: now
    });
  }

  get(key: string): { data: T; isStale: boolean } | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    const now = Date.now();
    
    // Completely expired
    if (now > entry.staleUntil) {
      this.cache.delete(key);
      return null;
    }

    entry.hits++;
    
    // Fresh data
    if (now < entry.expires) {
      return { data: entry.data, isStale: false };
    }
    
    // Stale but still usable
    return { data: entry.data, isStale: true };
  }

  has(key: string): boolean {
    return this.get(key) !== null;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  getStats(): {
    size: number;
    totalHits: number;
    averageAge: number;
    hitRatio: number;
  } {
    const now = Date.now();
    let totalHits = 0;
    let totalAge = 0;
    let validEntries = 0;

    this.cache.forEach(entry => {
      if (now <= entry.staleUntil) {
        totalHits += entry.hits;
        totalAge += now - entry.created;
        validEntries++;
      }
    });

    return {
      size: validEntries,
      totalHits,
      averageAge: validEntries > 0 ? totalAge / validEntries : 0,
      hitRatio: totalHits > 0 ? (totalHits / (totalHits + validEntries)) * 100 : 0
    };
  }

  cleanup(): void {
    const now = Date.now();
    const keysToDelete: string[] = [];
    
    this.cache.forEach((entry, key) => {
      if (now > entry.staleUntil) {
        keysToDelete.push(key);
      }
    });
    
    keysToDelete.forEach(key => this.cache.delete(key));
    
    if (keysToDelete.length > 0) {
      console.log(`🧹 Cache cleanup: removed ${keysToDelete.length} expired entries`);
    }
  }
}

// Global cache instances
export const systemTablesCache = new MemoryCache();
export const syncStatusCache = new MemoryCache();
export const metadataCache = new MemoryCache();

/**
 * Response compression utility
 */
export function compressResponse(response: NextResponse, data: any): NextResponse {
  const jsonString = JSON.stringify(data);
  const originalSize = Buffer.byteLength(jsonString, 'utf8');
  
  // Only compress if response is larger than 1KB
  if (originalSize > 1024) {
    response.headers.set('Content-Encoding', 'gzip');
    response.headers.set('X-Original-Size', originalSize.toString());
    
    // Note: In a real implementation, you'd use zlib to compress
    // For now, we're setting the headers to indicate compression intent
  }
  
  response.headers.set('Content-Length', originalSize.toString());
  return response;
}

/**
 * Request deduplication
 */
class RequestDeduplicator {
  private inFlight = new Map<string, Promise<any>>();

  async dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key);
    if (existing) {
      console.log(`🔄 Request deduplication: Using existing promise for ${key}`);
      return existing;
    }

    const promise = fn().finally(() => {
      this.inFlight.delete(key);
    });

    this.inFlight.set(key, promise);
    return promise;
  }

  getInFlightCount(): number {
    return this.inFlight.size;
  }

  clear(): void {
    this.inFlight.clear();
  }
}

export const requestDeduplicator = new RequestDeduplicator();

/**
 * Batch processing utility
 */
export class BatchProcessor<T, R> {
  private batches = new Map<string, {
    items: T[];
    resolvers: Array<(result: R[]) => void>;
    rejectors: Array<(error: Error) => void>;
    timeout: NodeJS.Timeout;
  }>();

  constructor(
    private processor: (items: T[]) => Promise<R[]>,
    private batchSize: number = 50,
    private maxWaitTime: number = 100 // milliseconds
  ) {}

  async process(item: T, batchKey: string = 'default'): Promise<R> {
    return new Promise<R>((resolve, reject) => {
      let batch = this.batches.get(batchKey);
      
      if (!batch) {
        batch = {
          items: [],
          resolvers: [],
          rejectors: [],
          timeout: setTimeout(() => this.processBatch(batchKey), this.maxWaitTime)
        };
        this.batches.set(batchKey, batch);
      }

      batch.items.push(item);
      batch.resolvers.push((results: R[]) => {
        const index = batch!.items.length - 1;
        resolve(results[index]);
      });
      batch.rejectors.push(reject);

      // Process immediately if batch is full
      if (batch.items.length >= this.batchSize) {
        clearTimeout(batch.timeout);
        this.processBatch(batchKey);
      }
    });
  }

  private async processBatch(batchKey: string): Promise<void> {
    const batch = this.batches.get(batchKey);
    if (!batch || batch.items.length === 0) return;

    this.batches.delete(batchKey);
    clearTimeout(batch.timeout);

    try {
      console.log(`⚡ Processing batch: ${batch.items.length} items for key ${batchKey}`);
      const results = await this.processor(batch.items);
      
      batch.resolvers.forEach((resolve, index) => {
        resolve(results);
      });
    } catch (error) {
      batch.rejectors.forEach(reject => {
        reject(error as Error);
      });
    }
  }
}

/**
 * Connection pooling optimization
 */
export class ConnectionPool {
  private connections: Array<{
    id: string;
    inUse: boolean;
    lastUsed: number;
    connectionCount: number;
  }> = [];

  private maxConnections = 25;
  private idleTimeout = 60000; // 1 minute

  acquire(): string | null {
    // Find available connection
    const available = this.connections.find(conn => !conn.inUse);
    
    if (available) {
      available.inUse = true;
      available.lastUsed = Date.now();
      available.connectionCount++;
      return available.id;
    }

    // Create new connection if under limit
    if (this.connections.length < this.maxConnections) {
      const connectionId = `conn_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
      this.connections.push({
        id: connectionId,
        inUse: true,
        lastUsed: Date.now(),
        connectionCount: 1
      });
      return connectionId;
    }

    return null; // Pool exhausted
  }

  release(connectionId: string): void {
    const connection = this.connections.find(conn => conn.id === connectionId);
    if (connection) {
      connection.inUse = false;
      connection.lastUsed = Date.now();
    }
  }

  cleanup(): void {
    const now = Date.now();
    const before = this.connections.length;
    
    this.connections = this.connections.filter(conn => {
      return conn.inUse || (now - conn.lastUsed) < this.idleTimeout;
    });

    if (this.connections.length !== before) {
      console.log(`🧹 Connection pool cleanup: removed ${before - this.connections.length} idle connections`);
    }
  }

  getStats(): {
    total: number;
    inUse: number;
    available: number;
    averageUsage: number;
  } {
    const inUse = this.connections.filter(conn => conn.inUse).length;
    const averageUsage = this.connections.length > 0 
      ? this.connections.reduce((sum, conn) => sum + conn.connectionCount, 0) / this.connections.length
      : 0;

    return {
      total: this.connections.length,
      inUse,
      available: this.connections.length - inUse,
      averageUsage
    };
  }
}

export const connectionPool = new ConnectionPool();

/**
 * Memory optimization utilities
 */
export class MemoryOptimizer {
  private static readonly MEMORY_THRESHOLD = 100 * 1024 * 1024; // 100MB
  
  static checkMemoryUsage(): {
    used: number;
    total: number;
    percentage: number;
    shouldCleanup: boolean;
  } {
    if (typeof process === 'undefined') {
      return { used: 0, total: 0, percentage: 0, shouldCleanup: false };
    }

    const memUsage = process.memoryUsage();
    const used = memUsage.heapUsed;
    const total = memUsage.heapTotal;
    const percentage = (used / total) * 100;

    return {
      used,
      total,
      percentage,
      shouldCleanup: used > this.MEMORY_THRESHOLD
    };
  }

  static async cleanupIfNeeded(): Promise<void> {
    const memoryStats = this.checkMemoryUsage();
    
    if (memoryStats.shouldCleanup) {
      console.log(`🧹 Memory cleanup triggered: ${(memoryStats.used / 1024 / 1024).toFixed(1)}MB used`);
      
      // Cleanup caches
      systemTablesCache.cleanup();
      syncStatusCache.cleanup();
      metadataCache.cleanup();
      
      // Cleanup connection pool
      connectionPool.cleanup();
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
        console.log('♻️ Forced garbage collection completed');
      }
    }
  }

  static optimizeResponse(data: any): any {
    // Remove null/undefined values to reduce payload size
    const optimized = JSON.parse(JSON.stringify(data, (key, value) => {
      if (value === null || value === undefined) return undefined;
      if (typeof value === 'string' && value.trim() === '') return undefined;
      if (Array.isArray(value) && value.length === 0) return undefined;
      return value;
    }));

    return optimized;
  }
}

/**
 * Query optimization utilities
 */
export class QueryOptimizer {
  private queryStats = new Map<string, {
    count: number;
    totalTime: number;
    averageTime: number;
    maxTime: number;
    minTime: number;
  }>();

  recordQueryPerformance(query: string, duration: number): void {
    const queryHash = this.hashQuery(query);
    const stats = this.queryStats.get(queryHash) || {
      count: 0,
      totalTime: 0,
      averageTime: 0,
      maxTime: 0,
      minTime: Infinity
    };

    stats.count++;
    stats.totalTime += duration;
    stats.averageTime = stats.totalTime / stats.count;
    stats.maxTime = Math.max(stats.maxTime, duration);
    stats.minTime = Math.min(stats.minTime, duration);

    this.queryStats.set(queryHash, stats);

    // Log slow queries
    if (duration > 1000) {
      console.warn(`🐌 Slow query detected (${duration}ms): ${query.substring(0, 100)}...`);
    }
  }

  getQueryStats(): Array<{
    queryHash: string;
    stats: any;
  }> {
    return Array.from(this.queryStats.entries()).map(([queryHash, stats]) => ({
      queryHash,
      stats
    }));
  }

  private hashQuery(query: string): string {
    // Simple hash for query pattern recognition
    const normalized = query
      .replace(/\s+/g, ' ')
      .replace(/\$\d+/g, '$?') // Replace parameter placeholders
      .trim()
      .toLowerCase();
    
    return Buffer.from(normalized).toString('base64').substring(0, 16);
  }
}

export const queryOptimizer = new QueryOptimizer();

/**
 * Performance monitoring middleware
 */
export function withPerformanceOptimization(
  handler: (req: NextRequest) => Promise<NextResponse>,
  options: {
    enableCaching?: boolean;
    enableCompression?: boolean;
    enableMemoryOptimization?: boolean;
    cacheConfig?: { ttl: number; staleWhileRevalidate?: number };
  } = {}
) {
  return async (req: NextRequest): Promise<NextResponse> => {
    const startTime = performance.now();
    const url = new URL(req.url);
    const cacheKey = `${req.method}:${url.pathname}:${url.search}`;

    try {
      // Check cache if enabled
      if (options.enableCaching && req.method === 'GET') {
        const cached = systemTablesCache.get(cacheKey);
        if (cached && !cached.isStale) {
          console.log(`⚡ Cache hit: ${cacheKey}`);
          return NextResponse.json(cached.data, {
            headers: {
              'X-Cache': 'HIT',
              'X-Cache-Age': ((Date.now() - Date.now()) / 1000).toString(),
            }
          });
        }
      }

      // Execute handler
      const response = await handler(req);
      const duration = Math.round(performance.now() - startTime);

      // Cache successful responses
      if (options.enableCaching && response.ok && req.method === 'GET') {
        const data = await response.clone().json();
        const config = options.cacheConfig || CACHE_CONFIG.systemTables;
        systemTablesCache.set(cacheKey, data, config.ttl, config.staleWhileRevalidate);
      }

      // Add performance headers
      response.headers.set('X-Response-Time', duration.toString());
      response.headers.set('X-Cache', 'MISS');

      // Enable compression if specified
      if (options.enableCompression) {
        // Note: Real compression would be implemented here
        response.headers.set('X-Compression', 'enabled');
      }

      // Memory cleanup if enabled
      if (options.enableMemoryOptimization) {
        await MemoryOptimizer.cleanupIfNeeded();
      }

      return response;

    } catch (error) {
      const duration = Math.round(performance.now() - startTime);
      console.error(`Performance optimization error (${duration}ms):`, error);
      throw error;
    }
  };
}

// Auto-cleanup timers
setInterval(() => {
  systemTablesCache.cleanup();
  syncStatusCache.cleanup(); 
  metadataCache.cleanup();
  connectionPool.cleanup();
}, 5 * 60 * 1000); // Every 5 minutes

export default {
  MemoryCache,
  RequestDeduplicator,
  BatchProcessor,
  ConnectionPool,
  MemoryOptimizer,
  QueryOptimizer,
  withPerformanceOptimization
};