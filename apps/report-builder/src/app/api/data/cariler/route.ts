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
        cari_kod ILIKE $1 OR 
        cari_unvan ILIKE $1 OR 
        cari_vdaire_no ILIKE $1 OR 
        cari_temsilci_kodu ILIKE $1 OR 
        adr_il ILIKE $1`;
      queryParams.push(`%${search}%`);
    }

    // Count total records
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM raw_cariler
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query - cariler columns appear to be lowercase based on mock data
    const dataQuery = `
      SELECT 
        cari_kod,
        cari_unvan,
        cari_vdaire_no,
        cari_temsilci_kodu,
        adr_il,
        cari_doviz_cinsi,
        sync_status
      FROM raw_cariler
      ${whereClause}
      ORDER BY cari_kod ASC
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
    console.error('Cariler API error:', error);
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