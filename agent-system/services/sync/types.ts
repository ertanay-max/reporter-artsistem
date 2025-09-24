export interface SyncConfig {
  erp: {
    baseUrl: string;
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
    username?: string;
    password?: string;
    rateLimit: {
      requests: number;
      windowMs: number;
    };
  };
  chunks: {
    defaultSize: number;
    maxSize: number;
    sizes: {
      stoklar: number;
      cariler: number;
      alislar: number;
      satislar: number;
      envanter: number;
    };
  };
  database: {
    batchSize: number;
    transactionTimeout: number;
    connectionPool: {
      min: number;
      max: number;
    };
  };
  monitoring: {
    progressUpdateInterval: number;
    metricsRetentionDays: number;
  };
}

export interface ERPApiResponse<T = any> {
  success: boolean;
  data: T[];
  totalCount?: number;
  currentPage?: number;
  totalPages?: number;
  message?: string;
  error?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  offset?: number;
}

export interface SyncProgress {
  id: string;
  dataType: DataType;
  status: SyncStatus;
  totalRecords: number;
  processedRecords: number;
  successfulRecords: number;
  failedRecords: number;
  currentChunk: number;
  totalChunks: number;
  startTime: Date;
  endTime?: Date;
  lastUpdate: Date;
  estimatedTimeRemaining?: number;
  recordsPerSecond?: number;
  errorCount: number;
  lastError?: SyncError;
  metadata?: {
    [key: string]: any;
  };
}

export interface SyncError {
  id: string;
  timestamp: Date;
  errorType: 'API_ERROR' | 'DATABASE_ERROR' | 'VALIDATION_ERROR' | 'NETWORK_ERROR' | 'BUSINESS_LOGIC_ERROR';
  message: string;
  stackTrace?: string;
  context?: {
    dataType?: DataType;
    recordId?: string;
    chunkIndex?: number;
    apiEndpoint?: string;
    [key: string]: any;
  };
  retryCount: number;
  resolved: boolean;
}

export type DataType = 'stoklar' | 'cariler' | 'alislar' | 'satislar' | 'envanter';

export type SyncStatus = 
  | 'PENDING' 
  | 'INITIALIZING' 
  | 'IN_PROGRESS' 
  | 'PAUSED' 
  | 'COMPLETED' 
  | 'FAILED' 
  | 'CANCELLED' 
  | 'RECOVERING';

export interface SyncJobRequest {
  dataTypes: DataType[];
  forceFullSync?: boolean;
  skipValidation?: boolean;
  chunkSize?: number;
  priority?: 'LOW' | 'NORMAL' | 'HIGH';
  scheduledTime?: Date;
  filters?: {
    dateFrom?: string;
    dateTo?: string;
    [key: string]: any;
  };
}

export interface SyncJobResponse {
  jobId: string;
  status: SyncStatus;
  message: string;
  estimatedDuration?: number;
  dataTypes: DataType[];
}

// Turkish Business Types
export interface TurkishBusinessData {
  vkn?: string;
  tckn?: string;
  currency: 'TL' | 'USD' | 'EUR';
  kdvRate?: number;
  kdvAmount?: number;
  netAmount?: number;
  grossAmount?: number;
}

export interface CurrencyConversion {
  from: string;
  to: string;
  rate: number;
  date: Date;
  source: 'TCMB' | 'MANUAL' | 'ERP';
}

// Database Types
export interface ApiSyncLog {
  id: string;
  dataType: DataType;
  status: SyncStatus;
  startTime: Date;
  endTime?: Date;
  totalRecords: number;
  processedRecords: number;
  successfulRecords: number;
  failedRecords: number;
  errorMessage?: string;
  metadata?: any;
  createdAt: Date;
  updatedAt: Date;
}

export interface SyncMetrics {
  id: string;
  syncLogId: string;
  metricType: 'PERFORMANCE' | 'ERROR' | 'BUSINESS';
  metricName: string;
  metricValue: number;
  unit: string;
  timestamp: Date;
  metadata?: any;
}

// ERP Data Types - Updated for raw_stoklar structure (11 fields)
export interface ERPStok {
  sto_kod: string;
  sto_isim: string;
  sto_uretici_kodu?: string;
  bar_kodu?: string;
  sto_marka?: string;
  sto_doviz_cinsi?: string;
  sto_kat1_adi?: string;
  sto_kat2_adi?: string;
  sto_kat3_adi?: string;
  sto_urun_sorkod?: string;
  last_sync?: string;
}

// Updated for raw_cariler structure (7 fields)
export interface ERPCari {
  cari_kod: string;
  cari_unvan: string;
  cari_vdaire_no?: string;
  cari_temsilci_kodu?: string;
  adr_il?: string;
  cari_doviz_cinsi?: string;
  sync_status?: string;
}

// Updated for raw_alislar structure (32 fields)
export interface ERPAlis {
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
  cari_adi?: string;
  stok_kod: string;
  stok_adi?: string;
  temel_kategori?: string;
  kat1?: string;
  kat2?: string;
  kat3?: string;
  kat4?: string;
  kat5?: string;
  marka?: string;
  miktar: number;
  alis?: number;
  al_tutar?: number;
  al_doviz?: string;
  orj?: number;
  stok_doviz?: string;
  orjinal_toplam?: number;
  usd_toplam?: number;
  vade?: number;
  created_at?: string;
  updated_at?: string;
}

// Updated for raw_satislar structure (42 fields)
export interface ERPSatis {
  seri: string;
  fat_no: string;
  tarih: string;
  yil?: number;
  ay?: number;
  gun?: number;
  vade?: number;
  cari_kodu: string;
  cari_unvani?: string;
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
  stok_adi?: string;
  marka?: string;
  temel_kat?: string;
  kat1?: string;
  kat2?: string;
  kat3?: string;
  kat4?: string;
  kat5?: string;
  miktar: number;
  doviz?: string;
  alis?: number;
  satis?: number;
  usd_alis?: number;
  usd_satis?: number;
  satis_tutar?: number;
  b_kar?: number;
  toplam_kar?: number;
  kaynak?: string;
  depo_no?: string;
  sth_adr_no?: string;
  teslim_turu?: string;
  created_at?: string;
  updated_at?: string;
}

// Updated for raw_envanter structure (49 fields)
export interface ERPEnvanter {
  stok_kodu: string;
  stok_adi?: string;
  kat1?: string;
  kat2?: string;
  kat3?: string;
  kat4?: string;
  kat5?: string;
  marka?: string;
  urun_sorumlusu?: string;
  eldeki_miktar?: number;
  usd_maliyet?: number;
  envanter?: number;
  envanter_360?: number;
  envanter_240?: number;
  envanter_120?: number;
  envanter_90?: number;
  envanter_60?: number;
  envanter_45?: number;
  envanter_30?: number;
  son_alistan_gecen_gun?: number;
  son_alis_tarihi?: string;
  son_alis_fiyat?: number;
  son_alis_cari_kodu?: string;
  son_alis_cari?: string;
  son_alis_miktar?: number;
  son_alis_vade?: number;
  ciro_3_ay_once?: number;
  kar_3_ay_once?: number;
  ciro_2_ay_once?: number;
  kar_2_ay_once?: number;
  ciro_1_ay_once?: number;
  kar_1_ay_once?: number;
  ciro_mevcut_ay?: number;
  kar_mevcut_ay?: number;
  sat_adet_3_ay_once?: number;
  sat_adet_2_ay_once?: number;
  sat_adet_1_ay_once?: number;
  sat_adet_mevcut_ay?: number;
  ith_ics?: string;
  siparis?: number;
  siparis_istanbul?: number;
  siparis_ankara?: number;
  siparis_gaziantep?: number;
  siparis_toplam?: number;
  stok_istanbul?: number;
  stok_ankara?: number;
  stok_gaziantep?: number;
  stok_toplam?: number;
  last_sync?: string;
  created_at?: string;
  updated_at?: string;
}

// Chunk Processing Types
export interface ChunkProcessor<T> {
  process(chunk: T[], chunkIndex: number, totalChunks: number): Promise<ChunkResult>;
}

export interface ChunkResult {
  successful: number;
  failed: number;
  errors: SyncError[];
  processedRecords: any[];
  metadata?: any;
}

export interface RetryPolicy {
  maxAttempts: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
  retryableErrors: string[];
}