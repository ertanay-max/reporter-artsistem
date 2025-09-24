import { 
  ERPApiResponse, 
  PaginationParams, 
  DataType, 
  ERPStok, 
  ERPCari, 
  ERPAlis, 
  ERPSatis, 
  ERPEnvanter 
} from '../types';
import { API_ENDPOINTS, ERROR_CODES } from '../config';
import { logger } from '../utils/logger';

export class ERPApiClient {
  private baseUrl: string;
  private timeout: number;
  private retryAttempts: number;
  private retryDelay: number;
  private username?: string;
  private password?: string;
  private authHeader?: string;
  private requestQueue: Map<string, number> = new Map();

  constructor(
    baseUrl: string,
    timeout: number = 30000,
    retryAttempts: number = 3,
    retryDelay: number = 1000,
    username?: string,
    password?: string
  ) {
    this.baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.timeout = timeout;
    this.retryAttempts = retryAttempts;
    this.retryDelay = retryDelay;
    this.username = username;
    this.password = password;
    
    // Set up authentication header if credentials provided
    if (username && password) {
      const credentials = Buffer.from(`${username}:${password}`).toString('base64');
      this.authHeader = `Basic ${credentials}`;
    }
  }

  async fetchStoklar(pagination?: PaginationParams): Promise<ERPApiResponse<ERPStok>> {
    return this.makeRequest<ERPStok>('stoklar', pagination);
  }

  async fetchCariler(pagination?: PaginationParams): Promise<ERPApiResponse<ERPCari>> {
    return this.makeRequest<ERPCari>('cariler', pagination);
  }

  async fetchAlislar(pagination?: PaginationParams, filters?: any): Promise<ERPApiResponse<ERPAlis>> {
    return this.makeRequest<ERPAlis>('alislar', pagination, filters);
  }

  async fetchSatislar(pagination?: PaginationParams, filters?: any): Promise<ERPApiResponse<ERPSatis>> {
    return this.makeRequest<ERPSatis>('satislar', pagination, filters);
  }

  async fetchEnvanter(pagination?: PaginationParams): Promise<ERPApiResponse<ERPEnvanter>> {
    return this.makeRequest<ERPEnvanter>('envanter', pagination);
  }

  async fetchTotalCount(dataType: DataType, filters?: any): Promise<number> {
    try {
      const response = await this.makeRequest(dataType, { page: 1, limit: 1 }, filters);
      return response.totalCount || 0;
    } catch (error) {
      logger.warn(`Failed to fetch total count for ${dataType}`, { error: error.message });
      return 0;
    }
  }

  private async makeRequest<T>(
    dataType: DataType,
    pagination?: PaginationParams,
    filters?: any
  ): Promise<ERPApiResponse<T>> {
    const endpoint = API_ENDPOINTS[dataType];
    
    // Build query parameters
    const queryParams = new URLSearchParams();
    
    if (pagination) {
      if (pagination.page) queryParams.append('page', pagination.page.toString());
      if (pagination.limit) queryParams.append('limit', pagination.limit.toString());
      if (pagination.offset) queryParams.append('offset', pagination.offset.toString());
    }
    
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          queryParams.append(key, value.toString());
        }
      });
    }
    
    const url = `${this.baseUrl}${endpoint}${queryParams.toString() ? `?${queryParams}` : ''}`;
    
    // Rate limiting
    await this.checkRateLimit(dataType);

    logger.debug(`Making ERP API request`, {
      dataType,
      url,
      queryParams: queryParams.toString(),
    });

    try {
      return await this.executeRequest<T>(url);
    } catch (error) {
      logger.error(`ERP API request failed`, {
        dataType,
        url,
        error: error.message,
        queryParams: queryParams.toString(),
      });
      throw error;
    }
  }

  private async executeRequest<T>(url: string): Promise<ERPApiResponse<T>> {
    let lastError: Error;

    for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);

        const headers: Record<string, string> = {
          'Accept': 'application/json',
          'User-Agent': 'ENVANTER-Sync-Service/1.0',
        };
        
        // Add authentication header if available
        if (this.authHeader) {
          headers['Authorization'] = this.authHeader;
        }

        const response = await fetch(url, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();
        
        // Validate response structure
        if (!this.isValidERPResponse(data)) {
          throw new Error('Invalid ERP API response format');
        }

        logger.debug(`ERP API request successful`, {
          url,
          status: response.status,
          dataLength: data.data?.length || 0,
        });

        return data;
      } catch (error) {
        lastError = error;
        
        if (attempt === this.retryAttempts) {
          throw this.createTypedError(error);
        }

        if (!this.isRetryableError(error)) {
          throw this.createTypedError(error);
        }

        const delay = this.retryDelay * Math.pow(2, attempt - 1);
        logger.warn(`Request attempt ${attempt} failed, retrying in ${delay}ms`, {
          url,
          error: error.message,
          attempt,
        });

        await this.sleep(delay);
      }
    }

    throw this.createTypedError(lastError);
  }

  private isValidERPResponse(data: any): boolean {
    return (
      typeof data === 'object' &&
      data !== null &&
      typeof data.success === 'boolean' &&
      Array.isArray(data.data)
    );
  }

  private isRetryableError(error: Error): boolean {
    const message = error.message.toLowerCase();
    
    // Network errors
    if (message.includes('fetch') || message.includes('network')) {
      return true;
    }
    
    // Timeout errors
    if (message.includes('timeout') || message.includes('aborted')) {
      return true;
    }
    
    // 5xx server errors
    if (message.includes('http 5')) {
      return true;
    }
    
    // Rate limit errors (429)
    if (message.includes('http 429')) {
      return true;
    }

    return false;
  }

  private createTypedError(error: Error): Error {
    const message = error.message.toLowerCase();
    
    if (message.includes('timeout') || message.includes('aborted')) {
      const timeoutError = new Error(`${ERROR_CODES.API_TIMEOUT}: Request timed out after ${this.timeout}ms`);
      timeoutError.name = ERROR_CODES.API_TIMEOUT;
      return timeoutError;
    }
    
    if (message.includes('http 401') || message.includes('unauthorized')) {
      const authError = new Error(`${ERROR_CODES.API_UNAUTHORIZED}: Unauthorized access to ERP API`);
      authError.name = ERROR_CODES.API_UNAUTHORIZED;
      return authError;
    }
    
    if (message.includes('http 404')) {
      const notFoundError = new Error(`${ERROR_CODES.API_NOT_FOUND}: ERP API endpoint not found`);
      notFoundError.name = ERROR_CODES.API_NOT_FOUND;
      return notFoundError;
    }
    
    if (message.includes('http 429')) {
      const rateLimitError = new Error(`${ERROR_CODES.API_RATE_LIMIT}: Rate limit exceeded`);
      rateLimitError.name = ERROR_CODES.API_RATE_LIMIT;
      return rateLimitError;
    }
    
    if (message.includes('http 5')) {
      const serverError = new Error(`${ERROR_CODES.API_SERVER_ERROR}: ERP server error`);
      serverError.name = ERROR_CODES.API_SERVER_ERROR;
      return serverError;
    }

    return error;
  }

  private async checkRateLimit(dataType: DataType): Promise<void> {
    const now = Date.now();
    const lastRequest = this.requestQueue.get(dataType) || 0;
    const timeSinceLastRequest = now - lastRequest;
    const minInterval = 100; // Minimum 100ms between requests
    
    if (timeSinceLastRequest < minInterval) {
      const waitTime = minInterval - timeSinceLastRequest;
      await this.sleep(waitTime);
    }
    
    this.requestQueue.set(dataType, Date.now());
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Health check method
  async checkConnection(): Promise<boolean> {
    try {
      const response = await this.fetchStoklar({ page: 1, limit: 1 });
      return response.success;
    } catch (error) {
      logger.error('ERP API connection check failed', { error: error.message });
      return false;
    }
  }

  // Get API statistics
  getStatistics(): any {
    return {
      baseUrl: this.baseUrl,
      timeout: this.timeout,
      retryAttempts: this.retryAttempts,
      requestQueueSize: this.requestQueue.size,
      lastRequestTimes: Object.fromEntries(this.requestQueue),
    };
  }
}