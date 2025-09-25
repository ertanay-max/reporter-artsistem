import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface Cari {
  cari_kod: string;
  cari_unvan: string;
  cari_doviz_cinsi: string;
  // Transaction stats for enhanced ranking
  total_transactions?: number;
  last_3_months_count?: number;
  last_transaction_date?: string;
}

interface CarilerResponse {
  cariler: Cari[];
  total: number;
  search?: string;
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search');
    const limit = parseInt(searchParams.get('limit') || '50');
    const page = parseInt(searchParams.get('page') || '1');

    // Validate limit parameter
    if (limit > 500) {
      return NextResponse.json(
        {
          success: false,
          error: 'Limit cannot exceed 500',
          message: 'Maximum limit is 500 records per request'
        },
        { status: 400 }
      );
    }

    const offset = (page - 1) * limit;

    // Build WHERE clause for search functionality with Turkish character support
    let whereClause = '';
    let queryParams: any[] = [];
    
    if (search && search.trim()) {
      // Use ILIKE for case-insensitive search with Turkish character support
      // Search both cari_kod and cari_unvan fields
      whereClause = 'WHERE (c.cari_kod ILIKE $1 OR c.cari_unvan ILIKE $1 OR cts.cari_unvan ILIKE $1)';
      queryParams.push(`%${search.trim()}%`);
    }

    // Count total records from transaction stats table (more accurate)
    const countQuery = `
      SELECT COUNT(DISTINCT c.cari_kod) as total 
      FROM raw_cariler c
      LEFT JOIN cari_transaction_stats cts ON c.cari_kod = cts.cari_kod
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query - now with transaction-based ranking
    let dataQuery: string;
    let dataParams: any[] = [...queryParams];
    
    if (search && search.trim()) {
      // When searching, prioritize by:
      // 1. Exact match on code/name
      // 2. Prefix match
      // 3. Transaction count (recent activity weighs more)
      // 4. Contains match
      dataQuery = `
        WITH ranked_cariler AS (
          SELECT 
            c.cari_kod,
            COALESCE(cts.cari_unvan, c.cari_unvan) as cari_unvan,
            c.cari_doviz_cinsi,
            COALESCE(cts.total_transactions, 0) as total_transactions,
            COALESCE(cts.last_3_months_count, 0) as last_3_months_count,
            cts.last_transaction_date,
            -- Enhanced relevance scoring with transaction weight
            CASE 
              WHEN UPPER(c.cari_kod) = UPPER($2) THEN 1000000  -- Exact match on code gets absolute highest priority
              WHEN UPPER(c.cari_unvan) = UPPER($2) THEN 999999  -- Exact match on name
              WHEN c.cari_kod ILIKE $3 THEN 500000 + COALESCE(cts.last_3_months_count, 0) * 10  -- Prefix match on code + recent activity
              WHEN c.cari_unvan ILIKE $3 THEN 400000 + COALESCE(cts.last_3_months_count, 0) * 10  -- Prefix match on name + recent activity
              WHEN c.cari_kod ILIKE $1 THEN 100000 + COALESCE(cts.total_transactions, 0)  -- Contains in code + total transactions
              WHEN c.cari_unvan ILIKE $1 THEN 50000 + COALESCE(cts.total_transactions, 0)  -- Contains in name + total transactions
              ELSE COALESCE(cts.total_transactions, 0)  -- Just transaction count for other matches
            END as relevance_score
          FROM raw_cariler c
          LEFT JOIN cari_transaction_stats cts ON c.cari_kod = cts.cari_kod
          WHERE (c.cari_kod ILIKE $1 OR c.cari_unvan ILIKE $1 OR cts.cari_unvan ILIKE $1)
        )
        SELECT 
          cari_kod,
          cari_unvan,
          cari_doviz_cinsi,
          total_transactions,
          last_3_months_count,
          last_transaction_date
        FROM ranked_cariler
        ORDER BY 
          relevance_score DESC,
          last_3_months_count DESC,  -- Recent activity as secondary sort
          total_transactions DESC,    -- Total activity as tertiary sort
          cari_kod ASC               -- Alphabetical as final sort
        LIMIT $4 OFFSET $5
      `;
      
      // Parameters: contains_match, exact_match, prefix_match, limit, offset
      dataParams = [`%${search.trim()}%`, search.trim(), `${search.trim()}%`, limit, offset];
    } else {
      // When not searching, show most active cariler first (better UX)
      dataQuery = `
        SELECT 
          c.cari_kod,
          COALESCE(cts.cari_unvan, c.cari_unvan) as cari_unvan,
          c.cari_doviz_cinsi,
          COALESCE(cts.total_transactions, 0) as total_transactions,
          COALESCE(cts.last_3_months_count, 0) as last_3_months_count,
          cts.last_transaction_date
        FROM raw_cariler c
        LEFT JOIN cari_transaction_stats cts ON c.cari_kod = cts.cari_kod
        ORDER BY 
          cts.last_3_months_count DESC NULLS LAST,  -- Most recently active first
          cts.total_transactions DESC NULLS LAST,   -- Then by total activity
          c.cari_kod ASC                            -- Then alphabetically
        LIMIT $1 OFFSET $2
      `;
      
      // Parameters: limit, offset
      dataParams = [limit, offset];
    }
    
    const dataResult = await executeQuery<Cari>(dataQuery, dataParams);

    const totalPages = Math.ceil(totalRecords / limit);

    // Format response with transaction data
    const formattedCariler = dataResult.rows.map(cari => ({
      cari_kod: cari.cari_kod,
      cari_unvan: cari.cari_unvan,
      cari_doviz_cinsi: cari.cari_doviz_cinsi,
      // Include transaction stats for UI display
      total_transactions: cari.total_transactions || 0,
      last_3_months_count: cari.last_3_months_count || 0,
      last_transaction_date: cari.last_transaction_date
    }));

    const response: CarilerResponse = {
      cariler: formattedCariler,
      total: totalRecords,
      ...(search && { search: search.trim() })
    };

    // Add caching headers for performance (3 minutes cache for dynamic data)
    const headers = {
      'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=60',
      'Content-Type': 'application/json; charset=utf-8'
    };

    return NextResponse.json({
      success: true,
      data: response,
      pagination: {
        currentPage: page,
        pageSize: limit,
        totalRecords,
        totalPages
      }
    }, { headers });

  } catch (error: any) {
    console.error('Cariler Filter API error:', error);
    
    // Enhanced error handling with specific error types
    let errorMessage = 'Database connection failed';
    let statusCode = 500;

    if (error.message.includes('timeout')) {
      errorMessage = 'Request timeout - please try again';
      statusCode = 408;
    } else if (error.message.includes('connection')) {
      errorMessage = 'Database connection error';
      statusCode = 503;
    } else if (error.message.includes('syntax')) {
      errorMessage = 'Invalid search parameters';
      statusCode = 400;
    } else if (error.message.includes('cari_transaction_stats')) {
      // Handle case where stats table doesn't exist - fallback to basic query
      console.warn('Transaction stats table not found, using fallback query');
      // Could implement fallback logic here
      errorMessage = 'Transaction statistics not available';
      statusCode = 503;
    }

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
        message: error.message,
        timestamp: new Date().toISOString()
      },
      { status: statusCode }
    );
  }
}

// OPTIONS method for CORS support
export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    }
  );
}