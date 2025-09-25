import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const tableName = searchParams.get('table');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const search = searchParams.get('search');

    if (!tableName) {
      return NextResponse.json(
        {
          success: false,
          error: 'Table name is required',
          message: 'Please provide a table name parameter'
        },
        { status: 400 }
      );
    }

    // Validate table name to prevent SQL injection
    const tableNameRegex = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
    if (!tableNameRegex.test(tableName)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid table name',
          message: 'Table name contains invalid characters'
        },
        { status: 400 }
      );
    }

    console.log(`🔍 Dynamic API request for table: ${tableName}`);

    const offset = (page - 1) * limit;

    // First, get table structure to build dynamic query
    const columnsQuery = `
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns 
      WHERE table_name = $1 
      AND table_schema = 'public'
      ORDER BY ordinal_position
    `;

    const columnsResult = await executeQuery(columnsQuery, [tableName]);
    
    if (columnsResult.rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: 'Table not found',
          message: `Table '${tableName}' does not exist`
        },
        { status: 404 }
      );
    }

    const columns = columnsResult.rows.map(col => col.column_name);
    console.log(`📊 Table ${tableName} has ${columns.length} columns`);

    // Build WHERE clause for search functionality
    let whereClause = '';
    let queryParams: any[] = [];
    
    if (search) {
      // Create search conditions for text columns
      const textColumns = columnsResult.rows
        .filter(col => 
          col.data_type.includes('char') || 
          col.data_type.includes('text') || 
          col.data_type === 'varchar'
        )
        .map(col => col.column_name);

      if (textColumns.length > 0) {
        const searchConditions = textColumns.map(col => `"${col}" ILIKE $1`).join(' OR ');
        whereClause = `WHERE ${searchConditions}`;
        queryParams.push(`%${search}%`);
      }
    }

    // Count total records
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM "${tableName}"
      ${whereClause}
    `;
    
    const countResult = await executeQuery(countQuery, queryParams);
    const totalRecords = parseInt(countResult.rows[0].total);

    // Main data query with properly quoted column names
    const quotedColumns = columns.map(col => `"${col}"`).join(', ');
    const dataQuery = `
      SELECT ${quotedColumns}
      FROM "${tableName}"
      ${whereClause}
      ORDER BY ${quotedColumns.split(',')[0]} ASC
      LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
    `;

    queryParams.push(limit, offset);
    
    const dataResult = await executeQuery(dataQuery, queryParams);
    const totalPages = Math.ceil(totalRecords / limit);

    console.log(`✅ Dynamic API: ${tableName} returned ${dataResult.rows.length} records`);

    return NextResponse.json({
      success: true,
      data: {
        records: dataResult.rows,
        pagination: {
          currentPage: page,
          pageSize: limit,
          totalRecords,
          totalPages
        },
        table_info: {
          name: tableName,
          columns: columns.length
        }
      }
    });

  } catch (error: any) {
    console.error('Dynamic table API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Database query failed',
        message: error.message
      },
      { status: 500 }
    );
  }
}