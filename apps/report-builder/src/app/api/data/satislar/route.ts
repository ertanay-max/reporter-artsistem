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
        "fatNo" ILIKE $1 OR 
        "carI_KODU" ILIKE $1 OR 
        "carI_UNVANI" ILIKE $1 OR 
        "stoK_KODU" ILIKE $1 OR 
        "stoK_ADI" ILIKE $1`;
      queryParams.push(`%${search}%`);
    }

    // Count total records with proper column quoting
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM raw_satislar
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query with properly quoted mixed-case column names
    const dataQuery = `
      SELECT 
        seri,
        "fatNo",
        tarih,
        yil,
        ay,
        gun,
        vade,
        "carI_KODU",
        "carI_UNVANI",
        satici,
        temsilci,
        marka,
        "temelKat",
        kat1,
        kat2,
        kat3,
        kat4,
        kat5,
        "stoK_KODU",
        "stoK_ADI",
        miktar,
        doviz,
        alis,
        satis,
        "usD_ALIS",
        "usD_SATIS",
        "satiS_TUTAR",
        "b_KAR",
        "toplaM_KAR",
        kaynak,
        vkn,
        "sevK_ILCE",
        "sevK_IL",
        "sevK_ULKE",
        "carI_ILCE",
        "carI_IL",
        "carI_ULKE",
        "depO_NO",
        "stH_ADR_NO",
        "tesliM_TURU"
      FROM raw_satislar
      ${whereClause}
      ORDER BY "fatNo" DESC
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
    console.error('Satislar API error:', error);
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