/**
 * API Configuration for External Data Source
 * Basic Authentication with fixed endpoints
 */

export const API_CONFIG = {
  baseUrl: 'http://10.12.15.4:8098',
  auth: {
    type: 'basic',
    username: 'apiuser_local',
    password: 'x6TZluUgNl3zlMyt'
  },
  endpoints: {
    envanter: '/api/satis-alis-envanter/get-envanter',
    satislar: '/api/satis-alis-envanter/get-satislar',
    alislar: '/api/satis-alis-envanter/get-alislar',
    aktifCariler: '/api/cari/get-aktif-cariler',
    aktifStoklar: '/api/stok/get-aktif-stoklar'
  },
  defaultParams: {
    satislar: { beginDate: '01.01.2024' },
    alislar: { beginDate: '01.01.2024' }
  }
} as const;

/**
 * API Request Helper
 */
export class APIClient {
  private baseUrl: string;
  private authHeader: string;

  constructor() {
    this.baseUrl = API_CONFIG.baseUrl;
    this.authHeader = 'Basic ' + Buffer.from(
      `${API_CONFIG.auth.username}:${API_CONFIG.auth.password}`
    ).toString('base64');
  }

  /**
   * Make authenticated request to API endpoint
   */
  async request(endpoint: string, params?: Record<string, string>) {
    const url = new URL(endpoint, this.baseUrl);
    
    // Add query parameters if provided
    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }

    const response = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'Authorization': this.authHeader,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status} ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Get Envanter data
   */
  async getEnvanter() {
    return this.request(API_CONFIG.endpoints.envanter);
  }

  /**
   * Get Satışlar data with date filter
   */
  async getSatislar(beginDate: string = '01.01.2024') {
    return this.request(API_CONFIG.endpoints.satislar, { beginDate });
  }

  /**
   * Get Alışlar data with date filter
   */
  async getAlislar(beginDate: string = '01.01.2024') {
    return this.request(API_CONFIG.endpoints.alislar, { beginDate });
  }

  /**
   * Get Aktif Cariler data
   */
  async getAktifCariler() {
    return this.request(API_CONFIG.endpoints.aktifCariler);
  }

  /**
   * Get Aktif Stoklar data
   */
  async getAktifStoklar() {
    return this.request(API_CONFIG.endpoints.aktifStoklar);
  }

  /**
   * Test connection to API
   */
  async testConnection() {
    try {
      // Test with a simple endpoint
      await this.getAktifStoklar();
      return { success: true, message: 'Connection successful' };
    } catch (error) {
      return { 
        success: false, 
        message: error instanceof Error ? error.message : 'Connection failed' 
      };
    }
  }

  /**
   * Get headers/structure from each endpoint (for table creation)
   */
  async getAllEndpointHeaders() {
    const results = {
      envanter: null as any,
      satislar: null as any,
      alislar: null as any,
      aktifCariler: null as any,
      aktifStoklar: null as any,
      errors: [] as string[]
    };

    const endpoints = [
      { name: 'envanter', method: () => this.getEnvanter() },
      { name: 'satislar', method: () => this.getSatislar() },
      { name: 'alislar', method: () => this.getAlislar() },
      { name: 'aktifCariler', method: () => this.getAktifCariler() },
      { name: 'aktifStoklar', method: () => this.getAktifStoklar() }
    ];

    for (const endpoint of endpoints) {
      try {
        console.log(`🔍 Fetching headers from ${endpoint.name}...`);
        const data = await endpoint.method();
        
        // Get first record to understand structure
        if (Array.isArray(data) && data.length > 0) {
          results[endpoint.name as keyof typeof results] = {
            sampleRecord: data[0],
            totalRecords: data.length,
            fields: Object.keys(data[0])
          };
        } else if (data && typeof data === 'object') {
          results[endpoint.name as keyof typeof results] = {
            sampleRecord: data,
            totalRecords: 1,
            fields: Object.keys(data)
          };
        } else {
          results.errors.push(`${endpoint.name}: No data or unexpected format`);
        }
        
        console.log(`✅ ${endpoint.name}: ${results[endpoint.name as keyof typeof results]?.fields?.length || 0} fields found`);
        
      } catch (error) {
        const errorMsg = `${endpoint.name}: ${error instanceof Error ? error.message : 'Unknown error'}`;
        results.errors.push(errorMsg);
        console.error(`❌ ${errorMsg}`);
      }
    }

    return results;
  }
}

export default APIClient;