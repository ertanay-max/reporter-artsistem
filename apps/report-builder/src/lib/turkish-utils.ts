import { format } from 'date-fns';
import { tr } from 'date-fns/locale';

/**
 * Turkish localization utilities for the Reporter Artsistem application
 */

// Currency formatter for Turkish Lira
export const formatTurkishCurrency = (amount: number | undefined | null): string => {
  if (amount === undefined || amount === null) return '-';
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
};

// Number formatter for Turkish locale
export const formatTurkishNumber = (num: number | undefined | null, decimals: number = 2): string => {
  if (num === undefined || num === null) return '-';
  return new Intl.NumberFormat('tr-TR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  }).format(num);
};

// Date formatter for Turkish locale
export const formatTurkishDate = (dateString: string | undefined | null, formatType: 'short' | 'long' | string = 'long'): string => {
  if (!dateString) return '-';
  try {
    let formatStr: string;
    if (formatType === 'short') {
      formatStr = 'dd.MM.yyyy';
    } else if (formatType === 'long') {
      formatStr = 'dd.MM.yyyy HH:mm';
    } else {
      formatStr = formatType; // Custom format string
    }
    return format(new Date(dateString), formatStr, { locale: tr });
  } catch {
    return '-';
  }
};

// Status translations
export const turkishStatusLabels = {
  active: 'Aktif',
  inactive: 'Pasif',
  enabled: 'Etkin',
  disabled: 'Devre Dışı',
  yes: 'Evet',
  no: 'Hayır'
};

// Common Turkish business terms
export const turkishBusinessTerms = {
  // Table headers
  stockCode: 'Stok Kodu',
  stockName: 'Stok Adı',
  unit: 'Birim',
  group: 'Grup',
  brand: 'Marka',
  model: 'Model',
  barcode: 'Barkod',
  salesPrice: 'Satış Fiyatı',
  purchasePrice: 'Alış Fiyatı',
  stockQuantity: 'Stok Miktarı',
  minStock: 'Min. Stok',
  maxStock: 'Max. Stok',
  status: 'Durum',
  createDate: 'Oluşturma Tarihi',
  updateDate: 'Güncelleme Tarihi',
  
  // Actions
  search: 'Ara',
  filter: 'Filtrele',
  export: 'Dışa Aktar',
  print: 'Yazdır',
  refresh: 'Yenile',
  previous: 'Önceki',
  next: 'Sonraki',
  
  // Messages
  loading: 'Yükleniyor...',
  noData: 'Veri bulunamadı',
  error: 'Hata oluştu',
  totalRecords: 'Toplam Kayıt',
  recordsPerPage: 'Sayfa Başına Kayıt',
  showing: 'gösteriliyor',
  of: 'toplam',
  page: 'Sayfa',
  
  // Business units
  piece: 'Adet',
  kg: 'Kg',
  liter: 'Litre',
  meter: 'Metre',
  box: 'Kutu',
  package: 'Paket'
};

// Pagination text generator
export const generatePaginationText = (
  currentPage: number,
  pageSize: number,
  total: number
): string => {
  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, total);
  
  return `Toplam ${total.toLocaleString('tr-TR')} kayıttan ${start.toLocaleString('tr-TR')}-${end.toLocaleString('tr-TR')} arası gösteriliyor`;
};

// Turkish month names
export const turkishMonths = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
];

// Turkish day names
export const turkishDays = [
  'Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'
];

export default {
  formatTurkishCurrency,
  formatTurkishNumber,
  formatTurkishDate,
  turkishStatusLabels,
  turkishBusinessTerms,
  generatePaginationText,
  turkishMonths,
  turkishDays
};