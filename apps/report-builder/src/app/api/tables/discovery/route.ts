import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';

interface TableMetadata {
  table_name: string;
  record_count: number;
  table_size: string;
  fields: Array<{
    column_name: string;
    data_type: string;
    is_nullable: string;
    column_default: string | null;
    is_primary: boolean;
  }>;
  indexes: Array<{
    index_name: string;
    column_names: string[];
    is_unique: boolean;
  }>;
  foreign_keys: Array<{
    column_name: string;
    referenced_table: string;
    referenced_column: string;
  }>;
  derived_from?: string[];
}

interface DiscoveryResponse {
  ana_tablolar: TableMetadata[];
  uretilen_tablolar: TableMetadata[];
  total_records: number;
  last_updated: string;
}

export async function GET(request: NextRequest) {
  try {
    console.log('🔍 Starting database discovery...');

    // Get all tables in the database
    const tablesQuery = `
      SELECT 
        table_name,
        pg_size_pretty(pg_total_relation_size('public.'||table_name)) as table_size
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `;

    const tablesResult = await executeQuery(tablesQuery);
    console.log(`📊 Found ${tablesResult.rows.length} tables in database`);

    const ana_tablolar: TableMetadata[] = [];
    const uretilen_tablolar: TableMetadata[] = [];
    let total_records = 0;

    // Process each table
    for (const table of tablesResult.rows) {
      const tableName = table.table_name;
      
      try {
        console.log(`🔍 Processing table: ${tableName}`);

        // Get record count
        const countResult = await executeQuery(`SELECT COUNT(*) as count FROM "${tableName}"`);
        const recordCount = parseInt(countResult.rows[0].count);
        total_records += recordCount;

        // Get column information
        const columnsQuery = `
          SELECT 
            column_name,
            data_type,
            is_nullable,
            column_default,
            CASE 
              WHEN EXISTS (
                SELECT 1 FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu 
                  ON tc.constraint_name = kcu.constraint_name
                WHERE tc.table_name = $1 
                AND kcu.column_name = c.column_name
                AND tc.constraint_type = 'PRIMARY KEY'
              ) THEN true
              ELSE false
            END as is_primary
          FROM information_schema.columns c
          WHERE table_name = $1
          ORDER BY ordinal_position
        `;

        const columnsResult = await executeQuery(columnsQuery, [tableName]);

        // Get indexes
        const indexesQuery = `
          SELECT 
            indexname as index_name,
            indexdef,
            CASE WHEN indexdef LIKE '%UNIQUE%' THEN true ELSE false END as is_unique
          FROM pg_indexes 
          WHERE tablename = $1 
          AND schemaname = 'public'
          ORDER BY indexname
        `;

        const indexesResult = await executeQuery(indexesQuery, [tableName]);

        // Process indexes to extract column names
        const indexes = indexesResult.rows.map(idx => {
          // Extract column names from index definition
          const match = idx.indexdef.match(/\((.*?)\)/);
          const columnNames = match ? match[1].split(',').map((col: string) => col.trim()) : [];
          
          return {
            index_name: idx.index_name,
            column_names: columnNames,
            is_unique: idx.is_unique
          };
        });

        // Get foreign key relationships
        const foreignKeysQuery = `
          SELECT
            kcu.column_name,
            ccu.table_name AS referenced_table,
            ccu.column_name AS referenced_column
          FROM information_schema.table_constraints tc
          JOIN information_schema.key_column_usage kcu 
            ON tc.constraint_name = kcu.constraint_name
          JOIN information_schema.constraint_column_usage ccu 
            ON ccu.constraint_name = tc.constraint_name
          WHERE tc.table_name = $1
          AND tc.constraint_type = 'FOREIGN KEY'
        `;

        const foreignKeysResult = await executeQuery(foreignKeysQuery, [tableName]);

        // Determine derived_from for generated tables
        let derived_from: string[] | undefined;
        if (!tableName.startsWith('raw_')) {
          // For generated tables, try to infer source tables
          const sourceColumns = columnsResult.rows
            .map(col => col.column_name)
            .filter(col => col.includes('_') || col === 'id')
            .slice(0, 3); // Take first 3 relevant columns for inference
          
          if (sourceColumns.length > 0) {
            derived_from = [`Inferred from column patterns: ${sourceColumns.join(', ')}`];
          }
        }

        const tableMetadata: TableMetadata = {
          table_name: tableName,
          record_count: recordCount,
          table_size: table.table_size,
          fields: columnsResult.rows,
          indexes: indexes,
          foreign_keys: foreignKeysResult.rows,
          ...(derived_from && { derived_from })
        };

        // Categorize tables
        if (tableName.startsWith('raw_')) {
          ana_tablolar.push(tableMetadata);
        } else {
          uretilen_tablolar.push(tableMetadata);
        }

        console.log(`✅ Processed ${tableName}: ${recordCount} records, ${columnsResult.rows.length} fields`);

      } catch (error) {
        console.error(`❌ Error processing table ${tableName}:`, error);
        
        // Add minimal metadata for failed tables
        const fallbackMetadata: TableMetadata = {
          table_name: tableName,
          record_count: 0,
          table_size: table.table_size,
          fields: [],
          indexes: [],
          foreign_keys: []
        };

        if (tableName.startsWith('raw_')) {
          ana_tablolar.push(fallbackMetadata);
        } else {
          uretilen_tablolar.push(fallbackMetadata);
        }
      }
    }

    const response: DiscoveryResponse = {
      ana_tablolar,
      uretilen_tablolar,
      total_records,
      last_updated: new Date().toISOString()
    };

    console.log(`🎉 Discovery complete: ${ana_tablolar.length} ana tables, ${uretilen_tablolar.length} üretilen tables`);
    console.log(`📊 Total records: ${total_records.toLocaleString('tr-TR')}`);

    return NextResponse.json({
      success: true,
      data: response
    });

  } catch (error: any) {
    console.error('❌ Database discovery error:', error);
    return NextResponse.json(
      {
        success: false,
        error: 'Database discovery failed',
        message: error.message
      },
      { status: 500 }
    );
  }
}