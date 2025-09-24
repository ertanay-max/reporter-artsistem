/**
 * Type definitions for Turkish Business Reporter API
 * Used for frontend-backend integration with type safety
 */

// =====================================================================================
// API Response Types
// =====================================================================================

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  pagination?: PaginationInfo;
  metadata?: ApiMetadata;
  requestId?: string;
  timing?: {
    duration: number;
    timestamp: string;
  };
  error?: ApiError;
}

export interface ApiError {
  code?: string;
  message: string;
  source?: 'erp_api' | 'database' | 'validation';
  timestamp?: string;
  details?: any;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ApiMetadata {
  recordCount: number;
  source: 'database' | 'erp_sync' | 'cache';
  syncedAt?: string;
  queriedAt?: string;
  databaseRecords?: number;
}

// =====================================================================================
// Turkish Business Data Types
// =====================================================================================

export interface SalesTransaction {
  id?: number;
  seri: string;
  fat_no: string;
  tarih: string;
  yil: number;
  ay: number;
  gun: number;
  vade?: string;
  cari_kodu: string;
  cari_unvani: string;
  vkn?: string;
  sevk_ilce?: string;
  sevk_il?: string;
  sevk_ulke?: string;
  cari_ilce?: string;
  cari_il?: string;
  cari_ulke?: string;
  satici?: string;
  temsilci?: string;
  stok_kodu: string;
  stok_adi: string;
  marka?: string;
  temel_kat?: string;
  kat1?: string;
  kat2?: string;
  kat3?: string;
  kat4?: string;
  kat5?: string;
  miktar: number;
  doviz: 'USD' | 'TL' | 'EUR';
  alis: number;
  satis: number;
  usd_alis?: number;
  usd_satis?: number;
  satis_tutar: number;
  b_kar?: number;
  toplam_kar?: number;
  kaynak?: string;
  depo_no?: string;
  sth_adr_no?: string;
  teslim_turu?: string;
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;
}

export interface PurchaseTransaction {
  id?: number;
  db?: string;
  donem?: string;
  yil?: number;
  ay?: number;
  tarih: string;
  seri: string;
  sira: string;
  ft_seri?: string;
  ft_sira?: string;
  ef_no?: string;
  cari_kod: string;
  cari_adi: string;
  stok_kod: string;
  stok_adi: string;
  temel_kategori?: string;
  kat1?: string;
  kat2?: string;
  kat3?: string;
  kat4?: string;
  kat5?: string;
  marka?: string;
  miktar: number;
  alis: number;
  al_tutar: number;
  al_doviz: 'USD' | 'TL' | 'EUR';
  orj: number;
  stok_doviz: 'USD' | 'TL' | 'EUR';
  orjinal_toplam?: number;
  usd_toplam: number;
  vade?: string;
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;
}

export interface InventoryItem {
  id?: number;
  stok_kodu: string;
  stok_adi: string;
  marka?: string;
  eldeki_miktar: number;
  usd_maliyet: number;
  envanter: number;
  son_alis_fiyat: number;
  ciro_mevcut_ay: number;
  kar_mevcut_ay: number;
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;
}

export interface StockMaster {
  id?: number;
  sto_kod: string;
  sto_isim: string;
  sto_uretici_kodu?: string;
  bar_kodu?: string;
  sto_marka?: string;
  sto_doviz_cinsi: 'USD' | 'TL' | 'EUR';
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;
}

export interface Customer {
  id?: number;
  cari_kod: string;
  cari_unvan: string;
  cari_vdaire_no?: string;
  cari_temsilci_kodu?: string;
  adr_il?: string;
  cari_doviz_cinsi: 'USD' | 'TL' | 'EUR';
  created_at?: string;
  updated_at?: string;
  is_active?: boolean;
}

// =====================================================================================
// Query Parameters
// =====================================================================================

export interface BaseQueryParams {
  page?: number;
  limit?: number;
  sync?: boolean;
  cache?: boolean;
}

export interface DateRangeParams {
  beginDate?: string; // DD.MM.YYYY format
  endDate?: string;   // DD.MM.YYYY format
}

export interface SalesQueryParams extends BaseQueryParams, DateRangeParams {
  cari_kodu?: string;
  stok_kodu?: string;
  marka?: string;
  doviz?: 'USD' | 'TL' | 'EUR';
}

export interface PurchasesQueryParams extends BaseQueryParams, DateRangeParams {
  cari_kod?: string;
  stok_kod?: string;
  cari_adi?: string;
  stok_adi?: string;
  al_doviz?: 'USD' | 'TL' | 'EUR';
}

export interface InventoryQueryParams extends BaseQueryParams {
  stok_kodu?: string;
  stok_adi?: string;
  marka?: string;
}

export interface StockMasterQueryParams extends BaseQueryParams {
  sto_kod?: string;
  sto_isim?: string;
  sto_marka?: string;
  sto_doviz_cinsi?: 'USD' | 'TL' | 'EUR';
}

export interface CustomerQueryParams extends BaseQueryParams {
  cari_kod?: string;
  cari_unvan?: string;
  cari_vdaire_no?: string;
  cari_temsilci_kodu?: string;
  adr_il?: string;
  cari_doviz_cinsi?: 'USD' | 'TL' | 'EUR';
}

// =====================================================================================
// Sync & Monitoring Types
// =====================================================================================

export interface SyncStatus {
  endpoint: string;
  status: 'idle' | 'syncing' | 'success' | 'error';
  lastSync?: string;
  recordsProcessed?: number;
  recordsInserted?: number;
  recordsUpdated?: number;
  errors?: string[];
  duration?: number;
}

export interface SyncRequest {
  beginDate?: string;
  force?: boolean;
}

export interface SyncResponse {
  success: boolean;
  message: string;
  data?: {
    recordsProcessed: number;
    recordsInserted: number;
    recordsUpdated: number;
    errors: string[];
  };
  timing?: {
    duration: number;
    timestamp: string;
  };
  requestId?: string;
  lastSync?: any;
}

// =====================================================================================
// Form & Validation Types
// =====================================================================================

export interface TurkishBusinessValidation {
  vkn?: string;
  tckn?: string;
  kdvOrani?: number;
  vergiDairesi?: string;
}

export interface FormFieldError {
  field: string;
  message: string;
  code?: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: FormFieldError[];
  warnings?: FormFieldError[];
}

// =====================================================================================
// Export & Report Types
// =====================================================================================

export interface ExportOptions {
  format: 'pdf' | 'excel' | 'csv';
  filename?: string;
  filters?: any;
  columns?: string[];
  includeHeaders?: boolean;
}

export interface ExportRequest {
  endpoint: string;
  options: ExportOptions;
  queryParams?: any;
}

export interface ExportResponse {
  success: boolean;
  downloadUrl?: string;
  filename?: string;
  error?: string;
}

// =====================================================================================
// Component Props Types
// =====================================================================================

export interface DataTableProps<T = any> {
  data: T[];
  columns: TableColumn<T>[];
  loading?: boolean;
  error?: string | null;
  pagination?: PaginationInfo;
  onPageChange?: (page: number) => void;
  onLimitChange?: (limit: number) => void;
  onRefresh?: () => void;
  onExport?: (format: 'pdf' | 'excel' | 'csv') => void;
}

export interface TableColumn<T = any> {
  key: keyof T | string;
  title: string;
  width?: string | number;
  sortable?: boolean;
  filterable?: boolean;
  render?: (value: any, record: T, index: number) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
}

export interface FilterPanelProps {
  filters: any;
  onFiltersChange: (filters: any) => void;
  onApply: () => void;
  onReset: () => void;
  loading?: boolean;
}

// =====================================================================================
// Hook Return Types
// =====================================================================================

export interface UseApiState<T = any> {
  data: T | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  mutate: (newData: T) => void;
}

export interface UseApiQuery<T = any> extends UseApiState<T> {
  pagination?: PaginationInfo;
  filters: any;
  setFilters: (filters: any) => void;
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  sync: () => Promise<void>;
  syncStatus: SyncStatus['status'];
}

export interface UseSyncState {
  status: SyncStatus['status'];
  lastSync: string | null;
  progress: number;
  sync: (request?: SyncRequest) => Promise<void>;
  cancel: () => void;
}

// =====================================================================================
// Utility Types
// =====================================================================================

export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export type DataEndpoint = 'sales' | 'purchases' | 'inventory' | 'stock-master' | 'customers';

export type CurrencyType = 'USD' | 'TL' | 'EUR';

export type DateFormat = 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'ISO';

// =====================================================================================
// Error Types
// =====================================================================================

export class ApiClientError extends Error {
  public code?: string;
  public status?: number;
  public response?: any;

  constructor(message: string, code?: string, status?: number, response?: any) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.response = response;
  }
}

export class ValidationError extends Error {
  public errors: FormFieldError[];

  constructor(message: string, errors: FormFieldError[] = []) {
    super(message);
    this.name = 'ValidationError';
    this.errors = errors;
  }
}