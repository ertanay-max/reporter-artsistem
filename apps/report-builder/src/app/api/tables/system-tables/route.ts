import { NextRequest, NextResponse } from 'next/server';
import { executeQuery } from '@/lib/database';
import { withSecurity, APIKeyLevel, RequestSchemas, sanitizeQueryParams } from '@/lib/api-security';

interface SystemTableResult {
  table_name: string;
  row_count: number;
  table_size: string;
  last_updated: string | null;
}

interface SystemTable {
  table_name: string;
  description: string;
  record_count: number;
  last_updated: string | null;
  table_size: string;
  category: 'sync' | 'logs' | 'metadata' | 'system';
}

async function handleSystemTables(request: NextRequest) {
  const startTime = performance.now();
  
  try {
    // Get validated query parameters
    const url = new URL(request.url);
    const rawParams = Object.fromEntries(url.searchParams.entries());
    const params = sanitizeQueryParams(rawParams);
    
    const category = params.category || 'all';
    const includeEmpty = params.includeEmpty === 'true';
    
    console.log(`🔍 System tables request: category=${category}, includeEmpty=${includeEmpty}`);
    
    // Get all non-main tables with metadata
    const systemTablesQuery = `
      SELECT 
        t.table_name,
        COALESCE(s.n_tup_ins + s.n_tup_upd + s.n_tup_del, 0) as row_count,
        pg_size_pretty(pg_total_relation_size(quote_ident(t.table_name))) as table_size,
        s.last_vacuum as last_updated
      FROM information_schema.tables t
      LEFT JOIN pg_stat_user_tables s ON s.relname = t.table_name
      WHERE t.table_schema = 'public'
        AND t.table_type = 'BASE TABLE'
        AND t.table_name NOT IN (
          'raw_stoklar', 'raw_cariler', 'raw_envanter', 
          'raw_satislar', 'raw_alislar'
        )
        ${includeEmpty ? '' : 'AND COALESCE(s.n_tup_ins + s.n_tup_upd + s.n_tup_del, 0) > 0'}
      ORDER BY pg_total_relation_size(quote_ident(t.table_name)) DESC;
    `;

    const { rows: systemTables } = await executeQuery<SystemTableResult>(systemTablesQuery);

    // Filter tables by category if specified
    let filteredTables = systemTables;
    if (category !== 'all') {
      filteredTables = systemTables.filter(table => {
        if (category === 'sync') return table.table_name.includes('sync') || table.table_name === 'table_sync_status';
        if (category === 'logs') return table.table_name.includes('log');
        if (category === 'metadata') return table.table_name.includes('metadata') || table.table_name.includes('meta');
        if (category === 'system') return !table.table_name.includes('sync') && !table.table_name.includes('log') && !table.table_name.includes('metadata');
        return true;
      });
    }
    
    // Categorize tables based on naming patterns
    const categorizedTables = filteredTables.map(table => {
      let category = 'system';
      let description = 'Sistem tablosu';

      if (table.table_name.includes('sync')) {
        category = 'sync';
        description = 'Senkronizasyon ile ilgili tablo';
      } else if (table.table_name.includes('log')) {
        category = 'logs';
        description = 'Log kayıtları tablosu';
      } else if (table.table_name.includes('metadata') || table.table_name.includes('meta')) {
        category = 'metadata';
        description = 'Metadata tablosu';
      } else if (table.table_name === 'table_sync_status') {
        category = 'sync';
        description = 'Tablo senkronizasyon durumu';
      }

      return {
        table_name: table.table_name,
        description,
        record_count: table.row_count || 0,
        last_updated: table.last_updated,
        table_size: table.table_size || '0 bytes',
        category
      };
    });

    // Calculate summary statistics
    const summary = {
      totalTables: categorizedTables.length,
      syncTables: categorizedTables.filter(t => t.category === 'sync').length,
      logTables: categorizedTables.filter(t => t.category === 'logs').length,
      metadataTables: categorizedTables.filter(t => t.category === 'metadata').length,
      systemTables: categorizedTables.filter(t => t.category === 'system').length,
      totalRecords: categorizedTables.reduce((sum, t) => sum + t.record_count, 0),
      queryTime: Math.round(performance.now() - startTime),
      requestedCategory: category
    };

    const queryTime = Math.round(performance.now() - startTime);
    console.log(`✅ System tables query completed in ${queryTime}ms, returned ${categorizedTables.length} tables`);
    
    return NextResponse.json({
      success: true,
      data: {
        tables: categorizedTables,
        summary,
        timestamp: new Date().toISOString(),
        performance: {
          queryTime,
          recordsAnalyzed: systemTables.length,
          recordsReturned: categorizedTables.length
        }
      }
    }, {
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
        'X-Query-Time': queryTime.toString(),
        'X-Records-Count': categorizedTables.length.toString(),
      }
    });

  } catch (error) {
    const queryTime = Math.round(performance.now() - startTime);
    console.error(`❌ System tables API error (${queryTime}ms):`, error);
    
    return NextResponse.json({
      success: false,
      error: 'SYSTEM_TABLES_ERROR',
      message: 'Failed to retrieve system tables information',
      details: error instanceof Error ? error.message : 'Unknown error occurred',
      timestamp: new Date().toISOString(),
      performance: {
        queryTime,
        failed: true
      }
    }, { 
      status: 500,
      headers: {
        'X-Query-Time': queryTime.toString(),
        'X-Error-Code': 'SYSTEM_TABLES_ERROR',
      }
    });
  }
}

// Apply security middleware
export const GET = withSecurity(handleSystemTables, {
  requiresAuth: APIKeyLevel.READONLY,
  schema: RequestSchemas.systemTables,
  rateLimit: { windowMs: 5 * 60 * 1000, maxRequests: 30 } // 30 requests per 5 minutes
});