/**
 * Inventory (Envanter) Data API Endpoint (/api/data/inventory)
 * Enhanced with compression and performance optimizations for large datasets
 */

import { NextRequest, NextResponse } from 'next/server';
import { gzip } from 'zlib';
import { promisify } from 'util';
import { query, testConnection } from '../../../../../lib/database-simple';
import { handlePreflightRequest, createCorsResponse, getCorsHeaders } from '../../../../lib/cors';

const gzipAsync = promisify(gzip);

// Handle preflight OPTIONS requests
export async function OPTIONS(request: NextRequest) {
  return handlePreflightRequest(request);
}

export async function GET(request: NextRequest) {
  const startTime = Date.now();
  const requestId = `req_${startTime}_${Math.random().toString(36).substr(2, 9)}`;
  
  try {
    // Test database connection first
    await testConnection();
    
    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = Math.min(parseInt(searchParams.get('pageSize') || '50'), 1000);
    const offset = (page - 1) * pageSize;
    
    // Smart column selection for inventory
    const requestedColumns = searchParams.get('columns');
    const columns = requestedColumns ? 
      requestedColumns.split(',').map(col => col.trim()) : 
      ['stok_kod', 'stok_adi', 'depo_kodu', 'miktar', 'rezerve_miktar', 'musait_miktar'];
    
    // Get available columns from raw_envanter table
    const columnCheckResult = await query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'raw_envanter' 
      AND table_schema = 'public'
    `);
    
    const availableColumns = columnCheckResult.rows.map(row => row.column_name);
    const safeColumns = columns.filter(col => availableColumns.includes(col));
    
    // If no valid columns, use first few available columns
    if (safeColumns.length === 0) {
      safeColumns.push(...availableColumns.slice(0, 6));
    }
    
    // Get total count
    const countResult = await query('SELECT COUNT(*) as total FROM raw_envanter');
    const totalRecords = parseInt(countResult.rows[0].total);
    
    // Get paginated data
    const dataQuery = `
      SELECT ${safeColumns.map(col => `"${col}"`).join(', ')}
      FROM raw_envanter 
      ORDER BY "${availableColumns.includes('id') ? 'id' : availableColumns[0]}"
      LIMIT $1 OFFSET $2
    `;
    
    const dataResult = await query(dataQuery, [pageSize, offset]);
    
    // Return response with actual data
    const response = {
      success: true,
      data: {
        records: dataResult.rows,
        pagination: {
          currentPage: page,
          pageSize: pageSize,
          totalRecords: totalRecords,
          totalPages: Math.ceil(totalRecords / pageSize),
          hasNext: page < Math.ceil(totalRecords / pageSize),
          hasPrev: page > 1
        },
        requestedColumns: safeColumns,
        availableColumns: availableColumns,
        queryExecuted: true
      },
      requestId,
      timing: {
        duration: Date.now() - startTime,
        timestamp: new Date().toISOString()
      }
    };

    // Check if client accepts gzip compression
    const acceptEncoding = request.headers.get('accept-encoding') || '';
    const shouldCompress = acceptEncoding.includes('gzip') && JSON.stringify(response).length > 1024;

    // Get CORS headers
    const origin = request.headers.get('origin');
    const corsHeaders = getCorsHeaders(origin);

    if (shouldCompress) {
      try {
        const jsonString = JSON.stringify(response);
        const compressed = await gzipAsync(jsonString);
        
        return new Response(compressed, {
          status: 200,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
            'Content-Encoding': 'gzip',
            'Content-Length': compressed.length.toString(),
            'Cache-Control': 'public, max-age=300', // 5 minute cache
            'X-Response-Size': jsonString.length.toString(),
            'X-Compressed-Size': compressed.length.toString(),
            'X-Compression-Ratio': (((jsonString.length - compressed.length) / jsonString.length) * 100).toFixed(1) + '%',
          },
        });
      } catch (compressionError) {
        console.warn('Compression failed:', compressionError);
      }
    }

    return createCorsResponse(response, request, {
      headers: {
        'Cache-Control': 'public, max-age=300',
      },
    });
    
  } catch (error) {
    const errorResponse = {
      success: false,
      data: null,
      error: {
        code: 'INVENTORY_QUERY_ERROR',
        message: 'Failed to retrieve inventory data',
        source: 'database',
        timestamp: new Date().toISOString(),
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      requestId,
      timing: {
        duration: Date.now() - startTime,
        timestamp: new Date().toISOString()
      }
    };

    return createCorsResponse(errorResponse, request, { status: 500 });
  }
}