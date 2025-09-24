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
        stok_kodu ILIKE $1 OR 
        stok_adi ILIKE $1 OR 
        marka ILIKE $1 OR 
        urun_sorumlusu ILIKE $1 OR 
        son_alis_cari_kodu ILIKE $1 OR 
        son_alis_cari ILIKE $1`;
      queryParams.push(`%${search}%`);
    }

    // Count total records
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM raw_envanter
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query - envanter columns appear to be lowercase based on mock data
    const dataQuery = `
      SELECT 
        stok_kodu,
        stok_adi,
        kat1,
        kat2,
        kat3,
        kat4,
        kat5,
        marka,
        urun_sorumlusu,
        eldeki_miktar,
        usd_maliyet,
        son_alistan_gecen_gun,
        envanter,
        envanter_360,
        envanter_240,
        envanter_120,
        envanter_90,
        envanter_60,
        envanter_45,
        envanter_30,
        son_alis_tarihi,
        son_alis_fiyat,
        son_alis_cari_kodu,
        son_alis_cari,
        son_alis_miktar,
        son_alis_vade,
        ciro_3_ay_once,
        kar_3_ay_once,
        ciro_2_ay_once,
        kar_2_ay_once,
        ciro_1_ay_once,
        kar_1_ay_once,
        ciro_mevcut_ay,
        kar_mevcut_ay,
        ith_ics,
        siparis,
        sat_adet_3_ay_once,
        sat_adet_2_ay_once,
        sat_adet_1_ay_once,
        sat_adet_mevcut_ay,
        siparis_istanbul,
        siparis_ankara,
        siparis_gaziantep,
        siparis_toplam,
        stok_istanbul,
        stok_ankara,
        stok_gaziantep,
        stok_toplam
      FROM raw_envanter
      ${whereClause}
      ORDER BY stok_kodu ASC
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
    console.error('Envanter API error:', error);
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