import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface FilteredCategoryItem {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  parent_id?: string;
  children?: FilteredCategoryItem[];
  is_available: boolean;
  product_count: number;
  filtered_count: number;
  filter_reason?: string;
}

interface FilteredCategoriesResponse {
  categories: FilteredCategoryItem[];
  total: number;
  filtered_total: number;
  applied_filters: {
    brands?: string[];
    cariler?: string[];
    date_range?: {
      start_date?: string;
      end_date?: string;
    };
  };
  hierarchical: FilteredCategoryItem[];
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search');
    const flat = searchParams.get('flat') === 'true';
    // Parse and validate limit parameter with safety checks
    const limitParam = searchParams.get('limit');
    const limit = limitParam && limitParam.trim() !== '' ? parseInt(limitParam, 10) : 500;
    
    // Filter parameters
    const brandIds = searchParams.get('brands')?.split(',').filter(id => id.trim()) || [];
    const cariCodes = searchParams.get('cariler')?.split(',').filter(code => code.trim()) || [];
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');

    // Validate limit parameter
    if (isNaN(limit) || limit < 1) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid limit parameter',
          message: 'Limit must be a positive integer'
        },
        { status: 400 }
      );
    }
    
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

    // If no filters are applied, use the basic categories endpoint logic
    if (brandIds.length === 0 && cariCodes.length === 0 && !startDate && !endDate) {
      // Get all categories without filters
      let whereClause = '';
      let queryParams: any[] = [];
      
      if (search && search.trim()) {
        whereClause = `AND (sto_kat1_adi ILIKE $1 OR sto_kat2_adi ILIKE $1 OR sto_kat3_adi ILIKE $1)`;
        queryParams.push(`%${search.trim()}%`);
      }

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
          ${whereClause}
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
          ${whereClause}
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
          ${whereClause}
          GROUP BY sto_kat2_adi, sto_kat3_adi
        )
        SELECT 
          name,
          level,
          parent_id,
          product_count,
          product_count as filtered_count,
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
        filtered_count: number;
        is_available: boolean;
      }>(categoriesQuery, queryParams);

      // Create filtered categories with safe integer parsing
      const flatCategories: FilteredCategoryItem[] = dataResult.rows.map((row) => {
        // Safely parse integers with fallback to 0
        const productCount = typeof row.product_count === 'number' ? row.product_count : 
                           parseInt(String(row.product_count), 10) || 0;
        const filteredCount = typeof row.filtered_count === 'number' ? row.filtered_count :
                            parseInt(String(row.filtered_count), 10) || 0;
        
        return {
          id: `${row.level}_${row.parent_id || 'root'}_${row.name}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
          name: row.name,
          level: row.level,
          parent_id: row.parent_id || undefined,
          product_count: productCount,
          filtered_count: filteredCount,
          is_available: true,
          children: []
        };
      });

      const response: FilteredCategoriesResponse = {
        categories: flatCategories,
        total: flatCategories.length,
        filtered_total: flatCategories.length,
        applied_filters: {},
        hierarchical: flat ? [] : buildFilteredHierarchy(flatCategories)
      };

      const headers = {
        'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=60',
        'Content-Type': 'application/json; charset=utf-8'
      };

      return NextResponse.json({
        success: true,
        data: response
      }, { headers });
    }

    // TODO: Implement complex filtering with brands, cariler, and dates
    // For now, return error indicating this feature is in development
    return NextResponse.json({
      success: false,
      error: 'Advanced filtering not yet implemented',
      message: 'Brand, cari, and date filtering will be implemented in the next version',
      applied_filters: {
        ...(brandIds.length > 0 && { brands: brandIds }),
        ...(cariCodes.length > 0 && { cariler: cariCodes }),
        ...((startDate || endDate) && {
          date_range: {
            ...(startDate && { start_date: startDate }),
            ...(endDate && { end_date: endDate })
          }
        })
      }
    }, { status: 501 });

  } catch (error: any) {
    console.error('Filtered Categories API error:', error);
    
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
      errorMessage = 'Invalid filter parameters';
      statusCode = 400;
    } else if (error.message.includes('raw_stoklar')) {
      errorMessage = 'Stock table not available';
      statusCode = 503;
    } else if (error.message.includes('raw_satislar')) {
      errorMessage = 'Sales table not available for date/cari filtering';
      statusCode = 503;
    }

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
        message: error.message,
        timestamp: new Date().toISOString(),
        applied_filters: {
          brands: request.nextUrl.searchParams.get('brands')?.split(',') || [],
          cariler: request.nextUrl.searchParams.get('cariler')?.split(',') || [],
          date_range: {
            start_date: request.nextUrl.searchParams.get('start_date'),
            end_date: request.nextUrl.searchParams.get('end_date')
          }
        }
      },
      { status: statusCode }
    );
  }
}

// Helper function to build hierarchical structure for filtered categories
function buildFilteredHierarchy(categories: FilteredCategoryItem[]): FilteredCategoryItem[] {
  const categoryMap = new Map<string, FilteredCategoryItem>();
  const rootCategories: FilteredCategoryItem[] = [];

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

  // Sort at each level - prioritize available categories
  const sortCategories = (cats: FilteredCategoryItem[]): FilteredCategoryItem[] => {
    return cats.sort((a, b) => {
      // First sort by availability
      if (a.is_available !== b.is_available) {
        return b.is_available ? 1 : -1;
      }
      
      // Then by filtered count (for available categories)
      if (a.is_available && b.is_available && a.filtered_count !== b.filtered_count) {
        return b.filtered_count - a.filtered_count;
      }
      
      // Finally by name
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