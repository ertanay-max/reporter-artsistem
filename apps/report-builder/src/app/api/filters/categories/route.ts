import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface CategoryItem {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  parent_id?: string;
  children?: CategoryItem[];
  is_available: boolean;
  product_count: number;
}

interface CategoriesResponse {
  categories: CategoryItem[];
  total: number;
  search?: string;
  hierarchical: CategoryItem[];
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search');
    const flat = searchParams.get('flat') === 'true';
    const limit = parseInt(searchParams.get('limit') || '500');
    const includeCount = searchParams.get('includeCount') !== 'false';

    // Validate limit parameter
    if (limit > 1000) {
      return NextResponse.json(
        {
          success: false,
          error: 'Limit cannot exceed 1000',
          message: 'Maximum limit is 1000 records per request'
        },
        { status: 400 }
      );
    }

    // Build WHERE clause for search functionality with Turkish character support
    let whereClause = '';
    let queryParams: any[] = [];
    
    if (search && search.trim()) {
      // Search across all category levels
      whereClause = `
        WHERE (
          sto_kat1_adi ILIKE $1 OR 
          sto_kat2_adi ILIKE $1 OR 
          sto_kat3_adi ILIKE $1
        )
      `;
      queryParams.push(`%${search.trim()}%`);
    }

    // Get category data with counts - simplified query
    const categoriesQuery = `
      WITH all_categories AS (
        -- Level 1 categories
        SELECT DISTINCT
          sto_kat1_adi as name,
          1 as level,
          NULL as parent_id,
          COUNT(*) as product_count
        FROM raw_stoklar
        WHERE sto_kat1_adi IS NOT NULL 
        AND TRIM(sto_kat1_adi) != ''
        ${search ? `AND (sto_kat1_adi ILIKE $1 OR sto_kat2_adi ILIKE $1 OR sto_kat3_adi ILIKE $1)` : ''}
        GROUP BY sto_kat1_adi
        
        UNION ALL
        
        -- Level 2 categories
        SELECT DISTINCT
          sto_kat2_adi as name,
          2 as level,
          sto_kat1_adi as parent_id,
          COUNT(*) as product_count
        FROM raw_stoklar
        WHERE sto_kat2_adi IS NOT NULL 
        AND TRIM(sto_kat2_adi) != ''
        AND sto_kat1_adi IS NOT NULL 
        AND TRIM(sto_kat1_adi) != ''
        ${search ? `AND (sto_kat1_adi ILIKE $1 OR sto_kat2_adi ILIKE $1 OR sto_kat3_adi ILIKE $1)` : ''}
        GROUP BY sto_kat1_adi, sto_kat2_adi
        
        UNION ALL
        
        -- Level 3 categories
        SELECT DISTINCT
          sto_kat3_adi as name,
          3 as level,
          sto_kat2_adi as parent_id,
          COUNT(*) as product_count
        FROM raw_stoklar
        WHERE sto_kat3_adi IS NOT NULL 
        AND TRIM(sto_kat3_adi) != ''
        AND sto_kat2_adi IS NOT NULL 
        AND TRIM(sto_kat2_adi) != ''
        ${search ? `AND (sto_kat1_adi ILIKE $1 OR sto_kat2_adi ILIKE $1 OR sto_kat3_adi ILIKE $1)` : ''}
        GROUP BY sto_kat2_adi, sto_kat3_adi
      )
      SELECT 
        name,
        level,
        parent_id,
        product_count,
        true as is_available
      FROM all_categories
      ORDER BY 
        level ASC, 
        COALESCE(parent_id, '') ASC,
        LOWER(name) ASC
      LIMIT $${queryParams.length + 1}
    `;

    queryParams.push(limit);
    const dataResult = await executeQuery<{
      name: string;
      level: 1 | 2 | 3;
      parent_id: string | null;
      product_count: number;
      is_available: boolean;
    }>(categoriesQuery, queryParams);

    // Create unique IDs for categories based on their path
    const flatCategories: CategoryItem[] = dataResult.rows.map((row, index) => ({
      id: `${row.level}_${row.parent_id || 'root'}_${row.name}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
      name: row.name,
      level: row.level,
      parent_id: row.parent_id || undefined,
      product_count: parseInt(row.product_count.toString()),
      is_available: row.is_available,
      children: []
    }));

    // If flat response requested, return as-is
    if (flat) {
      const response: CategoriesResponse = {
        categories: flatCategories,
        total: flatCategories.length,
        hierarchical: [],
        ...(search && { search: search.trim() })
      };

      const headers = {
        'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
        'Content-Type': 'application/json; charset=utf-8'
      };

      return NextResponse.json({
        success: true,
        data: response
      }, { headers });
    }

    // Build hierarchical structure
    const hierarchicalCategories = buildHierarchy(flatCategories);

    const response: CategoriesResponse = {
      categories: flatCategories,
      total: flatCategories.length,
      hierarchical: hierarchicalCategories,
      ...(search && { search: search.trim() })
    };

    // Add caching headers for performance (5 minutes cache)
    const headers = {
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=60',
      'Content-Type': 'application/json; charset=utf-8'
    };

    return NextResponse.json({
      success: true,
      data: response
    }, { headers });

  } catch (error: any) {
    console.error('Categories API error:', error);
    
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
    } else if (error.message.includes('raw_stoklar')) {
      errorMessage = 'Stock table not available';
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

// Helper function to build hierarchical structure
function buildHierarchy(categories: CategoryItem[]): CategoryItem[] {
  const categoryMap = new Map<string, CategoryItem>();
  const rootCategories: CategoryItem[] = [];

  // First, create a map of all categories
  categories.forEach(category => {
    categoryMap.set(category.id, { ...category, children: [] });
  });

  // Build the hierarchy
  categories.forEach(category => {
    const categoryItem = categoryMap.get(category.id)!;
    
    if (category.level === 1) {
      // Root level category
      rootCategories.push(categoryItem);
    } else {
      // Find parent and add as child
      const parentKey = Array.from(categoryMap.keys()).find(key => {
        const parentCategory = categoryMap.get(key)!;
        return parentCategory.name === category.parent_id && 
               parentCategory.level === (category.level - 1);
      });
      
      if (parentKey) {
        const parent = categoryMap.get(parentKey)!;
        parent.children!.push(categoryItem);
      }
    }
  });

  // Sort at each level
  const sortCategories = (cats: CategoryItem[]): CategoryItem[] => {
    return cats.sort((a, b) => {
      // Sort by product count (desc) then by name (asc)
      if (a.product_count !== b.product_count) {
        return b.product_count - a.product_count;
      }
      return a.name.localeCompare(b.name, 'tr-TR', { sensitivity: 'base' });
    }).map(cat => ({
      ...cat,
      children: cat.children ? sortCategories(cat.children) : []
    }));
  };

  return sortCategories(rootCategories);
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