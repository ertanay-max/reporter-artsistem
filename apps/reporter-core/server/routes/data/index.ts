/**
 * Enhanced Data Routes with Currency Formatting
 * Reporter Artsistem - Turkish Business API Endpoints
 */

import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import postgresService from '../../services/database/postgresService';
import logger from '../../config/logger';
import { CurrencyFormatter } from '../../utils/currencyFormatter';
import * as XLSX from 'xlsx';

const router = Router();

// Rate limiting for API requests
const dataRateLimit = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 50, // limit each IP to 50 requests per minute
  message: {
    error: 'Too many requests, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Apply rate limiting to all routes
router.use(dataRateLimit);

// API Overview
router.get('/', (req: Request, res: Response) => {
  res.json({
    message: 'Reporter Artsistem - Minimal 5-Table Data API',
    version: '3.0.0',
    description: 'Simple access to 5 raw PostgreSQL tables for external API data import',
    tables: [
      'raw_stoklar - Product/inventory data',
      'raw_cariler - Customer/supplier data', 
      'raw_satislar - Sales transaction data',
      'raw_alislar - Purchase transaction data',
      'raw_envanter - Inventory status data'
    ],
    endpoints: {
      customers: 'GET /customers - Get customer/supplier data with currency formatting',
      sales: 'GET /sales - Get sales data with currency formatting',
      purchases: 'GET /purchases - Get purchase data with currency formatting',
      inventory: 'GET /inventory - Get inventory data with currency formatting',
      'stock-master': 'GET /stock-master - Get stock master data with currency formatting'
    },
    parameters: {
      page: 'Page number (default: 1)',
      limit: 'Records per page (default: 100, max: 1000)',
      search: 'Search term (basic text search)',
      'filter[column]': 'Filter by column value',
      sort: 'Column to sort by',
      order: 'Sort order (asc/desc, default: desc)',
      format: 'Response format (json/excel, default: json)'
    },
    timestamp: new Date().toISOString()
  });
});

// Enhanced table data handler with filtering, sorting, and currency formatting
async function getEnhancedTableData(tableName: string, req: Request, res: Response) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 1000);
    const search = req.query.search as string;
    const sort = req.query.sort as string;
    const order = (req.query.order as string)?.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    const format = req.query.format as string;
    const offset = (page - 1) * limit;

    // Build filter conditions
    const filters: string[] = [];
    const filterParams: any[] = [];
    let paramIndex = 1;

    // Handle filter[column] parameters
    Object.keys(req.query).forEach(key => {
      if (key.startsWith('filter[') && key.endsWith(']')) {
        const column = key.slice(7, -1);
        const value = req.query[key] as string;
        if (value) {
          filters.push(`${column} ILIKE $${paramIndex}`);
          filterParams.push(`%${value}%`);
          paramIndex++;
        }
      }
    });

    // Add search functionality
    if (search) {
      let searchCondition = '';
      if (tableName === 'raw_stoklar') {
        searchCondition = `(stok_kod ILIKE $${paramIndex} OR stok_adi ILIKE $${paramIndex})`;
      } else if (tableName === 'raw_cariler') {
        searchCondition = `(cari_kod ILIKE $${paramIndex} OR cari_unvan ILIKE $${paramIndex})`;
      } else if (tableName === 'raw_satislar' || tableName === 'raw_alislar') {
        searchCondition = `(belge_no ILIKE $${paramIndex} OR cari_kod ILIKE $${paramIndex} OR stok_kod ILIKE $${paramIndex})`;
      } else if (tableName === 'raw_envanter') {
        searchCondition = `(stok_kod ILIKE $${paramIndex} OR depo ILIKE $${paramIndex})`;
      }
      if (searchCondition) {
        filters.push(searchCondition);
        filterParams.push(`%${search}%`);
        paramIndex++;
      }
    }

    const whereClause = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';

    // Build sort clause
    let sortClause = 'ORDER BY created_at DESC';
    if (sort) {
      // Validate sort column exists (basic validation)
      const allowedSortColumns = getValidSortColumns(tableName);
      if (allowedSortColumns.includes(sort)) {
        sortClause = `ORDER BY ${sort} ${order}`;
      }
    }

    // Count query
    const countQuery = `SELECT COUNT(*) FROM ${tableName} ${whereClause}`;
    const countResult = await postgresService.query(countQuery, filterParams);
    const totalRecords = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalRecords / limit);

    // Data query
    const dataQuery = `
      SELECT * FROM ${tableName} 
      ${whereClause}
      ${sortClause}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    const queryParams = [...filterParams, limit, offset];
    const dataResult = await postgresService.query(dataQuery, queryParams);

    // Apply currency formatting
    const currencyFields = CurrencyFormatter.getCurrencyFieldsConfig(tableName);
    const formattedData = CurrencyFormatter.formatDataWithCurrency(dataResult.rows, currencyFields);

    // Get column metadata
    const columns = getTableColumns(tableName);

    const responseData = {
      data: formattedData,
      pagination: {
        page,
        limit,
        total: totalRecords,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1
      },
      meta: {
        columns,
        currencyFields: currencyFields.map(cf => cf.field),
        tableName,
        totalRecords
      }
    };

    // Handle Excel export
    if (format === 'excel') {
      return exportToExcel(responseData, tableName, res);
    }

    res.json({
      success: true,
      ...responseData,
      timestamp: new Date().toISOString()
    });

    logger.info(`Enhanced data retrieved from ${tableName}`, {
      records: formattedData.length,
      page,
      search: search || 'none',
      filters: filters.length,
      sort: sort || 'created_at',
      order
    });

  } catch (error) {
    logger.error(`Error retrieving enhanced data from ${tableName}`, error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve data',
      table: tableName,
      timestamp: new Date().toISOString()
    });
  }
}

// Helper function to get valid sort columns for each table
function getValidSortColumns(tableName: string): string[] {
  const commonColumns = ['id', 'created_at', 'updated_at'];
  
  switch (tableName) {
    case 'raw_cariler':
      return [...commonColumns, 'cari_kod', 'cari_unvan', 'adr_il'];
    case 'raw_satislar':
      return [...commonColumns, 'tarih', 'belge_no', 'cari_kod', 'stok_kod', 'satis_tutar'];
    case 'raw_alislar':
      return [...commonColumns, 'tarih', 'belge_no', 'cari_kod', 'stok_kod', 'alis_tutar'];
    case 'raw_stoklar':
      return [...commonColumns, 'stok_kod', 'stok_adi', 'satis_fiyat'];
    case 'raw_envanter':
      return [...commonColumns, 'stok_kod', 'depo', 'miktar', 'toplam_deger'];
    default:
      return commonColumns;
  }
}

// Helper function to get table column metadata
function getTableColumns(tableName: string): any[] {
  // This would ideally be fetched from database schema
  // For now, return basic column info based on table type
  const baseColumns = [
    { name: 'id', type: 'integer', key: true },
    { name: 'created_at', type: 'timestamp' },
    { name: 'updated_at', type: 'timestamp' }
  ];

  switch (tableName) {
    case 'raw_cariler':
      return [
        ...baseColumns,
        { name: 'cari_kod', type: 'varchar', label: 'Cari Kodu' },
        { name: 'cari_unvan', type: 'varchar', label: 'Cari Ünvan' },
        { name: 'adr_il', type: 'varchar', label: 'İl' },
        { name: 'cari_doviz_cinsi', type: 'varchar', label: 'Döviz Cinsi' }
      ];
    case 'raw_satislar':
      return [
        ...baseColumns,
        { name: 'tarih', type: 'date', label: 'Tarih' },
        { name: 'belge_no', type: 'varchar', label: 'Belge No' },
        { name: 'cari_kod', type: 'varchar', label: 'Cari Kodu' },
        { name: 'stok_kod', type: 'varchar', label: 'Stok Kodu' },
        { name: 'miktar', type: 'decimal', label: 'Miktar' },
        { name: 'satis_tutar', type: 'decimal', label: 'Satış Tutarı', currency: true }
      ];
    case 'raw_alislar':
      return [
        ...baseColumns,
        { name: 'tarih', type: 'date', label: 'Tarih' },
        { name: 'belge_no', type: 'varchar', label: 'Belge No' },
        { name: 'cari_kod', type: 'varchar', label: 'Cari Kodu' },
        { name: 'stok_kod', type: 'varchar', label: 'Stok Kodu' },
        { name: 'miktar', type: 'decimal', label: 'Miktar' },
        { name: 'alis_tutar', type: 'decimal', label: 'Alış Tutarı', currency: true }
      ];
    case 'raw_stoklar':
      return [
        ...baseColumns,
        { name: 'stok_kod', type: 'varchar', label: 'Stok Kodu' },
        { name: 'stok_adi', type: 'varchar', label: 'Stok Adı' },
        { name: 'satis_fiyat', type: 'decimal', label: 'Satış Fiyatı', currency: true },
        { name: 'alis_fiyat', type: 'decimal', label: 'Alış Fiyatı', currency: true }
      ];
    case 'raw_envanter':
      return [
        ...baseColumns,
        { name: 'stok_kod', type: 'varchar', label: 'Stok Kodu' },
        { name: 'depo', type: 'varchar', label: 'Depo' },
        { name: 'miktar', type: 'decimal', label: 'Miktar' },
        { name: 'toplam_deger', type: 'decimal', label: 'Toplam Değer', currency: true }
      ];
    default:
      return baseColumns;
  }
}

// Excel export function
function exportToExcel(data: any, tableName: string, res: Response) {
  try {
    const worksheet = XLSX.utils.json_to_sheet(data.data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, tableName.replace('raw_', ''));

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
    
    const fileName = `${tableName}_${new Date().toISOString().split('T')[0]}.xlsx`;
    
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);

    logger.info(`Excel export completed for ${tableName}`, {
      records: data.data.length,
      fileName
    });

  } catch (error) {
    logger.error('Excel export failed', error);
    res.status(500).json({
      success: false,
      error: 'Failed to export to Excel',
      timestamp: new Date().toISOString()
    });
  }
}

// Enhanced API endpoints with Turkish business formatting

// Customers endpoint (Müşteriler)
router.get('/customers', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_cariler', req, res);
});

// Sales endpoint (Satışlar)
router.get('/sales', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_satislar', req, res);
});

// Purchases endpoint (Alışlar)
router.get('/purchases', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_alislar', req, res);
});

// Inventory endpoint (Envanter)
router.get('/inventory', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_envanter', req, res);
});

// Stock Master endpoint (Stok Kartları)
router.get('/stock-master', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_stoklar', req, res);
});

// Legacy endpoints for backward compatibility
router.get('/stoklar', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_stoklar', req, res);
});

router.get('/cariler', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_cariler', req, res);
});

router.get('/satislar', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_satislar', req, res);
});

router.get('/alislar', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_alislar', req, res);
});

router.get('/envanter', async (req: Request, res: Response) => {
  await getEnhancedTableData('raw_envanter', req, res);
});

// Table status endpoint
router.get('/status', async (req: Request, res: Response) => {
  try {
    const tables = ['raw_stoklar', 'raw_cariler', 'raw_satislar', 'raw_alislar', 'raw_envanter'];
    const status: any = {};

    for (const table of tables) {
      try {
        const countResult = await postgresService.query(`SELECT COUNT(*) FROM ${table}`);
        const lastUpdated = await postgresService.query(
          `SELECT MAX(created_at) as last_updated FROM ${table}`
        );
        
        status[table] = {
          rowCount: parseInt(countResult.rows[0].count),
          lastUpdated: lastUpdated.rows[0].last_updated,
          status: 'OK'
        };
      } catch (error) {
        status[table] = {
          rowCount: 0,
          lastUpdated: null,
          status: 'ERROR',
          error: error instanceof Error ? error.message : 'Unknown error'
        };
      }
    }

    res.json({
      success: true,
      database: 'connected',
      tables: status,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Error getting table status', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get table status',
      timestamp: new Date().toISOString()
    });
  }
});

// Simple data import endpoint (for external API data)
router.post('/import/:table', async (req: Request, res: Response) => {
  const { table } = req.params;
  const { data } = req.body;

  // Validate table name
  const allowedTables = ['raw_stoklar', 'raw_cariler', 'raw_satislar', 'raw_alislar', 'raw_envanter'];
  if (!allowedTables.includes(table)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid table name',
      allowedTables,
      timestamp: new Date().toISOString()
    });
  }

  if (!data || !Array.isArray(data)) {
    return res.status(400).json({
      success: false,
      error: 'Data must be an array of records',
      timestamp: new Date().toISOString()
    });
  }

  try {
    let insertedCount = 0;
    let errorCount = 0;

    // Process data in small batches
    const batchSize = 100;
    for (let i = 0; i < data.length; i += batchSize) {
      const batch = data.slice(i, i + batchSize);
      
      for (const record of batch) {
        try {
          // Build dynamic insert query based on table structure
          const columns = Object.keys(record).filter(key => key !== 'id'); // Exclude id field
          const values = columns.map(col => record[col]);
          const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
          
          const insertQuery = `
            INSERT INTO ${table} (${columns.join(', ')}) 
            VALUES (${placeholders})
          `;
          
          await postgresService.query(insertQuery, values);
          insertedCount++;
        } catch (error) {
          errorCount++;
          logger.error(`Error inserting record into ${table}`, { record, error });
        }
      }
    }

    res.json({
      success: true,
      message: `Data import completed for ${table}`,
      inserted: insertedCount,
      errors: errorCount,
      total: data.length,
      table,
      timestamp: new Date().toISOString()
    });

    logger.info(`Data import completed for ${table}`, {
      inserted: insertedCount,
      errors: errorCount,
      total: data.length
    });

  } catch (error) {
    logger.error(`Error importing data to ${table}`, error);
    res.status(500).json({
      success: false,
      error: 'Failed to import data',
      table,
      timestamp: new Date().toISOString()
    });
  }
});

export default router;