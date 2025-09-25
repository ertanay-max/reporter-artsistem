import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface Brand {
  id: number;
  name: string;
  record_count: number;
  is_active: boolean;
}

interface BrandsResponse {
  brands: Brand[];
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
    let whereClause = 'WHERE is_active = true';
    let queryParams: any[] = [];
    
    if (search && search.trim()) {
      // Use ILIKE for case-insensitive search with Turkish character support
      whereClause += ' AND name ILIKE $1';
      queryParams.push(`%${search.trim()}%`);
    }

    // Count total records - using optimized query from brands-api-queries.sql
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM brands
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query - optimized for performance with proper ordering
    // Using relevance scoring for search results similar to brands-api-queries.sql
    let orderClause = 'ORDER BY LOWER(name) ASC';
    
    let dataQuery: string;
    let dataParams: any[] = [...queryParams];
    
    if (search && search.trim()) {
      // When searching, order by relevance then alphabetically for better UX
      orderClause = `ORDER BY 
        CASE 
          WHEN name ILIKE $1 THEN 1  -- Exact match gets highest score
          WHEN name ILIKE $2 THEN 2  -- Prefix match gets medium score
          ELSE 3  -- Contains match gets lowest score
        END,
        LOWER(name) ASC`;
      
      dataQuery = `
        SELECT 
          id,
          name,
          record_count,
          is_active
        FROM brands
        ${whereClause}
        ${orderClause}
        LIMIT $3 OFFSET $4
      `;
      
      // Parameters: search_term, search_prefix, limit, offset
      dataParams = [`%${search.trim()}%`, `${search.trim()}%`, limit, offset];
    } else {
      // When not searching, order alphabetically for better user experience
      orderClause = 'ORDER BY LOWER(name) ASC';
      
      dataQuery = `
        SELECT 
          id,
          name,
          record_count,
          is_active
        FROM brands
        ${whereClause}
        ${orderClause}
        LIMIT $1 OFFSET $2
      `;
      
      // Parameters: limit, offset
      dataParams = [limit, offset];
    }
    
    const dataResult = await executeQuery<Brand>(dataQuery, dataParams);

    const totalPages = Math.ceil(totalRecords / limit);

    const response: BrandsResponse = {
      brands: dataResult.rows,
      total: totalRecords,
      ...(search && { search: search.trim() })
    };

    // Add caching headers for performance (5 minutes cache)
    const headers = {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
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
    console.error('Brands API error:', error);
    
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