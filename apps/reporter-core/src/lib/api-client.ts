/**
 * API Client for Turkish Business Reporter
 * Handles all frontend-backend communication with type safety
 */

import { 
  ApiResponse, 
  ApiClientError, 
  SalesTransaction, 
  PurchaseTransaction, 
  InventoryItem, 
  StockMaster, 
  Customer,
  SalesQueryParams,
  PurchasesQueryParams,
  InventoryQueryParams,
  StockMasterQueryParams,
  CustomerQueryParams,
  SyncRequest,
  SyncResponse,
  ExportRequest,
  ExportResponse
} from './types';

// =====================================================================================
// Configuration
// =====================================================================================

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface RequestConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: any;
  timeout?: number;
}

// =====================================================================================
// Base API Client
// =====================================================================================

export class ApiClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl.replace(/\/$/, ''); // Remove trailing slash
    this.defaultHeaders = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
  }

  /**
   * Make HTTP request with error handling and type safety
   */
  private async request<T = any>(
    endpoint: string, 
    config: RequestConfig = {}
  ): Promise<ApiResponse<T>> {
    const { method = 'GET', headers = {}, body, timeout = 30000 } = config;
    
    const url = `${this.baseUrl}${endpoint}`;
    const requestHeaders = { ...this.defaultHeaders, ...headers };

    // Create AbortController for timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Handle non-2xx responses
      if (!response.ok) {
        let errorData;
        try {
          const errorText = await response.text();
          if (errorText.trim() === '') {
            errorData = { message: response.statusText };
          } else {
            errorData = JSON.parse(errorText);
          }
        } catch {
          errorData = { message: response.statusText };
        }

        throw new ApiClientError(
          errorData.message || `HTTP ${response.status}: ${response.statusText}`,
          errorData.code || 'HTTP_ERROR',
          response.status,
          errorData
        );
      }

      // Parse response
      let data;
      try {
        const responseText = await response.text();
        if (responseText.trim() === '') {
          // Handle empty response
          data = { success: true, data: null };
        } else {
          data = JSON.parse(responseText);
        }
      } catch (parseError) {
        throw new ApiClientError(
          'Failed to parse response as JSON', 
          'JSON_PARSE_ERROR',
          response.status,
          { originalError: parseError }
        );
      }
      
      // Validate API response structure
      if (typeof data !== 'object' || data === null) {
        throw new ApiClientError('Invalid response format', 'INVALID_RESPONSE');
      }

      return data as ApiResponse<T>;

    } catch (error) {
      clearTimeout(timeoutId);

      if (error instanceof ApiClientError) {
        throw error;
      }

      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new ApiClientError('Request timeout', 'TIMEOUT');
        }
        throw new ApiClientError(error.message, 'NETWORK_ERROR');
      }

      throw new ApiClientError('Unknown error occurred', 'UNKNOWN_ERROR');
    }
  }

  /**
   * Build query string from parameters
   */
  private buildQueryString(params: Record<string, any>): string {
    const searchParams = new URLSearchParams();
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.append(key, String(value));
      }
    });

    const queryString = searchParams.toString();
    return queryString ? `?${queryString}` : '';
  }

  // =====================================================================================
  // Sales Data Methods
  // =====================================================================================

  /**
   * Get sales data with optional filters and pagination
   */
  async getSales(params: SalesQueryParams = {}): Promise<ApiResponse<SalesTransaction[]>> {
    const queryString = this.buildQueryString(params);
    return this.request<SalesTransaction[]>(`/api/data/satislar${queryString}`);
  }


  /**
   * Sync sales data from ERP
   */
  async syncSales(request: SyncRequest = {}): Promise<SyncResponse> {
    const response = await this.request<SyncResponse['data']>('/api/data/sales/sync', {
      method: 'POST',
      body: request,
    });
    
    return {
      success: response.success,
      message: response.success ? 'Sales data synchronized successfully' : 'Sync failed',
      data: response.data,
      timing: response.timing,
      requestId: response.requestId,
    };
  }

  /**
   * Clear sales cache
   */
  async clearSalesCache(): Promise<ApiResponse<{ message: string }>> {
    return this.request('/api/data/sales/cache', { method: 'DELETE' });
  }

  // =====================================================================================
  // Purchases Data Methods
  // =====================================================================================

  /**
   * Get purchases data with optional filters and pagination
   */
  async getPurchases(params: PurchasesQueryParams = {}): Promise<ApiResponse<PurchaseTransaction[]>> {
    const queryString = this.buildQueryString(params);
    return this.request<PurchaseTransaction[]>(`/api/data/alislar${queryString}`);
  }


  /**
   * Sync purchases data from ERP
   */
  async syncPurchases(request: SyncRequest = {}): Promise<SyncResponse> {
    const response = await this.request<SyncResponse['data']>('/api/data/purchases/sync', {
      method: 'POST',
      body: request,
    });
    
    return {
      success: response.success,
      message: response.success ? 'Purchases data synchronized successfully' : 'Sync failed',
      data: response.data,
      timing: response.timing,
      requestId: response.requestId,
    };
  }

  // =====================================================================================
  // Inventory Data Methods
  // =====================================================================================

  /**
   * Get inventory data with optional filters and pagination
   */
  async getInventory(params: InventoryQueryParams = {}): Promise<ApiResponse<InventoryItem[]>> {
    const queryString = this.buildQueryString(params);
    return this.request<InventoryItem[]>(`/api/data/inventory${queryString}`);
  }


  /**
   * Sync inventory data from ERP
   */
  async syncInventory(request: SyncRequest = {}): Promise<SyncResponse> {
    const response = await this.request<SyncResponse['data']>('/api/data/inventory/sync', {
      method: 'POST',
      body: request,
    });
    
    return {
      success: response.success,
      message: response.success ? 'Inventory data synchronized successfully' : 'Sync failed',
      data: response.data,
      timing: response.timing,
      requestId: response.requestId,
    };
  }

  // =====================================================================================
  // Stok Kartı Data Methods
  // =====================================================================================

  /**
   * Get stoklar data with optional filters and pagination
   */
  async getStockMaster(params: StockMasterQueryParams = {}): Promise<ApiResponse<StockMaster[]>> {
    const queryString = this.buildQueryString(params);
    return this.request<StockMaster[]>(`/api/data/stoklar${queryString}`);
  }


  /**
   * Sync stok kartı data from ERP
   */
  async syncStockMaster(request: SyncRequest = {}): Promise<SyncResponse> {
    const response = await this.request<SyncResponse['data']>('/api/data/stoklar/sync', {
      method: 'POST',
      body: request,
    });
    
    return {
      success: response.success,
      message: response.success ? 'Stok kartı data synchronized successfully' : 'Sync failed',
      data: response.data,
      timing: response.timing,
      requestId: response.requestId,
    };
  }

  // =====================================================================================
  // Customer Data Methods
  // =====================================================================================

  /**
   * Get customers data with optional filters and pagination
   */
  async getCustomers(params: CustomerQueryParams = {}): Promise<ApiResponse<Customer[]>> {
    const queryString = this.buildQueryString(params);
    return this.request<Customer[]>(`/api/data/customers${queryString}`);
  }


  /**
   * Sync customers data from ERP
   */
  async syncCustomers(request: SyncRequest = {}): Promise<SyncResponse> {
    const response = await this.request<SyncResponse['data']>('/api/data/customers/sync', {
      method: 'POST',
      body: request,
    });
    
    return {
      success: response.success,
      message: response.success ? 'Customers data synchronized successfully' : 'Sync failed',
      data: response.data,
      timing: response.timing,
      requestId: response.requestId,
    };
  }

  // =====================================================================================
  // Monitoring & Health Methods
  // =====================================================================================

  /**
   * Get system health status
   */
  async getHealthStatus(): Promise<ApiResponse<{
    database: boolean;
    api: boolean;
    services: Record<string, boolean>;
    timestamp: string;
  }>> {
    return this.request('/api/health');
  }

  /**
   * Get sync status for all endpoints
   */
  async getSyncStatus(): Promise<ApiResponse<{
    sales: any;
    purchases: any;
    inventory: any;
    stockMaster: any;
    customers: any;
  }>> {
    return this.request('/api/data/sync-status');
  }

  /**
   * Get API statistics
   */
  async getApiStats(): Promise<ApiResponse<{
    totalRequests: number;
    avgResponseTime: number;
    errorRate: number;
    lastHour: any;
    lastDay: any;
  }>> {
    return this.request('/api/stats');
  }

  // =====================================================================================
  // Export Methods
  // =====================================================================================

  /**
   * Export data in specified format
   */
  async exportData(request: ExportRequest): Promise<ExportResponse> {
    try {
      const response = await this.request<{ downloadUrl: string; filename: string }>(
        '/api/export', 
        {
          method: 'POST',
          body: request,
        }
      );

      return {
        success: response.success,
        downloadUrl: response.data?.downloadUrl,
        filename: response.data?.filename,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Export failed',
      };
    }
  }

  // =====================================================================================
  // Validation Methods
  // =====================================================================================

  /**
   * Validate Turkish business data (VKN, TCKN, etc.)
   */
  async validateBusinessData(data: {
    vkn?: string;
    tckn?: string;
    vergiDairesi?: string;
  }): Promise<ApiResponse<{
    vkn?: { valid: boolean; message?: string };
    tckn?: { valid: boolean; message?: string };
    vergiDairesi?: { valid: boolean; message?: string };
  }>> {
    return this.request('/api/business/validate', {
      method: 'POST',
      body: data,
    });
  }

  /**
   * Get KDV rates for Turkey
   */
  async getKdvRates(): Promise<ApiResponse<{
    rates: Array<{ rate: number; description: string; category: string }>;
    lastUpdated: string;
  }>> {
    return this.request('/api/business/kdv-rates');
  }

  // =====================================================================================
  // Utility Methods
  // =====================================================================================

  /**
   * Test API connection
   */
  async testConnection(): Promise<{ success: boolean; message: string; latency?: number }> {
    const startTime = Date.now();
    
    try {
      await this.request('/api/health');
      const latency = Date.now() - startTime;
      
      return {
        success: true,
        message: 'Connection successful',
        latency,
      };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Connection failed',
      };
    }
  }

  /**
   * Get API configuration and endpoints
   */
  async getApiInfo(): Promise<ApiResponse<{
    version: string;
    endpoints: string[];
    documentation: string;
    rateLimit: {
      requests: number;
      window: string;
    };
  }>> {
    return this.request('/api/info');
  }
}

// =====================================================================================
// Default Export
// =====================================================================================

// Create singleton instance
const apiClient = new ApiClient();

export default apiClient;

// Class is already exported above

// Export specific method groups for easier imports
export const salesApi = {
  get: (params?: SalesQueryParams) => apiClient.getSales(params),
  sync: (request?: SyncRequest) => apiClient.syncSales(request),
  clearCache: () => apiClient.clearSalesCache(),
};

export const purchasesApi = {
  get: (params?: PurchasesQueryParams) => apiClient.getPurchases(params),
  sync: (request?: SyncRequest) => apiClient.syncPurchases(request),
};

export const inventoryApi = {
  get: (params?: InventoryQueryParams) => apiClient.getInventory(params),
  sync: (request?: SyncRequest) => apiClient.syncInventory(request),
};

export const stockMasterApi = {
  get: (params?: StockMasterQueryParams) => apiClient.getStockMaster(params),
  sync: (request?: SyncRequest) => apiClient.syncStockMaster(request),
};

export const customersApi = {
  get: (params?: CustomerQueryParams) => apiClient.getCustomers(params),
  sync: (request?: SyncRequest) => apiClient.syncCustomers(request),
};

export const systemApi = {
  health: () => apiClient.getHealthStatus(),
  syncStatus: () => apiClient.getSyncStatus(),
  stats: () => apiClient.getApiStats(),
  test: () => apiClient.testConnection(),
  info: () => apiClient.getApiInfo(),
};

export const businessApi = {
  validate: (data: any) => apiClient.validateBusinessData(data),
  kdvRates: () => apiClient.getKdvRates(),
};

export const exportApi = {
  export: (request: ExportRequest) => apiClient.exportData(request),
};