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
  applied_filters?: {
    kategori1?: string;
    kategori2?: string;
    kategori3?: string;
  };
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search');
    const limit = parseInt(searchParams.get('limit') || '50');
    const page = parseInt(searchParams.get('page') || '1');
    
    // Category filtering parameters
    const kategori1 = searchParams.get('kategori1');
    const kategori2 = searchParams.get('kategori2');
    const kategori3 = searchParams.get('kategori3');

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
    let paramIndex = 1;
    
    if (search && search.trim()) {
      // Use ILIKE for case-insensitive search with Turkish character support
      whereClause += ` AND name ILIKE $${paramIndex}`;
      queryParams.push(`%${search.trim()}%`);
      paramIndex++;
    }

    // Add category filtering to WHERE clause
    if (kategori1 || kategori2 || kategori3) {
      whereClause += ` AND EXISTS (
        SELECT 1 FROM categories c 
        WHERE c.sto_marka = brands.name
      `;
      
      if (kategori1) {
        whereClause += ` AND c.kategori_1 = $${paramIndex}`;
        queryParams.push(kategori1);
        paramIndex++;
      }
      
      if (kategori2) {
        whereClause += ` AND c.kategori_2 = $${paramIndex}`;
        queryParams.push(kategori2);
        paramIndex++;
      }
      
      if (kategori3) {
        whereClause += ` AND c.kategori_3 = $${paramIndex}`;
        queryParams.push(kategori3);
        paramIndex++;
      }
      
      whereClause += ')';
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
      const searchTerm = `%${search.trim()}%`;
      const searchPrefix = `${search.trim()}%`;
      
      orderClause = `ORDER BY 
        CASE 
          WHEN name ILIKE $${paramIndex} THEN 1  -- Exact match gets highest score
          WHEN name ILIKE $${paramIndex + 1} THEN 2  -- Prefix match gets medium score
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
        LIMIT $${paramIndex + 2} OFFSET $${paramIndex + 3}
      `;
      
      // Parameters: existing params + search_term, search_prefix, limit, offset
      dataParams = [...queryParams, searchTerm, searchPrefix, limit, offset];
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
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;
      
      // Parameters: existing params + limit, offset
      dataParams = [...queryParams, limit, offset];
    }
    
    const dataResult = await executeQuery<Brand>(dataQuery, dataParams);

    const totalPages = Math.ceil(totalRecords / limit);

    // Build applied filters object
    const appliedFilters: any = {};
    if (kategori1) appliedFilters.kategori1 = kategori1;
    if (kategori2) appliedFilters.kategori2 = kategori2;
    if (kategori3) appliedFilters.kategori3 = kategori3;

    const response: BrandsResponse = {
      brands: dataResult.rows,
      total: totalRecords,
      ...(search && { search: search.trim() }),
      ...(Object.keys(appliedFilters).length > 0 && { applied_filters: appliedFilters })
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