import ExcelJS from 'exceljs';
import { formatTurkishMoney, formatQuantity, getCurrencySymbol } from './turkish-utils';

export type ExcelData = Record<string, any>[];

/**
 * Excel export utilities for Reporter Artsistem
 * Maintains Turkish formatting in Excel exports
 */

// Column header mappings for Excel export (Turkish)
const excelHeaderMappings = {
  // Satislar (Sales) headers
  seri: 'Seri',
  fat_no: 'Fatura No',
  tarih: 'Tarih',
  yil: 'Yıl',
  ay: 'Ay',
  gun: 'Gün',
  vade: 'Vade',
  cari_kodu: 'Cari Kodu',
  cari_unvani: 'Cari Ünvanı',
  satici: 'Satıcı',
  temsilci: 'Temsilci',
  marka: 'Marka',
  temel_kat: 'Temel Kategori',
  kat1: 'Kategori 1',
  kat2: 'Kategori 2',
  kat3: 'Kategori 3',
  kat4: 'Kategori 4',
  kat5: 'Kategori 5',
  stok_kodu: 'Stok Kodu',
  stok_adi: 'Stok Adı',
  miktar: 'Miktar',
  doviz: 'Döviz',
  alis: 'Alış',
  satis: 'Satış',
  usd_alis: 'USD Alış',
  usd_satis: 'USD Satış',
  satis_tutar: 'Satış Tutar',
  birim_kar: 'Birim Kar',
  toplam_kar: 'Toplam Kar',
  
  // Alislar (Purchases) headers
  db: 'DB',
  donem: 'Dönem',
  sira: 'Sıra',
  ft_seri: 'FT Seri',
  ft_sira: 'FT Sıra',
  ef_no: 'EF No',
  cari_kod: 'Cari Kod',
  cari_adi: 'Cari Adı',
  stok_kod: 'Stok Kod',
  temel_kategori: 'Temel Kategori',
  alis_tutar: 'Alış Tutar',
  al_doviz: 'AL Döviz',
  orj: 'Orj',
  stok_doviz: 'Stok Döviz',
  orjinal_toplam: 'Orjinal Toplam',
  usd_toplam: 'USD Toplam',
  
  // Stoklar headers
  sto_kod: 'Stok Kodu',
  sto_isim: 'Stok Adı',
  sto_uretici_kodu: 'Üretici Kodu',
  bar_kodu: 'Barkod',
  sto_marka: 'Marka',
  sto_doviz_cinsi: 'Döviz',
  sto_urun_sorkod: 'Ürün Sor Kod',
  sto_kat1_adi: 'Kategori 1',
  sto_kat2_adi: 'Kategori 2',
  sto_kat3_adi: 'Kategori 3',
  
  // Cariler headers
  cari_unvan: 'Cari Ünvan',
  cari_vdaire_no: 'VDaire No',
  cari_temsilci_kodu: 'Temsilci Kodu',
  adr_il: 'İl',
  cari_doviz_cinsi: 'Döviz Cinsi',
  
  // Envanter headers
  env_stok_kodu: 'Stok Kodu',
  env_stok_adi: 'Stok Adı',
  urun_sorumlusu: 'Ürün Sorumlusu',
  eldeki_miktar: 'Eldeki Miktar',
  usd_maliyet: 'USD Maliyet',
  son_alistan_gecen_gun: 'Son Alıştan Geçen Gün'
};

// Format data for Excel export with proper Turkish formatting
export const formatDataForExcel = (data: ExcelData, tableType: string): ExcelData => {
  return data.map(row => {
    const formattedRow: Record<string, any> = {};
    
    for (const [key, value] of Object.entries(row)) {
      const header = excelHeaderMappings[key as keyof typeof excelHeaderMappings] || key;
      
      // Format based on data type and table type
      if (value === null || value === undefined) {
        formattedRow[header] = '';
      } else if (isMonetaryField(key)) {
        // Format monetary values with Turkish formatting
        const currency = getCurrencyFromRow(row, key);
        formattedRow[header] = formatCurrencyForExcel(value, currency);
      } else if (isQuantityField(key)) {
        // Format quantities as integers
        formattedRow[header] = formatQuantity(value);
      } else if (isDateField(key)) {
        // Keep dates as-is for Excel date formatting
        formattedRow[header] = value;
      } else {
        formattedRow[header] = value;
      }
    }
    
    return formattedRow;
  });
};

// Helper functions
const isMonetaryField = (fieldName: string): boolean => {
  const monetaryFields = [
    'alis', 'satis', 'usd_alis', 'usd_satis', 'satis_tutar', 
    'birim_kar', 'toplam_kar', 'alis_tutar', 'usd_toplam', 
    'orjinal_toplam', 'usd_maliyet'
  ];
  return monetaryFields.includes(fieldName);
};

const isQuantityField = (fieldName: string): boolean => {
  const quantityFields = ['miktar', 'eldeki_miktar'];
  return quantityFields.includes(fieldName);
};

const isDateField = (fieldName: string): boolean => {
  const dateFields = ['tarih', 'vade'];
  return dateFields.includes(fieldName);
};

const getCurrencyFromRow = (row: Record<string, any>, fieldName: string): string => {
  // Try to get currency from related doviz field
  if (row.doviz) return row.doviz;
  if (row.al_doviz) return row.al_doviz;
  if (row.stok_doviz) return row.stok_doviz;
  if (row.cari_doviz_cinsi) return row.cari_doviz_cinsi;
  if (row.sto_doviz_cinsi) return row.sto_doviz_cinsi;
  
  // Default currency based on field name
  if (fieldName.includes('usd')) return 'USD';
  return 'TL';
};

const formatCurrencyForExcel = (amount: number | string, currency?: string): string => {
  if (!amount) return '';
  const numAmount = typeof amount === 'string' ? parseFloat(amount) : amount;
  if (isNaN(numAmount)) return '';
  
  const formatted = formatTurkishMoney(numAmount);
  const symbol = getCurrencySymbol(currency);
  return `${formatted} ${symbol}`;
};

// Export data to Excel file using ExcelJS (secure alternative to xlsx)
export const exportToExcel = async (data: ExcelData, fileName: string, sheetName: string, tableType: string): Promise<void> => {
  try {
    // Format data for Excel
    const formattedData = formatDataForExcel(data, tableType);
    
    if (formattedData.length === 0) {
      throw new Error('No data to export');
    }
    
    // Create workbook and worksheet
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet(sheetName);
    
    // Get headers from formatted data
    const headers = Object.keys(formattedData[0]);
    
    // Add header row with styling
    const headerRow = worksheet.addRow(headers);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE6E6E6' }
      };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
      };
    });
    
    // Add data rows
    formattedData.forEach(row => {
      const values = headers.map(header => row[header]);
      const dataRow = worksheet.addRow(values);
      
      // Add borders to data cells
      dataRow.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
      });
    });
    
    // Auto-fit columns
    worksheet.columns.forEach((column, index) => {
      let maxLength = headers[index]?.length || 0;
      formattedData.forEach(row => {
        const value = row[headers[index]]?.toString() || '';
        maxLength = Math.max(maxLength, value.length);
      });
      column.width = Math.min(maxLength + 2, 30); // Max width 30
    });
    
    // Generate and download file
    const fileName_with_date = `${fileName}_${new Date().toISOString().split('T')[0]}.xlsx`;
    
    // Create a downloadable blob
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    
    // Create download link
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName_with_date;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    
  } catch (error) {
    console.error('Excel export error:', error);
    throw new Error('Excel export failed: ' + (error as Error).message);
  }
};

// Table-specific export functions (async)
export const exportSatislarToExcel = async (data: ExcelData): Promise<void> => {
  return exportToExcel(data, 'Satislar', 'Satışlar', 'satislar');
};

export const exportAlislarToExcel = async (data: ExcelData): Promise<void> => {
  return exportToExcel(data, 'Alislar', 'Alışlar', 'alislar');
};

export const exportStoklarToExcel = async (data: ExcelData): Promise<void> => {
  return exportToExcel(data, 'Stoklar', 'Stoklar', 'stoklar');
};

export const exportCarilerToExcel = async (data: ExcelData): Promise<void> => {
  return exportToExcel(data, 'Cariler', 'Cariler', 'cariler');
};

export const exportEnvanterToExcel = async (data: ExcelData): Promise<void> => {
  return exportToExcel(data, 'Envanter', 'Envanter', 'envanter');
};

export default {
  formatDataForExcel,
  exportToExcel,
  exportSatislarToExcel,
  exportAlislarToExcel,
  exportStoklarToExcel,
  exportCarilerToExcel,
  exportEnvanterToExcel
};