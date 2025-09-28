import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface BrandsSyncResult {
  updated: number;
  inserted: number;
  deactivated: number;
  totalActive: number;
  totalProducts: number;
  duration: number;
}

/**
 * Sync brands table with current data from raw_stoklar
 * This endpoint updates the brands table to reflect the current state of products
 */
export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  try {
    console.log('Starting brands synchronization...');
    
    // Step 1: Update existing brands with current record counts
    const updateQuery = `
      UPDATE brands 
      SET 
          record_count = subquery.product_count,
          is_active = CASE 
              WHEN subquery.product_count > 0 THEN true 
              ELSE false 
          END,
          updated_at = CURRENT_TIMESTAMP
      FROM (
          SELECT 
              sto_marka,
              COUNT(*) as product_count
          FROM raw_stoklar 
          WHERE sto_marka IS NOT NULL 
            AND sto_marka <> ''
            AND TRIM(sto_marka) <> ''
          GROUP BY sto_marka
      ) AS subquery
      WHERE LOWER(TRIM(brands.name)) = LOWER(TRIM(subquery.sto_marka))
    `;
    
    const updateResult = await executeQuery(updateQuery);
    console.log(`Updated ${updateResult.rowCount} existing brands`);
    
    // Step 2: Insert new brands that don't exist
    const insertQuery = `
      INSERT INTO brands (name, record_count, is_active, created_at, updated_at)
      SELECT 
          TRIM(sto_marka) as brand_name,
          COUNT(*) as product_count,
          true as is_active,
          CURRENT_TIMESTAMP,
          CURRENT_TIMESTAMP
      FROM raw_stoklar 
      WHERE sto_marka IS NOT NULL 
        AND sto_marka <> ''
        AND TRIM(sto_marka) <> ''
        AND LOWER(TRIM(sto_marka)) NOT IN (
            SELECT LOWER(TRIM(name)) FROM brands
        )
      GROUP BY TRIM(sto_marka)
      HAVING COUNT(*) > 0
    `;
    
    const insertResult = await executeQuery(insertQuery);
    console.log(`Inserted ${insertResult.rowCount} new brands`);
    
    // Step 3: Deactivate brands that no longer have products
    const deactivateQuery = `
      UPDATE brands 
      SET 
          is_active = false,
          record_count = 0,
          updated_at = CURRENT_TIMESTAMP
      WHERE id NOT IN (
          SELECT DISTINCT b.id
          FROM brands b
          INNER JOIN raw_stoklar rs ON LOWER(TRIM(b.name)) = LOWER(TRIM(rs.sto_marka))
          WHERE rs.sto_marka IS NOT NULL 
            AND rs.sto_marka <> ''
            AND TRIM(rs.sto_marka) <> ''
      ) AND is_active = true
    `;
    
    const deactivateResult = await executeQuery(deactivateQuery);
    console.log(`Deactivated ${deactivateResult.rowCount} brands with no products`);
    
    // Step 4: Get final statistics
    const statsQuery = `
      SELECT 
        COUNT(*) FILTER (WHERE is_active = true) as active_brands,
        SUM(record_count) FILTER (WHERE is_active = true) as total_products
      FROM brands
    `;
    
    const statsResult = await executeQuery<{active_brands: number, total_products: number}>(statsQuery);
    const stats = statsResult.rows[0];
    
    const duration = Date.now() - startTime;
    
    const result: BrandsSyncResult = {
      updated: updateResult.rowCount || 0,
      inserted: insertResult.rowCount || 0,
      deactivated: deactivateResult.rowCount || 0,
      totalActive: stats.active_brands,
      totalProducts: stats.total_products,
      duration
    };
    
    console.log('Brands synchronization completed:', result);
    
    return NextResponse.json({
      success: true,
      message: 'Brands synchronization completed successfully',
      data: result,
      timestamp: new Date().toISOString()
    });
    
  } catch (error: any) {
    console.error('Brands synchronization error:', error);
    
    const duration = Date.now() - startTime;
    
    return NextResponse.json(
      {
        success: false,
        error: 'Brands synchronization failed',
        message: error.message,
        duration,
        timestamp: new Date().toISOString()
      },
      { status: 500 }
    );
  }
}

/**
 * Get brands synchronization status and statistics
 */
export async function GET() {
  try {
    const statsQuery = `
      SELECT 
        COUNT(*) as total_brands,
        COUNT(*) FILTER (WHERE is_active = true) as active_brands,
        COUNT(*) FILTER (WHERE is_active = false) as inactive_brands,
        SUM(record_count) FILTER (WHERE is_active = true) as total_products,
        MAX(updated_at) as last_sync,
        (
          SELECT COUNT(DISTINCT sto_marka) 
          FROM raw_stoklar 
          WHERE sto_marka IS NOT NULL 
            AND sto_marka <> '' 
            AND TRIM(sto_marka) <> ''
        ) as brands_in_raw_data
      FROM brands
    `;
    
    const result = await executeQuery<{
      total_brands: number;
      active_brands: number;
      inactive_brands: number;
      total_products: number;
      last_sync: string;
      brands_in_raw_data: number;
    }>(statsQuery);
    
    const stats = result.rows[0];
    
    // Check if sync is needed
    const syncNeeded = stats.active_brands !== stats.brands_in_raw_data;
    
    return NextResponse.json({
      success: true,
      data: {
        ...stats,
        syncNeeded,
        syncRecommended: syncNeeded || !stats.last_sync,
        lastSyncAge: stats.last_sync ? 
          Math.floor((Date.now() - new Date(stats.last_sync).getTime()) / (1000 * 60)) : null
      }
    });
    
  } catch (error: any) {
    console.error('Brands status check error:', error);
    
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to get brands status',
        message: error.message
      },
      { status: 500 }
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
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    }
  );
}