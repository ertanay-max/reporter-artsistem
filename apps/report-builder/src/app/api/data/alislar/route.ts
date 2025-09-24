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
        "fT_SERI" ILIKE $1 OR 
        "eF_NO" ILIKE $1 OR 
        "carI_KOD" ILIKE $1 OR 
        "carI_ADI" ILIKE $1 OR 
        "stoK_KOD" ILIKE $1 OR 
        "stoK_ADI" ILIKE $1`;
      queryParams.push(`%${search}%`);
    }

    // Count total records with proper column quoting
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM raw_alislar
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query with properly quoted mixed-case column names
    const dataQuery = `
      SELECT 
        db,
        donem,
        yil,
        ay,
        tarih,
        seri,
        sira,
        "fT_SERI",
        "fT_SIRA",
        "eF_NO",
        "carI_KOD",
        "carI_ADI",
        "stoK_KOD",
        "stoK_ADI",
        "temeL_KATEGORI",
        "kaT1",
        "kaT2",
        "kaT3",
        "kaT4",
        "kaT5",
        marka,
        miktar,
        "aliş",
        "aL_TUTAR",
        "aL_DOVIZ",
        orj,
        "stoK_DOVIZ",
        "orjinaL_TOPLAM",
        vade,
        "usD_TOPLAM"
      FROM raw_alislar
      ${whereClause}
      ORDER BY "fT_SERI" DESC, "fT_SIRA" DESC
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
    console.error('Alislar API error:', error);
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