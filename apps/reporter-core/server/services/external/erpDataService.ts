/**
 * ERP Data Service - Enhanced API integration with proper error handling
 * Turkish Business Reporter System
 */

import { APIClient } from '../../../api-config';
import logger from '../../config/logger';
import moment from 'moment-timezone';

export interface ERPApiResponse<T = any> {
  success: boolean;
  data: T;
  timestamp: string;
  recordCount: number;
  source: string;
  cacheDuration?: number;
}

export interface ERPApiError {
  code: string;
  message: string;
  details?: any;
  timestamp: string;
  endpoint: string;
}

export interface SyncResult {
  endpoint: string;
  success: boolean;
  recordsProcessed: number;
  recordsInserted: number;
  recordsUpdated: number;
  errors: string[];
  duration: number;
  timestamp: string;
}

// Data transformation interfaces based on database schema
export interface SalesTransactionData {
  seri: string;
  fat_no: number;
  tarih: Date;
  yil: number;
  ay: number;
  gun: number;
  vade?: number;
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
  alis?: number;
  satis?: number;
  usd_alis?: number;
  usd_satis?: number;
  satis_tutar: number;
  b_kar?: number;
  toplam_kar?: number;
  kaynak?: string;
  depo_no?: number;
  sth_adr_no?: number;
  teslim_turu?: string;
}

export interface PurchaseTransactionData {
  db?: string;
  donem?: string;
  yil: number;
  ay: number;
  tarih: Date;
  seri: string;
  sira: number;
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
  alis?: number;
  al_tutar?: number;
  al_doviz: 'USD' | 'TL' | 'EUR';
  orj?: number;
  stok_doviz?: 'USD' | 'TL' | 'EUR';
  orjinal_toplam?: number;
  usd_toplam: number;
  vade?: number;
}

export interface InventoryData {
  stok_kodu: string;
  stok_adi: string;
  kat1?: string;
  kat2?: string;
  kat3?: string;
  kat4?: string;
  kat5?: string;
  marka?: string;
  urun_sorumlusu?: string;
  eldeki_miktar: number;
  usd_maliyet?: number;
  envanter: number;
  envanter_360?: number;
  envanter_240?: number;
  envanter_120?: number;
  envanter_90?: number;
  envanter_60?: number;
  envanter_45?: number;
  envanter_30?: number;
  son_alistan_gecen_gun?: number;
  son_alis_tarihi?: Date;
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
  ith_ics?: 'İTH' | 'İCS' | 'HER';
  siparis?: number;
  siparis_istanbul?: number;
  siparis_ankara?: number;
  siparis_gaziantep?: number;
  siparis_toplam?: number;
  stok_istanbul?: number;
  stok_ankara?: number;
  stok_gaziantep?: number;
  stok_toplam?: number;
}

export interface StockMasterData {
  sto_kod: string;
  sto_isim: string;
  sto_uretici_kodu?: string;
  bar_kodu?: string;
  sto_marka?: string;
  sto_doviz_cinsi?: 'USD' | 'TL' | 'EUR';
  sto_kat1_adi?: string;
  sto_kat2_adi?: string;
  sto_kat3_adi?: string;
  sto_urun_sorkod?: string;
}

export interface CustomerData {
  cari_kod: string;
  cari_unvan: string;
  cari_vdaire_no?: string;
  cari_temsilci_kodu?: string;
  adr_il?: string;
  cari_doviz_cinsi: 'USD' | 'TL' | 'EUR';
}

/**
 * Enhanced ERP Data Service with caching, error handling, and Turkish business logic
 */
export class ERPDataService {
  private apiClient: APIClient;
  private cache: Map<string, { data: any; timestamp: number; ttl: number }>;
  private readonly defaultCacheTTL = 5 * 60 * 1000; // 5 minutes
  private readonly rateLimitDelay = 100; // 100ms between requests

  constructor() {
    this.apiClient = new APIClient();
    this.cache = new Map();
  }

  /**
   * Generic method to fetch data with caching and error handling
   */
  private async fetchWithCache<T>(
    key: string,
    fetchFunction: () => Promise<T>,
    cacheTTL: number = this.defaultCacheTTL
  ): Promise<ERPApiResponse<T>> {
    const startTime = Date.now();
    
    try {
      // Check cache first
      const cached = this.cache.get(key);
      if (cached && Date.now() - cached.timestamp < cached.ttl) {
        logger.info(`Cache hit for ${key}`);
        return {
          success: true,
          data: cached.data,
          timestamp: moment().tz('Europe/Istanbul').toISOString(),
          recordCount: Array.isArray(cached.data) ? cached.data.length : 1,
          source: 'cache',
          cacheDuration: Date.now() - startTime
        };
      }

      // Fetch from API
      logger.info(`Fetching data from ERP API: ${key}`);
      const data = await fetchFunction();
      
      // Cache the result
      this.cache.set(key, {
        data,
        timestamp: Date.now(),
        ttl: cacheTTL
      });

      const duration = Date.now() - startTime;
      logger.info(`Successfully fetched ${key} in ${duration}ms`);

      return {
        success: true,
        data,
        timestamp: moment().tz('Europe/Istanbul').toISOString(),
        recordCount: Array.isArray(data) ? data.length : 1,
        source: 'api'
      };

    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      
      logger.error(`Failed to fetch ${key} after ${duration}ms:`, error);
      
      throw {
        code: 'ERP_API_ERROR',
        message: `Failed to fetch ${key}: ${errorMsg}`,
        details: error,
        timestamp: moment().tz('Europe/Istanbul').toISOString(),
        endpoint: key
      } as ERPApiError;
    }
  }

  /**
   * Get Sales Data with Turkish date handling
   */
  async getSalesData(beginDate?: string): Promise<ERPApiResponse<SalesTransactionData[]>> {
    const dateParam = beginDate || moment().subtract(3, 'months').format('DD.MM.YYYY');
    const cacheKey = `sales_${dateParam}`;
    
    return this.fetchWithCache(cacheKey, async () => {
      const rawData = await this.apiClient.getSatislar(dateParam);
      return this.transformSalesData(rawData as any[]);
    });
  }

  /**
   * Get Purchase Data with Turkish date handling
   */
  async getPurchaseData(beginDate?: string): Promise<ERPApiResponse<PurchaseTransactionData[]>> {
    const dateParam = beginDate || moment().subtract(3, 'months').format('DD.MM.YYYY');
    const cacheKey = `purchases_${dateParam}`;
    
    return this.fetchWithCache(cacheKey, async () => {
      const rawData = await this.apiClient.getAlislar(dateParam);
      return this.transformPurchaseData(rawData as any[]);
    });
  }

  /**
   * Get Inventory Data
   */
  async getInventoryData(): Promise<ERPApiResponse<InventoryData[]>> {
    const cacheKey = 'inventory';
    
    return this.fetchWithCache(cacheKey, async () => {
      const rawData = await this.apiClient.getEnvanter();
      return this.transformInventoryData(rawData as any[]);
    }, 10 * 60 * 1000); // 10 minutes cache for inventory
  }

  /**
   * Get Stock Master Data
   */
  async getStockMasterData(): Promise<ERPApiResponse<StockMasterData[]>> {
    const cacheKey = 'stock_master';
    
    return this.fetchWithCache(cacheKey, async () => {
      const rawData = await this.apiClient.getAktifStoklar();
      return this.transformStockMasterData(rawData as any[]);
    }, 30 * 60 * 1000); // 30 minutes cache for stock master
  }

  /**
   * Get Customer Data
   */
  async getCustomerData(): Promise<ERPApiResponse<CustomerData[]>> {
    const cacheKey = 'customers';
    
    return this.fetchWithCache(cacheKey, async () => {
      const rawData = await this.apiClient.getAktifCariler();
      return this.transformCustomerData(rawData);
    }, 60 * 60 * 1000); // 1 hour cache for customers
  }

  /**
   * Transform sales data with Turkish business logic
   */
  private transformSalesData(rawData: any[]): SalesTransactionData[] {
    if (!Array.isArray(rawData)) {
      throw new Error('Invalid sales data format: expected array');
    }

    return rawData.map(item => {
      // Parse Turkish date format
      const tarih = this.parseTurkishDate(item.tarih);
      
      return {
        seri: this.validateString(item.seri, 'seri'),
        fat_no: this.validateNumber(item.fat_no || item.fatNo, 'fat_no'),
        tarih,
        yil: tarih.getFullYear(),
        ay: tarih.getMonth() + 1,
        gun: tarih.getDate(),
        vade: this.safeNumber(item.vade),
        cari_kodu: this.validateString(item.cari_kodu || item.cariKodu, 'cari_kodu'),
        cari_unvani: this.validateString(item.cari_unvani || item.cariUnvani, 'cari_unvani'),
        vkn: this.safeString(item.vkn),
        sevk_ilce: this.safeString(item.sevk_ilce || item.sevkIlce),
        sevk_il: this.safeString(item.sevk_il || item.sevkIl),
        sevk_ulke: this.safeString(item.sevk_ulke || item.sevkUlke) || 'TÜRKİYE',
        cari_ilce: this.safeString(item.cari_ilce || item.cariIlce),
        cari_il: this.safeString(item.cari_il || item.cariIl),
        cari_ulke: this.safeString(item.cari_ulke || item.cariUlke) || 'TÜRKİYE',
        satici: this.safeString(item.satici),
        temsilci: this.safeString(item.temsilci),
        stok_kodu: this.validateString(item.stok_kodu || item.stokKodu, 'stok_kodu'),
        stok_adi: this.validateString(item.stok_adi || item.stokAdi, 'stok_adi'),
        marka: this.safeString(item.marka),
        temel_kat: this.safeString(item.temel_kat || item.temelKat),
        kat1: this.safeString(item.kat1),
        kat2: this.safeString(item.kat2),
        kat3: this.safeString(item.kat3),
        kat4: this.safeString(item.kat4),
        kat5: this.safeString(item.kat5),
        miktar: this.validatePositiveNumber(item.miktar, 'miktar'),
        doviz: this.validateCurrency(item.doviz || item.para_birimi || 'USD'),
        alis: this.safeNumber(item.alis),
        satis: this.safeNumber(item.satis),
        usd_alis: this.safeNumber(item.usd_alis || item.usdAlis),
        usd_satis: this.safeNumber(item.usd_satis || item.usdSatis),
        satis_tutar: this.validatePositiveNumber(item.satis_tutar || item.satisTutar, 'satis_tutar'),
        b_kar: this.safeNumber(item.b_kar || item.bKar),
        toplam_kar: this.safeNumber(item.toplam_kar || item.toplamKar),
        kaynak: this.safeString(item.kaynak),
        depo_no: this.safeNumber(item.depo_no || item.depoNo),
        sth_adr_no: this.safeNumber(item.sth_adr_no || item.sthAdrNo),
        teslim_turu: this.safeString(item.teslim_turu || item.teslimTuru)
      };
    });
  }

  /**
   * Transform purchase data with Turkish business logic
   */
  private transformPurchaseData(rawData: any[]): PurchaseTransactionData[] {
    if (!Array.isArray(rawData)) {
      throw new Error('Invalid purchase data format: expected array');
    }

    return rawData.map(item => {
      const tarih = this.parseTurkishDate(item.tarih);
      
      return {
        db: this.safeString(item.db),
        donem: this.safeString(item.donem),
        yil: tarih.getFullYear(),
        ay: tarih.getMonth() + 1,
        tarih,
        seri: this.validateString(item.seri, 'seri'),
        sira: this.validateNumber(item.sira, 'sira'),
        ft_seri: this.safeString(item.ft_seri || item.ftSeri),
        ft_sira: this.safeString(item.ft_sira || item.ftSira),
        ef_no: this.safeString(item.ef_no || item.efNo),
        cari_kod: this.validateString(item.cari_kod || item.cariKod, 'cari_kod'),
        cari_adi: this.validateString(item.cari_adi || item.cariAdi, 'cari_adi'),
        stok_kod: this.validateString(item.stok_kod || item.stokKod, 'stok_kod'),
        stok_adi: this.validateString(item.stok_adi || item.stokAdi, 'stok_adi'),
        temel_kategori: this.safeString(item.temel_kategori || item.temelKategori),
        kat1: this.safeString(item.kat1),
        kat2: this.safeString(item.kat2),
        kat3: this.safeString(item.kat3),
        kat4: this.safeString(item.kat4),
        kat5: this.safeString(item.kat5),
        marka: this.safeString(item.marka),
        miktar: this.validatePositiveNumber(item.miktar, 'miktar'),
        alis: this.safeNumber(item.alis),
        al_tutar: this.safeNumber(item.al_tutar || item.alTutar),
        al_doviz: this.validateCurrency(item.al_doviz || item.alDoviz || 'USD'),
        orj: this.safeNumber(item.orj),
        stok_doviz: this.safeString(item.stok_doviz || item.stokDoviz) as 'USD' | 'TL' | 'EUR' | undefined,
        orjinal_toplam: this.safeNumber(item.orjinal_toplam || item.orjinalToplam),
        usd_toplam: this.validatePositiveNumber(item.usd_toplam || item.usdToplam, 'usd_toplam'),
        vade: this.safeNumber(item.vade)
      };
    });
  }

  /**
   * Transform inventory data with Turkish business logic
   */
  private transformInventoryData(rawData: any[]): InventoryData[] {
    if (!Array.isArray(rawData)) {
      throw new Error('Invalid inventory data format: expected array');
    }

    return rawData.map(item => ({
      stok_kodu: this.validateString(item.stok_kodu || item.stokKodu, 'stok_kodu'),
      stok_adi: this.validateString(item.stok_adi || item.stokAdi, 'stok_adi'),
      kat1: this.safeString(item.kat1),
      kat2: this.safeString(item.kat2),
      kat3: this.safeString(item.kat3),
      kat4: this.safeString(item.kat4),
      kat5: this.safeString(item.kat5),
      marka: this.safeString(item.marka),
      urun_sorumlusu: this.safeString(item.urun_sorumlusu || item.urunSorumlusu),
      eldeki_miktar: this.safeNumber(item.eldeki_miktar || item.eldekiMiktar) || 0,
      usd_maliyet: this.safeNumber(item.usd_maliyet || item.usdMaliyet),
      envanter: this.safeNumber(item.envanter) || 0,
      envanter_360: this.safeNumber(item.envanter_360) || 0,
      envanter_240: this.safeNumber(item.envanter_240) || 0,
      envanter_120: this.safeNumber(item.envanter_120) || 0,
      envanter_90: this.safeNumber(item.envanter_90) || 0,
      envanter_60: this.safeNumber(item.envanter_60) || 0,
      envanter_45: this.safeNumber(item.envanter_45) || 0,
      envanter_30: this.safeNumber(item.envanter_30) || 0,
      son_alistan_gecen_gun: this.safeNumber(item.son_alistan_gecen_gun),
      son_alis_tarihi: this.safeTurkishDate(item.son_alis_tarihi),
      son_alis_fiyat: this.safeNumber(item.son_alis_fiyat),
      son_alis_cari_kodu: this.safeString(item.son_alis_cari_kodu),
      son_alis_cari: this.safeString(item.son_alis_cari),
      son_alis_miktar: this.safeNumber(item.son_alis_miktar),
      son_alis_vade: this.safeNumber(item.son_alis_vade),
      ciro_3_ay_once: this.safeNumber(item.ciro_3_ay_once) || 0,
      kar_3_ay_once: this.safeNumber(item.kar_3_ay_once) || 0,
      ciro_2_ay_once: this.safeNumber(item.ciro_2_ay_once) || 0,
      kar_2_ay_once: this.safeNumber(item.kar_2_ay_once) || 0,
      ciro_1_ay_once: this.safeNumber(item.ciro_1_ay_once) || 0,
      kar_1_ay_once: this.safeNumber(item.kar_1_ay_once) || 0,
      ciro_mevcut_ay: this.safeNumber(item.ciro_mevcut_ay) || 0,
      kar_mevcut_ay: this.safeNumber(item.kar_mevcut_ay) || 0,
      sat_adet_3_ay_once: this.safeNumber(item.sat_adet_3_ay_once) || 0,
      sat_adet_2_ay_once: this.safeNumber(item.sat_adet_2_ay_once) || 0,
      sat_adet_1_ay_once: this.safeNumber(item.sat_adet_1_ay_once) || 0,
      sat_adet_mevcut_ay: this.safeNumber(item.sat_adet_mevcut_ay) || 0,
      ith_ics: this.validateIthIcs(item.ith_ics),
      siparis: this.safeNumber(item.siparis) || 0,
      siparis_istanbul: this.safeNumber(item.siparis_istanbul) || 0,
      siparis_ankara: this.safeNumber(item.siparis_ankara) || 0,
      siparis_gaziantep: this.safeNumber(item.siparis_gaziantep) || 0,
      siparis_toplam: this.safeNumber(item.siparis_toplam) || 0,
      stok_istanbul: this.safeNumber(item.stok_istanbul) || 0,
      stok_ankara: this.safeNumber(item.stok_ankara) || 0,
      stok_gaziantep: this.safeNumber(item.stok_gaziantep) || 0,
      stok_toplam: this.safeNumber(item.stok_toplam) || 0
    }));
  }

  /**
   * Transform stock master data
   */
  private transformStockMasterData(rawData: any[]): StockMasterData[] {
    if (!Array.isArray(rawData)) {
      throw new Error('Invalid stock master data format: expected array');
    }

    return rawData.map(item => ({
      sto_kod: this.validateString(item.sto_kod || item.stoKod, 'sto_kod'),
      sto_isim: this.validateString(item.sto_isim || item.stoIsim, 'sto_isim'),
      sto_uretici_kodu: this.safeString(item.sto_uretici_kodu || item.stoUreticiKodu),
      bar_kodu: this.safeString(item.bar_kodu || item.barKodu),
      sto_marka: this.safeString(item.sto_marka || item.stoMarka),
      sto_doviz_cinsi: this.safeString(item.sto_doviz_cinsi || item.stoDovizCinsi) as 'USD' | 'TL' | 'EUR' | undefined,
      sto_kat1_adi: this.safeString(item.sto_kat1_adi || item.stoKat1Adi),
      sto_kat2_adi: this.safeString(item.sto_kat2_adi || item.stoKat2Adi),
      sto_kat3_adi: this.safeString(item.sto_kat3_adi || item.stoKat3Adi),
      sto_urun_sorkod: this.safeString(item.sto_urun_sorkod || item.stoUrunSorkod)
    }));
  }

  /**
   * Transform customer data
   */
  private transformCustomerData(rawData: any): CustomerData[] {
    // Handle wrapped response format
    let customerArray: any[];
    if (rawData && rawData.cariler && Array.isArray(rawData.cariler)) {
      customerArray = rawData.cariler;
    } else if (Array.isArray(rawData)) {
      customerArray = rawData;
    } else {
      throw new Error('Invalid customer data format: expected array or wrapped object with cariler property');
    }

    return customerArray.map(item => ({
      cari_kod: this.validateString(item.cari_kod || item.cariKod || item.cari_kodu, 'cari_kod'),
      cari_unvan: this.validateString(item.cari_unvan || item.cariUnvan || item.cari_adi, 'cari_unvan'),
      cari_vdaire_no: this.safeString(item.cari_vdaire_no || item.cariVdaireNo || item.vdaire_no),
      cari_temsilci_kodu: this.safeString(item.cari_temsilci_kodu || item.cariTemsilciKodu || item.temsilci_kodu),
      adr_il: this.safeString(item.adr_il || item.adrIl || item.il),
      cari_doviz_cinsi: this.validateCurrency(item.cari_doviz_cinsi || item.cariDovizCinsi || item.doviz_cinsi || 'USD')
    }));
  }

  /**
   * Validation and transformation helper methods
   */
  private parseTurkishDate(dateStr: any): Date {
    if (!dateStr) throw new Error('Date is required');
    
    if (dateStr instanceof Date) return dateStr;
    
    // Handle various Turkish date formats
    const formats = ['DD.MM.YYYY', 'YYYY-MM-DD', 'DD/MM/YYYY'];
    for (const format of formats) {
      const parsed = moment(dateStr, format, true);
      if (parsed.isValid()) {
        return parsed.toDate();
      }
    }
    
    // Try ISO format as fallback
    const isoDate = new Date(dateStr);
    if (!isNaN(isoDate.getTime())) {
      return isoDate;
    }
    
    throw new Error(`Invalid date format: ${dateStr}`);
  }

  private safeTurkishDate(dateStr: any): Date | undefined {
    try {
      return dateStr ? this.parseTurkishDate(dateStr) : undefined;
    } catch {
      return undefined;
    }
  }

  private validateString(value: any, fieldName: string): string {
    if (!value || typeof value !== 'string') {
      throw new Error(`${fieldName} is required and must be a string`);
    }
    return value.trim();
  }

  private safeString(value: any): string | undefined {
    return value && typeof value === 'string' ? value.trim() : undefined;
  }

  private validateNumber(value: any, fieldName: string): number {
    const num = Number(value);
    if (isNaN(num)) {
      throw new Error(`${fieldName} must be a valid number`);
    }
    return num;
  }

  private validatePositiveNumber(value: any, fieldName: string): number {
    const num = this.validateNumber(value, fieldName);
    if (num < 0) {
      throw new Error(`${fieldName} must be a positive number`);
    }
    return num;
  }

  private safeNumber(value: any): number | undefined {
    if (value === null || value === undefined || value === '') return undefined;
    const num = Number(value);
    return isNaN(num) ? undefined : num;
  }

  private validateCurrency(value: any): 'USD' | 'TL' | 'EUR' {
    const currency = String(value).toUpperCase();
    if (!['USD', 'TL', 'EUR'].includes(currency)) {
      return 'USD'; // Default to USD for Turkish business
    }
    return currency as 'USD' | 'TL' | 'EUR';
  }

  private validateIthIcs(value: any): 'İTH' | 'İCS' | 'HER' | undefined {
    if (!value) return undefined;
    const val = String(value).toUpperCase();
    return ['İTH', 'İCS', 'HER'].includes(val) ? (val as 'İTH' | 'İCS' | 'HER') : undefined;
  }

  /**
   * Clear cache for specific key or all cache
   */
  clearCache(key?: string): void {
    if (key) {
      this.cache.delete(key);
      logger.info(`Cache cleared for key: ${key}`);
    } else {
      this.cache.clear();
      logger.info('All cache cleared');
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; keys: string[] } {
    return {
      size: this.cache.size,
      keys: Array.from(this.cache.keys())
    };
  }

  /**
   * Test connection to ERP system
   */
  async testConnection(): Promise<{ success: boolean; message: string; responseTime: number }> {
    const startTime = Date.now();
    
    try {
      await this.apiClient.testConnection();
      const responseTime = Date.now() - startTime;
      
      return {
        success: true,
        message: 'ERP connection successful',
        responseTime
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : 'Connection failed';
      
      return {
        success: false,
        message: errorMsg,
        responseTime
      };
    }
  }
}

export default ERPDataService;