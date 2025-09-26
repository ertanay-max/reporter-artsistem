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
import { retryManager } from './retry-manager';
import { errorHandler, ErrorCategory } from './error-handling';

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

// Quarterly data migration interfaces
export interface QuarterlyUrl {
  year: number;
  quarter: number;
  beginDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  url: string;
  tableName: 'satislar' | 'alislar';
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
   * Execute request with enhanced retry logic and error handling
   */
  private async executeWithRetry<T>(
    request: () => Promise<T>,
    operationName: string
  ): Promise<T> {
    // Use the advanced retry manager for API calls
    const result = await retryManager.retryApiCall(
      request,
      operationName,
      EXTERNAL_API_CONFIG.TIMEOUT
    );

    if (!result.success) {
      // Handle the error with error handler
      const enhancedError = errorHandler.createEnhancedError(
        result.error!,
        {
          operation: 'external_api_call',
          component: 'external_api_client',
          apiEndpoint: operationName,
          environment: process.env.NODE_ENV || 'development'
        },
        ErrorCategory.EXTERNAL_API
      );

      // If circuit breaker is tripped, implement backoff
      if (result.circuitBreakerTripped) {
        this.retryBackoffUntil = Date.now() + EXTERNAL_API_CONFIG.BACKOFF_DELAY;
        console.error(`🚨 Circuit breaker tripped for ${operationName}, entering 1-hour backoff period`);
      }

      throw enhancedError;
    }

    return result.result!;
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
   * Get Satislar (Sales) with date range filter
   * Updated for quarterly data migration system
   * Enhanced with parameter validation and better error handling
   */
  async getSatislar(beginDate: string, endDate?: string): Promise<SatislarResponse> {
    // Validate date format before making API call (YYYY-MM-DD)
    if (!beginDate || !beginDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
      throw new ExternalApiError(
        ApiErrorType.DATA_FORMAT_ERROR,
        `Invalid beginDate format for getSatislar: ${beginDate}. Expected YYYY-MM-DD`,
        400,
        false
      );
    }

    // Validate endDate if provided
    if (endDate && !endDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
      throw new ExternalApiError(
        ApiErrorType.DATA_FORMAT_ERROR,
        `Invalid endDate format for getSatislar: ${endDate}. Expected YYYY-MM-DD`,
        400,
        false
      );
    }
    
    return this.executeWithRetry(async () => {
      try {
        const dateRange = endDate ? `${beginDate} to ${endDate}` : `from ${beginDate}`;
        console.log(`📡 Requesting Satislar data ${dateRange}...`);
        
        const params: any = { beginDate };
        if (endDate) {
          params.endDate = endDate;
        }
        
        const response = await this.client.get(ENDPOINTS.SATISLAR, {
          params,
          timeout: EXTERNAL_API_CONFIG.TIMEOUT,
          validateStatus: (status) => status < 500 // Allow 4xx errors to be handled
        });
        
        // Handle 400 errors specifically
        if (response.status === 400) {
          console.warn(`⚠️ 400 error for Satislar with date range ${dateRange}:`, response.data);
          throw new ExternalApiError(
            ApiErrorType.DATA_FORMAT_ERROR,
            `Invalid date parameter for Satislar API: ${dateRange}. Response: ${JSON.stringify(response.data)}`,
            400,
            false
          );
        }
        
        const result = this.validateResponse<SatislarResponse>(
          response.data, 
          ['satislar'], 
          'Get Satislar'
        );
        
        // Log empty data responses for tracking
        if (result.satislar && result.satislar.length === 0) {
          this.logEmptyDataResponse(
            `${ENDPOINTS.SATISLAR}?${new URLSearchParams(params).toString()}`,
            'satislar',
            0
          );
        }
        
        return result;
      } catch (error) {
        if (error instanceof ExternalApiError) {
          throw error;
        }
        
        console.error(`❌ getSatislar failed for date range ${beginDate}${endDate ? ` to ${endDate}` : ''}:`, error);
        throw new ExternalApiError(
          ApiErrorType.API_ERROR,
          `getSatislar failed: ${error instanceof Error ? error.message : String(error)}`,
          500,
          true
        );
      }
    }, `Get Satislar (${beginDate}${endDate ? ` to ${endDate}` : ''})`);
  }

  /**
   * Get Alislar (Purchases) with date range filter
   * Updated for quarterly data migration system
   * Enhanced with parameter validation and better error handling
   */
  async getAlislar(beginDate: string, endDate?: string): Promise<AlislarResponse> {
    // Validate date format before making API call (YYYY-MM-DD)
    if (!beginDate || !beginDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
      throw new ExternalApiError(
        ApiErrorType.DATA_FORMAT_ERROR,
        `Invalid beginDate format for getAlislar: ${beginDate}. Expected YYYY-MM-DD`,
        400,
        false
      );
    }

    // Validate endDate if provided
    if (endDate && !endDate.match(/^\d{4}-\d{2}-\d{2}$/)) {
      throw new ExternalApiError(
        ApiErrorType.DATA_FORMAT_ERROR,
        `Invalid endDate format for getAlislar: ${endDate}. Expected YYYY-MM-DD`,
        400,
        false
      );
    }
    
    return this.executeWithRetry(async () => {
      try {
        const dateRange = endDate ? `${beginDate} to ${endDate}` : `from ${beginDate}`;
        console.log(`📡 Requesting Alislar data ${dateRange}...`);
        
        const params: any = { beginDate };
        if (endDate) {
          params.endDate = endDate;
        }
        
        const response = await this.client.get(ENDPOINTS.ALISLAR, {
          params,
          timeout: EXTERNAL_API_CONFIG.TIMEOUT,
          validateStatus: (status) => status < 500 // Allow 4xx errors to be handled
        });
        
        // Handle 400 errors specifically
        if (response.status === 400) {
          console.warn(`⚠️ 400 error for Alislar with date range ${dateRange}:`, response.data);
          throw new ExternalApiError(
            ApiErrorType.DATA_FORMAT_ERROR,
            `Invalid date parameter for Alislar API: ${dateRange}. Response: ${JSON.stringify(response.data)}`,
            400,
            false
          );
        }
        
        const result = this.validateResponse<AlislarResponse>(
          response.data, 
          ['alislar'], 
          'Get Alislar'
        );
        
        // Log empty data responses for tracking
        if (result.alislar && result.alislar.length === 0) {
          this.logEmptyDataResponse(
            `${ENDPOINTS.ALISLAR}?${new URLSearchParams(params).toString()}`,
            'alislar',
            0
          );
        }
        
        return result;
      } catch (error) {
        if (error instanceof ExternalApiError) {
          throw error;
        }
        
        console.error(`❌ getAlislar failed for date range ${beginDate}${endDate ? ` to ${endDate}` : ''}:`, error);
        throw new ExternalApiError(
          ApiErrorType.API_ERROR,
          `getAlislar failed: ${error instanceof Error ? error.message : String(error)}`,
          500,
          true
        );
      }
    }, `Get Alislar (${beginDate}${endDate ? ` to ${endDate}` : ''})`);
  }

  /**
   * Calculate beginDate for last 3 months (Turkish format: DD.MM.YYYY)
   * Enhanced with validation and proper date handling
   */
  getBeginDateLast3Months(): string {
    const now = new Date();
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
    
    // Ensure date is not too far back (minimum 2020-01-01)
    const minDate = new Date('2020-01-01');
    if (threeMonthsAgo < minDate) {
      threeMonthsAgo.setTime(minDate.getTime());
    }
    
    // Handle month overflow/underflow properly
    if (threeMonthsAgo.getDate() !== now.getDate()) {
      // If day doesn't exist in target month (e.g., Jan 31 -> Oct 31), adjust to last day of month
      threeMonthsAgo.setDate(0); // Go to last day of previous month
      threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() + 1); // Then move to last day of target month
    }
    
    const day = threeMonthsAgo.getDate().toString().padStart(2, '0');
    const month = (threeMonthsAgo.getMonth() + 1).toString().padStart(2, '0');
    const year = threeMonthsAgo.getFullYear();
    
    const formattedDate = `${day}.${month}.${year}`;
    console.log(`📅 Generated begin date for last 3 months: ${formattedDate} (from ${now.toISOString().split('T')[0]})`);
    
    return formattedDate;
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

  /**
   * Generate 144 quarterly URLs for comprehensive data migration (2007-2025)
   * Supports both satislar and alislar tables
   */
  generateQuarterlyUrls(startYear: number, endYear: number): QuarterlyUrl[] {
    const quarterlyUrls: QuarterlyUrl[] = [];
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1; // 1-based month
    const currentQuarter = Math.ceil(currentMonth / 3);

    for (let year = startYear; year <= endYear; year++) {
      for (let quarter = 1; quarter <= 4; quarter++) {
        // Skip future quarters
        if (year === currentYear && quarter > currentQuarter) {
          continue;
        }
        
        // Skip quarters after current year
        if (year > currentYear) {
          continue;
        }

        const quarterDates = this.getQuarterDates(year, quarter);
        
        // Generate URLs for both satislar and alislar
        ['satislar', 'alislar'].forEach(tableName => {
          const endpoint = tableName === 'satislar' ? ENDPOINTS.SATISLAR : ENDPOINTS.ALISLAR;
          const url = `${endpoint}?beginDate=${quarterDates.beginDate}&endDate=${quarterDates.endDate}`;
          
          quarterlyUrls.push({
            year,
            quarter,
            beginDate: quarterDates.beginDate,
            endDate: quarterDates.endDate,
            url,
            tableName: tableName as 'satislar' | 'alislar'
          });
        });
      }
    }

    console.log(`📅 Generated ${quarterlyUrls.length} quarterly URLs (${startYear}-${endYear})`);
    return quarterlyUrls;
  }

  /**
   * Get current quarter URLs with dynamic end date
   * Handles 10th month auto-generation of Q4
   */
  getCurrentQuarterUrls(): { beginDate: string; endDate: string } {
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1; // 1-based month
    
    let quarter: number;
    
    // Special logic: 10th month auto-generates Q4
    if (currentMonth >= 10) {
      quarter = 4;
    } else {
      quarter = Math.ceil(currentMonth / 3);
    }
    
    const quarterDates = this.getQuarterDates(currentYear, quarter);
    
    console.log(`📅 Current quarter URLs: Q${quarter} ${currentYear} (${quarterDates.beginDate} to ${quarterDates.endDate})`);
    
    return quarterDates;
  }

  /**
   * Get start and end dates for a specific quarter
   * Returns dates in YYYY-MM-DD format
   */
  private getQuarterDates(year: number, quarter: number): { beginDate: string; endDate: string } {
    let startMonth: number;
    let endMonth: number;
    
    switch (quarter) {
      case 1:
        startMonth = 1; // January
        endMonth = 3;   // March
        break;
      case 2:
        startMonth = 4; // April
        endMonth = 6;   // June
        break;
      case 3:
        startMonth = 7; // July
        endMonth = 9;   // September
        break;
      case 4:
        startMonth = 10; // October
        endMonth = 12;   // December
        break;
      default:
        throw new Error(`Invalid quarter: ${quarter}. Must be 1-4.`);
    }
    
    // Start date: first day of start month
    const beginDate = `${year}-${startMonth.toString().padStart(2, '0')}-01`;
    
    // End date: last day of end month
    const lastDayOfMonth = new Date(year, endMonth, 0).getDate();
    const endDate = `${year}-${endMonth.toString().padStart(2, '0')}-${lastDayOfMonth.toString().padStart(2, '0')}`;
    
    return { beginDate, endDate };
  }

  /**
   * Log empty API responses for tracking and monitoring
   */
  logEmptyDataResponse(url: string, tableName: string, recordCount: number): void {
    const logEntry = {
      timestamp: new Date().toISOString(),
      url,
      tableName,
      recordCount,
      message: 'Empty data response detected'
    };
    
    console.warn(`⚠️ Empty Data Response: ${tableName} - ${url} (${recordCount} records)`);
    
    // Log to console for now, could be extended to write to file or database
    console.log('📊 Empty Data Log:', JSON.stringify(logEntry, null, 2));
  }
}

// Singleton instance
export const externalApiClient = new ExternalApiClient();

// Export for testing and manual operations
export default externalApiClient;