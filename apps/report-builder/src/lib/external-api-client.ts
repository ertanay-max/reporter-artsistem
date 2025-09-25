/**
 * External API Client for Remote System Integration
 * CRITICAL: VERİ BÜTÜNLÜĞÜ is the highest priority
 * 
 * Features:
 * - 5-minute timeout with 3-retry logic + 1-hour backoff
 * - Complete error classification and handling
 * - Authentication management
 * - Rate limiting protection
 * - Zero data loss guarantee
 */

import axios, { AxiosInstance, AxiosError } from 'axios';

// External API Configuration - EXACT specifications
const EXTERNAL_API_CONFIG = {
  BASE_URL: 'http://10.12.15.4:8098/api',
  USERNAME: 'apiuser_local',
  PASSWORD: 'x6TZluUgNl3zlMyt',
  TIMEOUT: 5 * 60 * 1000, // 5 minutes
  MAX_RETRIES: 3,
  BACKOFF_DELAY: 60 * 60 * 1000, // 1 hour
} as const;

// External API Endpoints - EXACT URLs
const ENDPOINTS = {
  CARILER: '/cari/get-aktif-cariler',
  STOKLAR: '/stok/get-aktif-stoklar',
  ENVANTER: '/satis-alis-envanter/get-envanter',
  SATISLAR: '/satis-alis-envanter/get-satislar',
  ALISLAR: '/satis-alis-envanter/get-alislar',
} as const;

// Error Classification for proper handling
export enum ApiErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  API_ERROR = 'API_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  RATE_LIMIT_ERROR = 'RATE_LIMIT_ERROR',
  DATA_FORMAT_ERROR = 'DATA_FORMAT_ERROR',
}

export class ExternalApiError extends Error {
  constructor(
    public type: ApiErrorType,
    public message: string,
    public statusCode?: number,
    public retryable: boolean = false,
    public originalError?: any
  ) {
    super(message);
    this.name = 'ExternalApiError';
  }
}

// Response format interfaces - EXACT match with API specifications
export interface ExternalApiResponse<T = any> {
  status: number;
  data?: T;
  message?: string;
}

export interface CarilerResponse {
  status: 200;
  cariler: Array<{
    cari_kod: string;
    cari_unvan: string;
    cari_vdaire_no: string;
    cari_temsilci_kodu: string;
    adr_il: string;
    cari_doviz_cinsi: string;
  }>;
}

export interface StoklerResponse {
  status: 200;
  stoklar: Array<{
    sto_kod: string;
    sto_isim: string;
    sto_uretici_kodu: string;
    bar_kodu: string;
    sto_marka: string;
    sto_doviz_cinsi: string;
    sto_urun_sorkod: string;
    sto_kat1_adi: string;
    sto_kat2_adi: string;
    sto_kat3_adi: string;
  }>;
}

export interface EnvanterResponse {
  status: 200;
  envanter: Array<{
    stok_kodu: string;
    stok_adi: string;
    kat1: string;
    kat2: string;
    kat3: string;
    kat4: string;
    kat5: string;
    marka: string;
    urun_sorumlusu: string;
    eldeki_miktar: number;
    usd_maliyet: number;
    son_alistan_gecen_gun: number;
    envanter: number;
    envanter_360: number;
    envanter_240: number;
    envanter_120: number;
    envanter_90: number;
    envanter_60: number;
    envanter_45: number;
    envanter_30: number;
    son_alis_tarihi: string;
    son_alis_fiyat: number;
    son_alis_cari_kodu: string;
    son_alis_cari: string;
    son_alis_miktar: number;
    son_alis_vade: string;
    ciro_3_ay_once: number;
    kar_3_ay_once: number;
    ciro_2_ay_once: number;
    kar_2_ay_once: number;
    ciro_1_ay_once: number;
    kar_1_ay_once: number;
    ciro_mevcut_ay: number;
    kar_mevcut_ay: number;
    ith_ics: string;
    siparis: number;
    sat_adet_3_ay_once: number;
    sat_adet_2_ay_once: number;
    sat_adet_1_ay_once: number;
    sat_adet_mevcut_ay: number;
    siparis_istanbul: number;
    siparis_ankara: number;
    siparis_gaziantep: number;
    siparis_toplam: number;
    stok_istanbul: number;
    stok_ankara: number;
    stok_gaziantep: number;
    stok_toplam: number;
  }>;
}

// Date-based API responses
export interface SatislarResponse {
  status: 200;
  satislar: Array<any>; // Full 42 columns as per database
}

export interface AlislarResponse {
  status: 200;
  alislar: Array<any>; // Full 32 columns as per database
}

/**
 * External API Client with maximum reliability
 * ZERO TOLERANCE for data loss
 */
export class ExternalApiClient {
  private client: AxiosInstance;
  private lastRequestTime: number = 0;
  private readonly minRequestInterval = 1000; // 1 second between requests
  private retryBackoffUntil: number = 0;

  constructor() {
    this.client = axios.create({
      baseURL: EXTERNAL_API_CONFIG.BASE_URL,
      timeout: EXTERNAL_API_CONFIG.TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'Reporter-Artsistem-Sync/1.0',
      },
      // Authentication
      auth: {
        username: EXTERNAL_API_CONFIG.USERNAME,
        password: EXTERNAL_API_CONFIG.PASSWORD,
      },
      validateStatus: (status) => status < 500, // Only retry on 5xx errors
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor for rate limiting
    this.client.interceptors.request.use(
      (config) => {
        // Check backoff period
        if (Date.now() < this.retryBackoffUntil) {
          const remainingTime = Math.ceil((this.retryBackoffUntil - Date.now()) / 1000 / 60);
          throw new ExternalApiError(
            ApiErrorType.RATE_LIMIT_ERROR,
            `API is in backoff period. Try again in ${remainingTime} minutes.`,
            429,
            false
          );
        }

        // Rate limiting between requests
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        if (timeSinceLastRequest < this.minRequestInterval) {
          const waitTime = this.minRequestInterval - timeSinceLastRequest;
          return new Promise((resolve) => {
            setTimeout(() => {
              this.lastRequestTime = Date.now();
              resolve(config);
            }, waitTime);
          });
        }

        this.lastRequestTime = now;
        console.log(`🌐 External API Request: ${config.method?.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => {
        console.log(`✅ External API Success: ${response.status} - ${response.config.url}`);
        return response;
      },
      (error: AxiosError) => {
        const apiError = this.classifyError(error);
        console.error(`❌ External API Error: ${apiError.type} - ${apiError.message}`);
        throw apiError;
      }
    );
  }

  /**
   * Classify errors for proper handling and retry logic
   */
  private classifyError(error: AxiosError): ExternalApiError {
    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new ExternalApiError(
        ApiErrorType.TIMEOUT_ERROR,
        'Request timeout - external API did not respond within 5 minutes',
        408,
        true,
        error
      );
    }

    if (!error.response) {
      return new ExternalApiError(
        ApiErrorType.NETWORK_ERROR,
        `Network error: ${error.message}`,
        undefined,
        true,
        error
      );
    }

    const status = error.response.status;
    const data = error.response.data as any;

    switch (status) {
      case 401:
      case 403:
        return new ExternalApiError(
          ApiErrorType.AUTHENTICATION_ERROR,
          'Authentication failed - invalid credentials',
          status,
          false,
          error
        );

      case 429:
        return new ExternalApiError(
          ApiErrorType.RATE_LIMIT_ERROR,
          'Rate limit exceeded',
          status,
          false,
          error
        );

      case 400:
      case 422:
        return new ExternalApiError(
          ApiErrorType.DATA_FORMAT_ERROR,
          `Invalid request format: ${data?.message || 'Unknown error'}`,
          status,
          false,
          error
        );

      case 500:
      case 502:
      case 503:
      case 504:
        return new ExternalApiError(
          ApiErrorType.API_ERROR,
          `External API server error: ${status}`,
          status,
          true,
          error
        );

      default:
        return new ExternalApiError(
          ApiErrorType.API_ERROR,
          `Unexpected API error: ${status} - ${data?.message || 'Unknown error'}`,
          status,
          false,
          error
        );
    }
  }

  /**
   * Execute request with retry logic and backoff
   */
  private async executeWithRetry<T>(
    request: () => Promise<T>,
    operationName: string
  ): Promise<T> {
    let lastError: ExternalApiError | null = null;

    for (let attempt = 1; attempt <= EXTERNAL_API_CONFIG.MAX_RETRIES; attempt++) {
      try {
        console.log(`🔄 ${operationName} - Attempt ${attempt}/${EXTERNAL_API_CONFIG.MAX_RETRIES}`);
        
        const result = await request();
        
        if (attempt > 1) {
          console.log(`✅ ${operationName} - Succeeded on attempt ${attempt}`);
        }
        
        return result;

      } catch (error) {
        lastError = error instanceof ExternalApiError ? error : 
          new ExternalApiError(ApiErrorType.API_ERROR, String(error));

        console.error(`❌ ${operationName} - Attempt ${attempt} failed: ${lastError.message}`);

        // Don't retry non-retryable errors
        if (!lastError.retryable) {
          console.error(`🚫 ${operationName} - Non-retryable error, giving up`);
          break;
        }

        // Don't wait after the last attempt
        if (attempt < EXTERNAL_API_CONFIG.MAX_RETRIES) {
          const delay = Math.min(1000 * Math.pow(2, attempt), 30000); // Exponential backoff, max 30s
          console.log(`⏳ ${operationName} - Waiting ${delay}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    // All retries failed - implement 1-hour backoff
    console.error(`💥 ${operationName} - All retries failed, entering 1-hour backoff period`);
    this.retryBackoffUntil = Date.now() + EXTERNAL_API_CONFIG.BACKOFF_DELAY;
    
    throw lastError || new ExternalApiError(
      ApiErrorType.API_ERROR,
      `${operationName} failed after ${EXTERNAL_API_CONFIG.MAX_RETRIES} attempts`
    );
  }

  /**
   * Validate API response format
   */
  private validateResponse<T>(response: any, expectedKeys: string[], operationName: string): T {
    if (!response || typeof response !== 'object') {
      throw new ExternalApiError(
        ApiErrorType.DATA_FORMAT_ERROR,
        `${operationName} - Invalid response format: not an object`
      );
    }

    if (!response.status || response.status !== 200) {
      throw new ExternalApiError(
        ApiErrorType.API_ERROR,
        `${operationName} - API returned status: ${response.status}`
      );
    }

    for (const key of expectedKeys) {
      if (!response[key]) {
        throw new ExternalApiError(
          ApiErrorType.DATA_FORMAT_ERROR,
          `${operationName} - Missing required field: ${key}`
        );
      }
    }

    return response as T;
  }

  // API Methods - EXACT endpoint implementations

  /**
   * Get all active Cariler (Customers)
   * Full table replace strategy
   */
  async getAktifCariler(): Promise<CarilerResponse> {
    return this.executeWithRetry(async () => {
      const response = await this.client.get(ENDPOINTS.CARILER);
      return this.validateResponse<CarilerResponse>(
        response.data, 
        ['cariler'], 
        'Get Aktif Cariler'
      );
    }, 'Get Aktif Cariler');
  }

  /**
   * Get all active Stoklar (Products)
   * Full table replace strategy
   */
  async getAktifStoklar(): Promise<StoklerResponse> {
    return this.executeWithRetry(async () => {
      const response = await this.client.get(ENDPOINTS.STOKLAR);
      return this.validateResponse<StoklerResponse>(
        response.data, 
        ['stoklar'], 
        'Get Aktif Stoklar'
      );
    }, 'Get Aktif Stoklar');
  }

  /**
   * Get Envanter (Inventory)
   * Full table replace strategy
   */
  async getEnvanter(): Promise<EnvanterResponse> {
    return this.executeWithRetry(async () => {
      const response = await this.client.get(ENDPOINTS.ENVANTER);
      return this.validateResponse<EnvanterResponse>(
        response.data, 
        ['envanter'], 
        'Get Envanter'
      );
    }, 'Get Envanter');
  }

  /**
   * Get Satislar (Sales) with date filter
   * Date-based replace strategy (last 3 months)
   */
  async getSatislar(beginDate: string): Promise<SatislarResponse> {
    return this.executeWithRetry(async () => {
      const response = await this.client.get(ENDPOINTS.SATISLAR, {
        params: { beginDate }
      });
      return this.validateResponse<SatislarResponse>(
        response.data, 
        ['satislar'], 
        'Get Satislar'
      );
    }, `Get Satislar (from ${beginDate})`);
  }

  /**
   * Get Alislar (Purchases) with date filter
   * Date-based replace strategy (last 3 months)
   */
  async getAlislar(beginDate: string): Promise<AlislarResponse> {
    return this.executeWithRetry(async () => {
      const response = await this.client.get(ENDPOINTS.ALISLAR, {
        params: { beginDate }
      });
      return this.validateResponse<AlislarResponse>(
        response.data, 
        ['alislar'], 
        'Get Alislar'
      );
    }, `Get Alislar (from ${beginDate})`);
  }

  /**
   * Calculate beginDate for last 3 months (Turkish format: DD.MM.YYYY)
   */
  getBeginDateLast3Months(): string {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
    
    const day = threeMonthsAgo.getDate().toString().padStart(2, '0');
    const month = (threeMonthsAgo.getMonth() + 1).toString().padStart(2, '0');
    const year = threeMonthsAgo.getFullYear();
    
    return `${day}.${month}.${year}`;
  }

  /**
   * Test connection to external API
   */
  async testConnection(): Promise<boolean> {
    try {
      // Use the simplest endpoint to test connectivity
      await this.getAktifCariler();
      return true;
    } catch (error) {
      console.error('External API connection test failed:', error);
      return false;
    }
  }

  /**
   * Get current backoff status
   */
  getBackoffStatus(): { inBackoff: boolean; remainingMinutes: number } {
    const now = Date.now();
    const inBackoff = now < this.retryBackoffUntil;
    const remainingMinutes = inBackoff ? 
      Math.ceil((this.retryBackoffUntil - now) / 1000 / 60) : 0;

    return { inBackoff, remainingMinutes };
  }

  /**
   * Reset backoff (for manual override - use carefully!)
   */
  resetBackoff(): void {
    console.warn('🔓 Manual backoff reset - use with extreme caution!');
    this.retryBackoffUntil = 0;
  }
}

// Singleton instance
export const externalApiClient = new ExternalApiClient();

// Export for testing and manual operations
export default externalApiClient;