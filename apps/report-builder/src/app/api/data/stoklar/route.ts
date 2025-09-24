import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const search = searchParams.get('search');

    const offset = (page - 1) * limit;

    // Build WHERE clause for search functionality
    let whereClause = '';
    let queryParams: any[] = [];
    
    if (search) {
      whereClause = `WHERE 
        sto_kod ILIKE $1 OR 
        sto_isim ILIKE $1 OR 
        sto_uretici_kodu ILIKE $1 OR 
        bar_kodu ILIKE $1 OR 
        sto_marka ILIKE $1`;
      queryParams.push(`%${search}%`);
    }

    // Count total records
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM raw_stoklar
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query - stoklar columns appear to be lowercase based on mock data
    const dataQuery = `
      SELECT 
        sto_kod,
        sto_isim,
        sto_uretici_kodu,
        bar_kodu,
        sto_marka,
        sto_doviz_cinsi,
        sto_urun_sorkod,
        sto_kat1_adi,
        sto_kat2_adi,
        sto_kat3_adi
      FROM raw_stoklar
      ${whereClause}
      ORDER BY sto_kod ASC
      LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
    `;

    queryParams.push(limit, offset);
    
    const dataResult = await executeQuery(dataQuery, queryParams);

    const totalPages = Math.ceil(totalRecords / limit);

    return NextResponse.json({
      success: true,
      data: {
        records: dataResult.rows,
        pagination: {
          currentPage: page,
          pageSize: limit,
          totalRecords,
          totalPages
        }
      }
    });

  } catch (error: any) {
    console.error('Stoklar API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Database connection failed',
        message: error.message
      },
      { status: 500 }
    );
  }
}