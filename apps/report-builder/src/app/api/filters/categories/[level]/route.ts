import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface CategoryFilterItem {
  id: string;
  name: string;
  slug: string;
  full_path: string;
  record_count: number;
  parent_id?: string;
}

interface CategoryFilterResponse {
  categories: CategoryFilterItem[];
  total: number;
  level: number;
  applied_filters: {
    brands?: string[];
    kategori1?: string;
    kategori2?: string;
    kategori3?: string;
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ level: string }> }
) {
  try {
    // Fix for Next.js 15: await params before accessing properties
    const { level: levelParam } = await params;
    const level = parseInt(levelParam);
    
    // Validate level parameter
    if (![1, 2, 3].includes(level)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid level parameter',
          message: 'Level must be 1, 2, or 3'
        },
        { status: 400 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const brands = searchParams.get('brands')?.split(',').filter(Boolean) || [];
    const kategori1 = searchParams.get('kategori1');
    const kategori2 = searchParams.get('kategori2');
    const kategori3 = searchParams.get('kategori3');
    const limit = parseInt(searchParams.get('limit') || '100');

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

    // Build the applied filters object
    const appliedFilters: any = {};
    if (brands.length > 0) appliedFilters.brands = brands;
    if (kategori1) appliedFilters.kategori1 = kategori1;
    if (kategori2) appliedFilters.kategori2 = kategori2;
    if (kategori3) appliedFilters.kategori3 = kategori3;

    let query: string;
    let queryParams: any[] = [];
    let paramIndex = 1;

    if (level === 1) {
      // Level 1 categories - optionally filtered by brands
      query = `
        WITH level1_categories AS (
          SELECT 
            h.id::text as id,
            h.name,
            COALESCE(h.slug, '') as slug,
            h.full_path,
            COALESCE(h.item_count, 0) as record_count,
            NULL::text as parent_id,
            1 as sort_order
          FROM category_hierarchy h
          WHERE h.level = 1
      `;

      // Add brand filtering if specified
      if (brands.length > 0) {
        query += `
            AND EXISTS (
              SELECT 1 FROM categories c 
              JOIN brands b ON b.name = c.sto_marka
              WHERE c.kategori_1 = h.name 
              AND b.id::text = ANY($${paramIndex})
            )
        `;
        queryParams.push(brands);
        paramIndex++;
      }

      query += `
        ), all_category AS (
          SELECT 
            'all' as id,
            'Tümü' as name,
            'all' as slug,
            'Tümü' as full_path,
            (SELECT COUNT(*) FROM categories${brands.length > 0 ? ' c JOIN brands b ON b.name = c.sto_marka WHERE b.id::text = ANY($1)' : ''}) as record_count,
            NULL::text as parent_id,
            0 as sort_order
        )
        SELECT id, name, slug, full_path, record_count, parent_id FROM level1_categories
        UNION ALL
        SELECT id, name, slug, full_path, record_count, parent_id FROM all_category
      `;

    } else if (level === 2) {
      // Level 2 categories - filtered by Level 1 + optionally by brands
      if (!kategori1) {
        return NextResponse.json(
          {
            success: false,
            error: 'Missing kategori1 parameter',
            message: 'Level 2 categories require kategori1 filter'
          },
          { status: 400 }
        );
      }

      query = `
        WITH level2_categories AS (
          SELECT 
            h.id::text as id,
            h.name,
            COALESCE(h.slug, '') as slug,
            h.full_path,
            COALESCE(h.item_count, 0) as record_count,
            h.parent_id::text as parent_id,
            1 as sort_order
          FROM category_hierarchy h
          JOIN category_hierarchy h1 ON h1.id = h.parent_id AND h1.level = 1
          WHERE h.level = 2 AND h1.name = $${paramIndex}
      `;
      queryParams.push(kategori1);
      paramIndex++;

      // Add brand filtering if specified
      if (brands.length > 0) {
        query += `
            AND EXISTS (
              SELECT 1 FROM categories c 
              JOIN brands b ON b.name = c.sto_marka
              WHERE c.kategori_1 = h1.name 
              AND c.kategori_2 = h.name
              AND b.id::text = ANY($${paramIndex})
            )
        `;
        queryParams.push(brands);
        paramIndex++;
      }

      query += `
        ), all_category AS (
          SELECT 
            'all' as id,
            'Tümü' as name,
            'all' as slug,
            'Tümü' as full_path,
            (SELECT COUNT(*) FROM categories c${brands.length > 0 ? ' JOIN brands b ON b.name = c.sto_marka' : ''} WHERE c.kategori_1 = $${paramIndex}${brands.length > 0 ? ' AND b.id::text = ANY($' + (paramIndex + 1) + ')' : ''}) as record_count,
            (SELECT h1.id::text FROM category_hierarchy h1 WHERE h1.level = 1 AND h1.name = $${paramIndex + (brands.length > 0 ? 2 : 1)}) as parent_id,
            0 as sort_order
        )
        SELECT id, name, slug, full_path, record_count, parent_id FROM level2_categories
        UNION ALL
        SELECT id, name, slug, full_path, record_count, parent_id FROM all_category
      `;
      queryParams.push(kategori1);
      paramIndex++;
      
      if (brands.length > 0) {
        queryParams.push(brands);
        paramIndex++;
      }
      
      queryParams.push(kategori1);
      paramIndex++;

    } else if (level === 3) {
      // Level 3 categories - filtered by Level 1,2 + optionally by brands
      if (!kategori1 || !kategori2) {
        return NextResponse.json(
          {
            success: false,
            error: 'Missing kategori1 or kategori2 parameter',
            message: 'Level 3 categories require both kategori1 and kategori2 filters'
          },
          { status: 400 }
        );
      }

      query = `
        WITH level3_categories AS (
          SELECT 
            h.id::text as id,
            h.name,
            COALESCE(h.slug, '') as slug,
            h.full_path,
            COALESCE(h.item_count, 0) as record_count,
            h.parent_id::text as parent_id,
            1 as sort_order
          FROM category_hierarchy h
          JOIN category_hierarchy h2 ON h2.id = h.parent_id AND h2.level = 2
          JOIN category_hierarchy h1 ON h1.id = h2.parent_id AND h1.level = 1
          WHERE h.level = 3 
          AND h1.name = $${paramIndex}
          AND h2.name = $${paramIndex + 1}
      `;
      queryParams.push(kategori1, kategori2);
      paramIndex += 2;

      // Add brand filtering if specified
      if (brands.length > 0) {
        query += `
            AND EXISTS (
              SELECT 1 FROM categories c 
              JOIN brands b ON b.name = c.sto_marka
              WHERE c.kategori_1 = h1.name 
              AND c.kategori_2 = h2.name
              AND c.kategori_3 = h.name
              AND b.id::text = ANY($${paramIndex})
            )
        `;
        queryParams.push(brands);
        paramIndex++;
      }

      query += `
        ), all_category AS (
          SELECT 
            'all' as id,
            'Tümü' as name,
            'all' as slug,
            'Tümü' as full_path,
            (SELECT COUNT(*) FROM categories c${brands.length > 0 ? ' JOIN brands b ON b.name = c.sto_marka' : ''} WHERE c.kategori_1 = $${paramIndex} AND c.kategori_2 = $${paramIndex + 1}${brands.length > 0 ? ' AND b.id::text = ANY($' + (paramIndex + 2) + ')' : ''}) as record_count,
            (SELECT h2.id::text FROM category_hierarchy h2 
             JOIN category_hierarchy h1 ON h1.id = h2.parent_id 
             WHERE h2.level = 2 AND h1.name = $${paramIndex + (brands.length > 0 ? 3 : 2)} AND h2.name = $${paramIndex + (brands.length > 0 ? 4 : 3)}) as parent_id,
            0 as sort_order
        )
        SELECT id, name, slug, full_path, record_count, parent_id FROM level3_categories
        UNION ALL
        SELECT id, name, slug, full_path, record_count, parent_id FROM all_category
      `;
      queryParams.push(kategori1, kategori2);
      paramIndex += 2;
      
      if (brands.length > 0) {
        queryParams.push(brands);
        paramIndex++;
      }
      
      queryParams.push(kategori1, kategori2);
      paramIndex += 2;
    }

    // Wrap the query in a subquery for proper ordering
    query = `
      SELECT 
        final_results.id,
        final_results.name,
        final_results.slug,
        final_results.full_path,
        final_results.record_count,
        final_results.parent_id
      FROM (
        ${query}
      ) final_results
      ORDER BY 
        CASE WHEN final_results.name = 'Tümü' THEN 0 ELSE 1 END,
        final_results.record_count DESC,
        LOWER(final_results.name) ASC
      LIMIT $${paramIndex}
    `;
    queryParams.push(limit);

    // Enhanced logging for debugging
    console.log(`[Category Filter API] Level ${level} request:`, {
      level,
      brands: brands.length,
      kategori1,
      kategori2,
      kategori3,
      limit,
      paramCount: queryParams.length
    });

    // Execute the query with timeout and error handling
    const result = await executeQuery<{
      id: string;
      name: string;
      slug: string;
      full_path: string;
      record_count: number;
      parent_id: string | null;
    }>(query, queryParams, { timeout: 30000 });

    // Format the response
    const categories: CategoryFilterItem[] = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      full_path: row.full_path,
      record_count: parseInt(row.record_count.toString()),
      ...(row.parent_id && { parent_id: row.parent_id })
    }));

    const response: CategoryFilterResponse = {
      categories,
      total: categories.length,
      level,
      applied_filters: appliedFilters
    };

    // Add caching headers for performance (3 minutes cache)
    const headers = {
      'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=60',
      'Content-Type': 'application/json; charset=utf-8'
    };

    return NextResponse.json({
      success: true,
      data: response
    }, { headers });

  } catch (error: any) {
    console.error(`[Category Filter API] Level ${level} error:`, {
      error: error.message,
      stack: error.stack?.substring(0, 500),
      level,
      brands: brands?.length || 0,
      kategori1,
      kategori2,
      kategori3,
      timestamp: new Date().toISOString()
    });
    
    // Enhanced error handling with specific error types
    let errorMessage = 'Database connection failed';
    let statusCode = 500;

    if (error.message.includes('timeout') || error.message.includes('Query timeout')) {
      errorMessage = 'Query timeout - database is busy, please try again';
      statusCode = 408;
    } else if (error.message.includes('connection') || error.message.includes('ECONNREFUSED')) {
      errorMessage = 'Database connection error - service temporarily unavailable';
      statusCode = 503;
    } else if (error.message.includes('syntax') || error.message.includes('invalid')) {
      errorMessage = 'Invalid SQL query - check category hierarchy structure';
      statusCode = 400;
    } else if (error.message.includes('categories') || error.message.includes('category_hierarchy')) {
      errorMessage = 'Category data structure error - table may not exist';
      statusCode = 503;
    } else if (error.message.includes('ambiguous') || error.message.includes('column')) {
      errorMessage = 'Database query structure error - column reference issue';
      statusCode = 500;
    } else if (error.message.includes('UNION') || error.message.includes('ORDER BY')) {
      errorMessage = 'SQL query syntax error - UNION/ORDER BY issue';
      statusCode = 500;
    }

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
        message: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
        level,
        applied_filters: {
          ...(brands?.length > 0 && { brands }),
          ...(kategori1 && { kategori1 }),
          ...(kategori2 && { kategori2 }),
          ...(kategori3 && { kategori3 })
        },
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