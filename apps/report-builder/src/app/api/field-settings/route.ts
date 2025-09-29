import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';
import type {
  FieldSetting,
  CreateFieldSettingRequest,
  FieldSettingsListResponse,
  FieldSettingsResponse,
  FieldSettingsFilters,
  FieldSettingsSortOptions,
  SourceTable
} from '@/types/field-settings';
import { 
  SOURCE_TABLE_LABELS,
  VALIDATION_RULES,
  FIELD_SETTINGS_ERROR_MESSAGES 
} from '@/types/field-settings';

// Validation functions
function validateDisplayName(displayName: string): { isValid: boolean; error?: string } {
  if (!displayName || displayName.trim().length === 0) {
    return { isValid: false, error: FIELD_SETTINGS_ERROR_MESSAGES.DISPLAY_NAME_REQUIRED };
  }

  const trimmed = displayName.trim();
  
  if (trimmed.length < VALIDATION_RULES.DISPLAY_NAME.MIN_LENGTH) {
    return { isValid: false, error: FIELD_SETTINGS_ERROR_MESSAGES.DISPLAY_NAME_TOO_SHORT };
  }
  
  if (trimmed.length > VALIDATION_RULES.DISPLAY_NAME.MAX_LENGTH) {
    return { isValid: false, error: FIELD_SETTINGS_ERROR_MESSAGES.DISPLAY_NAME_TOO_LONG };
  }
  
  return { isValid: true };
}

function validateTableName(tableName: string): { isValid: boolean; error?: string } {
  const validTables: SourceTable[] = ['raw_alislar', 'raw_satislar', 'raw_envanter', 'raw_cariler', 'raw_stoklar'];
  
  if (!tableName || !validTables.includes(tableName as SourceTable)) {
    return { isValid: false, error: FIELD_SETTINGS_ERROR_MESSAGES.INVALID_TABLE_NAME };
  }
  
  return { isValid: true };
}

function validateColumnName(columnName: string): { isValid: boolean; error?: string } {
  if (!columnName || !VALIDATION_RULES.COLUMN_NAME.PATTERN.test(columnName)) {
    return { isValid: false, error: FIELD_SETTINGS_ERROR_MESSAGES.INVALID_COLUMN_NAME };
  }
  
  return { isValid: true };
}

function validateSortOrder(sortOrder?: number): { isValid: boolean; error?: string } {
  if (sortOrder !== undefined) {
    if (sortOrder < VALIDATION_RULES.SORT_ORDER.MIN || sortOrder > VALIDATION_RULES.SORT_ORDER.MAX) {
      return { isValid: false, error: FIELD_SETTINGS_ERROR_MESSAGES.INVALID_SORT_ORDER };
    }
  }
  
  return { isValid: true };
}

async function validateFieldExists(tableName: string, columnName: string): Promise<boolean> {
  try {
    const query = `
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = $1 
      AND column_name = $2
    `;
    
    const result = await executeQuery(query, [tableName, columnName]);
    return result.rows.length > 0;
  } catch (error) {
    console.error('Error validating field existence:', error);
    return false;
  }
}

// GET - List field settings with filtering, sorting, and pagination
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Pagination
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const pageSize = Math.min(200, Math.max(10, parseInt(searchParams.get('pageSize') || '200')));
    const offset = (page - 1) * pageSize;

    // Filters
    const filters: FieldSettingsFilters = {
      table_name: searchParams.get('table_name') as SourceTable || undefined,
      is_visible: searchParams.get('is_visible') === 'true' ? true : 
                 searchParams.get('is_visible') === 'false' ? false : undefined,
      is_searchable: searchParams.get('is_searchable') === 'true' ? true : 
                    searchParams.get('is_searchable') === 'false' ? false : undefined,
      search_term: searchParams.get('search') || undefined
    };

    // Sorting
    const sortField = searchParams.get('sort') || 'table_name';
    const sortDirection = searchParams.get('direction') === 'desc' ? 'DESC' : 'ASC';

    // Build WHERE clause
    const whereConditions: string[] = [];
    const queryParams: any[] = [];
    let paramIndex = 1;

    if (filters.table_name) {
      whereConditions.push(`table_name = $${paramIndex++}`);
      queryParams.push(filters.table_name);
    }

    if (filters.is_visible !== undefined) {
      whereConditions.push(`is_visible = $${paramIndex++}`);
      queryParams.push(filters.is_visible);
    }

    if (filters.is_searchable !== undefined) {
      whereConditions.push(`is_searchable = $${paramIndex++}`);
      queryParams.push(filters.is_searchable);
    }

    if (filters.search_term) {
      whereConditions.push(`(
        column_name ILIKE $${paramIndex} OR 
        display_name_tr ILIKE $${paramIndex}
      )`);
      queryParams.push(`%${filters.search_term}%`);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Main query
    const query = `
      SELECT 
        id,
        table_name,
        column_name,
        display_name_tr,
        data_type,
        is_visible,
        is_searchable,
        sort_order,
        created_at,
        updated_at
      FROM field_settings
      ${whereClause}
      ORDER BY ${sortField} ${sortDirection}, sort_order ASC
      LIMIT $${paramIndex++} OFFSET $${paramIndex}
    `;

    queryParams.push(pageSize, offset);

    // Count query
    const countQuery = `
      SELECT COUNT(*) as total
      FROM field_settings
      ${whereClause}
    `;

    const [dataResult, countResult] = await Promise.all([
      executeQuery<FieldSetting>(query, queryParams),
      executeQuery<{ total: string }>(countQuery, queryParams.slice(0, -2))
    ]);

    const totalRecords = parseInt(countResult.rows[0]?.total || '0');
    const totalPages = Math.ceil(totalRecords / pageSize);

    const response: FieldSettingsListResponse = {
      success: true,
      data: {
        records: dataResult.rows,
        pagination: {
          currentPage: page,
          pageSize,
          totalRecords,
          totalPages
        }
      }
    };

    return NextResponse.json(response);

  } catch (error: any) {
    console.error('Field Settings GET API error:', error);
    return NextResponse.json(
      {
        success: false,
        error: FIELD_SETTINGS_ERROR_MESSAGES.DATABASE_ERROR,
        message: error.message
      },
      { status: 500 }
    );
  }
}

// POST - Create new field setting
export async function POST(request: NextRequest) {
  try {
    const body: CreateFieldSettingRequest = await request.json();

    // Validation
    const tableValidation = validateTableName(body.table_name);
    if (!tableValidation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: tableValidation.error
        },
        { status: 400 }
      );
    }

    const columnValidation = validateColumnName(body.column_name);
    if (!columnValidation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: columnValidation.error
        },
        { status: 400 }
      );
    }

    const displayValidation = validateDisplayName(body.display_name_tr);
    if (!displayValidation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: displayValidation.error
        },
        { status: 400 }
      );
    }

    const sortValidation = validateSortOrder(body.sort_order);
    if (!sortValidation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: sortValidation.error
        },
        { status: 400 }
      );
    }

    // Check if field exists in actual database table
    const fieldExists = await validateFieldExists(body.table_name, body.column_name);
    if (!fieldExists) {
      return NextResponse.json(
        {
          success: false,
          error: `${body.column_name} alanı ${SOURCE_TABLE_LABELS[body.table_name]} tablosunda bulunamadı`
        },
        { status: 400 }
      );
    }

    // Insert new field setting
    const query = `
      INSERT INTO field_settings (
        table_name,
        column_name,
        display_name_tr,
        data_type,
        is_visible,
        is_searchable,
        sort_order
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING 
        id,
        table_name,
        column_name,
        display_name_tr,
        data_type,
        is_visible,
        is_searchable,
        sort_order,
        created_at,
        updated_at
    `;

    const params = [
      body.table_name,
      body.column_name,
      body.display_name_tr.trim(),
      body.data_type || null,
      body.is_visible ?? true,
      body.is_searchable ?? false,
      body.sort_order ?? 0
    ];

    const result = await executeQuery<FieldSetting>(query, params);

    if (result.rows.length === 0) {
      throw new Error('Insert operation failed');
    }

    const response: FieldSettingsResponse = {
      success: true,
      data: result.rows[0],
      message: 'Alan ayarı başarıyla oluşturuldu'
    };

    return NextResponse.json(response, { status: 201 });

  } catch (error: any) {
    console.error('Field Settings POST API error:', error);
    
    // Handle PostgreSQL unique constraint violation
    if (error.message.includes('unique constraint') || error.message.includes('duplicate key')) {
      return NextResponse.json(
        {
          success: false,
          error: 'Bu tablo ve kolon kombinasyonu zaten mevcut'
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: FIELD_SETTINGS_ERROR_MESSAGES.DATABASE_ERROR,
        message: error.message
      },
      { status: 500 }
    );
  }
}