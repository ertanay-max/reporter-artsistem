/**
 * Mock Data Routes for Development
 * Temporary endpoints that return sample data without database connection
 */

import { Router, Request, Response } from 'express';
import logger from '../config/logger';

const router = Router();

// Mock customer data
const mockCustomers = [
  {
    id: 1,
    cari_kod: 'C001',
    cari_unvan: 'ABC Teknoloji A.Ş.',
    cari_vdaire_no: '1234567890',
    cari_temsilci_kodu: 'REP001',
    adr_il: 'İstanbul',
    cari_doviz_cinsi: 'TL',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-15T00:00:00Z',
  },
  {
    id: 2,
    cari_kod: 'C002',
    cari_unvan: 'DEF Makine Ltd. Şti.',
    cari_vdaire_no: '0987654321',
    cari_temsilci_kodu: 'REP002',
    adr_il: 'Ankara',
    cari_doviz_cinsi: 'USD',
    created_at: '2024-01-02T00:00:00Z',
    updated_at: '2024-01-16T00:00:00Z',
  },
  {
    id: 3,
    cari_kod: 'C003',
    cari_unvan: 'GHI İnşaat San. Tic. A.Ş.',
    cari_vdaire_no: '1122334455',
    cari_temsilci_kodu: 'REP001',
    adr_il: 'İzmir',
    cari_doviz_cinsi: 'EUR',
    created_at: '2024-01-03T00:00:00Z',
    updated_at: '2024-01-17T00:00:00Z',
  },
  {
    id: 4,
    cari_kod: 'C004',
    cari_unvan: 'JKL Gıda Ürünleri A.Ş.',
    cari_vdaire_no: '5566778899',
    cari_temsilci_kodu: 'REP003',
    adr_il: 'Bursa',
    cari_doviz_cinsi: 'TL',
    created_at: '2024-01-04T00:00:00Z',
    updated_at: '2024-01-18T00:00:00Z',
  },
  {
    id: 5,
    cari_kod: 'C005',
    cari_unvan: 'MNO Elektronik Ltd.',
    cari_vdaire_no: '9988776655',
    cari_temsilci_kodu: 'REP002',
    adr_il: 'Antalya',
    cari_doviz_cinsi: 'USD',
    created_at: '2024-01-05T00:00:00Z',
    updated_at: '2024-01-19T00:00:00Z',
  },
  {
    id: 6,
    cari_kod: 'C006',
    cari_unvan: 'PQR Otomotiv A.Ş.',
    cari_vdaire_no: '3344556677',
    cari_temsilci_kodu: 'REP001',
    adr_il: 'Kocaeli',
    cari_doviz_cinsi: 'EUR',
    created_at: '2024-01-06T00:00:00Z',
    updated_at: '2024-01-20T00:00:00Z',
  },
];

// Mock sales data
const mockSales = [
  {
    id: 1,
    tarih: '2024-01-15',
    belge_no: 'SAT-2024-001',
    cari_kod: 'C001',
    cari_unvan: 'ABC Teknoloji A.Ş.',
    stok_kod: 'ST001',
    stok_adi: 'Laptop Dell Vostro',
    miktar: 2,
    satis_tutar: 45000.00,
    doviz: 'TL',
    created_at: '2024-01-15T09:30:00Z',
  },
  {
    id: 2,
    tarih: '2024-01-15',
    belge_no: 'SAT-2024-002',
    cari_kod: 'C002',
    cari_unvan: 'DEF Makine Ltd. Şti.',
    stok_kod: 'ST002',
    stok_adi: 'Endüstriyel Motor',
    miktar: 1,
    satis_tutar: 12500.00,
    doviz: 'USD',
    created_at: '2024-01-15T10:45:00Z',
  },
  {
    id: 3,
    tarih: '2024-01-16',
    belge_no: 'SAT-2024-003',
    cari_kod: 'C003',
    cari_unvan: 'GHI İnşaat San. Tic. A.Ş.',
    stok_kod: 'ST003',
    stok_adi: 'Çimento 50 KG',
    miktar: 100,
    satis_tutar: 8500.00,
    doviz: 'EUR',
    created_at: '2024-01-16T14:20:00Z',
  },
  {
    id: 4,
    tarih: '2024-01-16',
    belge_no: 'SAT-2024-004',
    cari_kod: 'C004',
    cari_unvan: 'JKL Gıda Ürünleri A.Ş.',
    stok_kod: 'ST004',
    stok_adi: 'Organik Zeytinyağı 1L',
    miktar: 50,
    satis_tutar: 2750.00,
    doviz: 'TL',
    created_at: '2024-01-16T16:30:00Z',
  },
];

// Mock purchases data
const mockPurchases = [
  {
    id: 1,
    tarih: '2024-01-10',
    belge_no: 'AL-2024-001',
    cari_kod: 'T001',
    cari_unvan: 'Tedarikçi A Ltd.',
    stok_kod: 'ST001',
    stok_adi: 'Laptop Dell Vostro',
    miktar: 10,
    alis_tutar: 200000.00,
    doviz: 'TL',
    created_at: '2024-01-10T08:15:00Z',
  },
  {
    id: 2,
    tarih: '2024-01-11',
    belge_no: 'AL-2024-002',
    cari_kod: 'T002',
    cari_unvan: 'Motor Tedarik A.Ş.',
    stok_kod: 'ST002',
    stok_adi: 'Endüstriyel Motor',
    miktar: 5,
    alis_tutar: 50000.00,
    doviz: 'USD',
    created_at: '2024-01-11T09:30:00Z',
  },
];

// Mock inventory data
const mockInventory = [
  {
    id: 1,
    stok_kodu: 'STK001',
    stok_adi: 'Bilgisayar Monitörü 24" LED',
    marka: 'Samsung',
    eldeki_miktar: 45,
    usd_maliyet: 220.00,
    envanter: 11250.00,
    son_alis_fiyat: 250.00,
    ciro_mevcut_ay: 15000.00,
    kar_mevcut_ay: 4500.00,
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-15T00:00:00Z',
    is_active: true,
  },
  {
    id: 2,
    stok_kodu: 'STK002',
    stok_adi: 'Ofis Sandalyesi Ergonomik',
    marka: 'Steelcase',
    eldeki_miktar: 8,
    usd_maliyet: 150.00,
    envanter: 1200.00,
    son_alis_fiyat: 180.00,
    ciro_mevcut_ay: 3600.00,
    kar_mevcut_ay: 720.00,
    created_at: '2024-01-02T00:00:00Z',
    updated_at: '2024-01-16T00:00:00Z',
    is_active: true,
  },
  {
    id: 3,
    stok_kodu: 'STK003',
    stok_adi: 'Yazıcı Kartuşu HP 304XL Siyah',
    marka: 'HP',
    eldeki_miktar: 0,
    usd_maliyet: 25.00,
    envanter: 0.00,
    son_alis_fiyat: 35.00,
    ciro_mevcut_ay: 2100.00,
    kar_mevcut_ay: 600.00,
    created_at: '2024-01-03T00:00:00Z',
    updated_at: '2024-01-17T00:00:00Z',
    is_active: true,
  },
];

// Mock stock master data
const mockStockMaster = [
  {
    id: 1,
    sto_kod: 'STK001',
    sto_isim: 'Bilgisayar Monitörü 24" LED',
    sto_uretici_kodu: 'MON24LED01',
    bar_kodu: '1234567890123',
    sto_marka: 'Samsung',
    sto_doviz_cinsi: 'USD',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-15T00:00:00Z',
    is_active: true,
  },
  {
    id: 2,
    sto_kod: 'STK002',
    sto_isim: 'Ofis Sandalyesi Ergonomik',
    sto_uretici_kodu: 'CHAIR-ERG-01',
    bar_kodu: '2345678901234',
    sto_marka: 'Steelcase',
    sto_doviz_cinsi: 'EUR',
    created_at: '2024-01-02T00:00:00Z',
    updated_at: '2024-01-16T00:00:00Z',
    is_active: true,
  },
  {
    id: 3,
    sto_kod: 'STK003',
    sto_isim: 'Yazıcı Kartuşu HP 304XL Siyah',
    sto_uretici_kodu: 'HP304XL-BK',
    bar_kodu: '3456789012345',
    sto_marka: 'HP',
    sto_doviz_cinsi: 'TL',
    created_at: '2024-01-03T00:00:00Z',
    updated_at: '2024-01-17T00:00:00Z',
    is_active: true,
  },
];

// Helper function to filter and paginate data
function filterAndPaginate(data: any[], req: Request) {
  const page = parseInt(req.query.page as string) || 1;
  const limit = Math.min(parseInt(req.query.limit as string) || 100, 1000);
  const search = req.query.search as string;
  
  let filteredData = [...data];
  
  // Apply search filter
  if (search) {
    const searchLower = search.toLowerCase();
    filteredData = filteredData.filter(item => 
      Object.values(item).some(value => 
        String(value).toLowerCase().includes(searchLower)
      )
    );
  }
  
  // Apply column filters
  Object.keys(req.query).forEach(key => {
    if (key.startsWith('filter[') && key.endsWith(']')) {
      const column = key.slice(7, -1);
      const value = req.query[key] as string;
      if (value && value !== 'all') {
        filteredData = filteredData.filter(item => 
          String(item[column]).toLowerCase().includes(value.toLowerCase())
        );
      }
    }
  });
  
  const total = filteredData.length;
  const totalPages = Math.ceil(total / limit);
  const offset = (page - 1) * limit;
  const paginatedData = filteredData.slice(offset, offset + limit);
  
  return {
    data: paginatedData,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    }
  };
}

// Mock customers endpoint
router.get('/customers', (req: Request, res: Response) => {
  try {
    const result = filterAndPaginate(mockCustomers, req);
    
    res.json({
      success: true,
      ...result,
      meta: {
        tableName: 'raw_cariler',
        totalRecords: result.pagination.total,
        source: 'mock_data'
      },
      timestamp: new Date().toISOString()
    });
    
    logger.info('Mock customers data served', {
      records: result.data.length,
      page: result.pagination.page,
      search: req.query.search || 'none',
    });
  } catch (error) {
    logger.error('Error serving mock customers data', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve mock data',
      timestamp: new Date().toISOString()
    });
  }
});

// Mock sales endpoint
router.get('/sales', (req: Request, res: Response) => {
  try {
    const result = filterAndPaginate(mockSales, req);
    
    res.json({
      success: true,
      ...result,
      meta: {
        tableName: 'raw_satislar',
        totalRecords: result.pagination.total,
        source: 'mock_data'
      },
      timestamp: new Date().toISOString()
    });
    
    logger.info('Mock sales data served', {
      records: result.data.length,
      page: result.pagination.page,
    });
  } catch (error) {
    logger.error('Error serving mock sales data', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve mock data',
      timestamp: new Date().toISOString()
    });
  }
});

// Mock purchases endpoint
router.get('/purchases', (req: Request, res: Response) => {
  try {
    const result = filterAndPaginate(mockPurchases, req);
    
    res.json({
      success: true,
      ...result,
      meta: {
        tableName: 'raw_alislar',
        totalRecords: result.pagination.total,
        source: 'mock_data'
      },
      timestamp: new Date().toISOString()
    });
    
    logger.info('Mock purchases data served', {
      records: result.data.length,
      page: result.pagination.page,
    });
  } catch (error) {
    logger.error('Error serving mock purchases data', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve mock data',
      timestamp: new Date().toISOString()
    });
  }
});

// Mock inventory endpoint
router.get('/inventory', (req: Request, res: Response) => {
  try {
    const result = filterAndPaginate(mockInventory, req);
    
    res.json({
      success: true,
      ...result,
      meta: {
        tableName: 'raw_envanter',
        totalRecords: result.pagination.total,
        source: 'mock_data'
      },
      timestamp: new Date().toISOString()
    });
    
    logger.info('Mock inventory data served', {
      records: result.data.length,
      page: result.pagination.page,
    });
  } catch (error) {
    logger.error('Error serving mock inventory data', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve mock data',
      timestamp: new Date().toISOString()
    });
  }
});

// Mock stock master endpoint
router.get('/stock', (req: Request, res: Response) => {
  try {
    const result = filterAndPaginate(mockStockMaster, req);
    
    res.json({
      success: true,
      ...result,
      meta: {
        tableName: 'raw_stoklar',
        totalRecords: result.pagination.total,
        source: 'mock_data'
      },
      timestamp: new Date().toISOString()
    });
    
    logger.info('Mock stock master data served', {
      records: result.data.length,
      page: result.pagination.page,
    });
  } catch (error) {
    logger.error('Error serving mock stock master data', error);
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve mock data',
      timestamp: new Date().toISOString()
    });
  }
});

// Mock status endpoint
router.get('/status', (req: Request, res: Response) => {
  res.json({
    success: true,
    database: 'mock_mode',
    tables: {
      raw_cariler: {
        rowCount: mockCustomers.length,
        lastUpdated: new Date().toISOString(),
        status: 'OK'
      },
      raw_satislar: {
        rowCount: mockSales.length,
        lastUpdated: new Date().toISOString(),
        status: 'OK'
      },
      raw_alislar: {
        rowCount: mockPurchases.length,
        lastUpdated: new Date().toISOString(),
        status: 'OK'
      },
      raw_envanter: {
        rowCount: mockInventory.length,
        lastUpdated: new Date().toISOString(),
        status: 'OK'
      },
      raw_stoklar: {
        rowCount: mockStockMaster.length,
        lastUpdated: new Date().toISOString(),
        status: 'OK'
      }
    },
    timestamp: new Date().toISOString()
  });
});

export default router;