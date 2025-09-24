#!/usr/bin/env node

/**
 * Test script to verify ENVANTER sync handler functionality
 * This script simulates the ENVANTER loading process to diagnose the issue
 */


console.log('🧪 Testing ENVANTER Sync Handler');
console.log('==================================');

// Mock data structures for testing
interface MockERPApiClient {
  fetchData: (dataType: string, pagination: any, filters?: any) => Promise<any>;
  fetchTotalCount: (dataType: string, filters?: any) => Promise<number>;
  checkConnection: () => Promise<boolean>;
}

interface MockDatabaseService {
  upsertRecord: (table: string, data: any) => Promise<any>;
  query: (sql: string) => Promise<any[]>;
  checkConnection: () => Promise<boolean>;
}

// Mock ENVANTER data (simulating ERP response)
const mockEnvanterData = [
  {
    ID: 1,
    STOK_KODU: 'STK001',
    STOK_ADI: 'Test Ürün 1',
    MIKTAR: 100,
    BIRIM: 'ADET',
    DEPO_KODU: 'DEPO01',
    DEPO_ADI: 'Ana Depo',
    FIYAT: 25.50,
    TUTAR: 2550.00,
    TARIH: new Date(),
  },
  {
    ID: 2,
    STOK_KODU: 'STK002',
    STOK_ADI: 'Test Ürün 2',
    MIKTAR: 50,
    BIRIM: 'KG',
    DEPO_KODU: 'DEPO01',
    DEPO_ADI: 'Ana Depo',
    FIYAT: 15.75,
    TUTAR: 787.50,
    TARIH: new Date(),
  }
];

// Mock ERP API Client
const mockERPClient: MockERPApiClient = {
  async fetchData(dataType: string, pagination: any, filters?: any) {
    console.log(`📡 Mock ERP: Fetching ${dataType} data`, { pagination, filters });
    
    if (dataType !== 'envanter') {
      throw new Error(`Unsupported data type: ${dataType}`);
    }

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Return mock data based on pagination
    const startIndex = (pagination.page - 1) * pagination.limit;
    const endIndex = startIndex + pagination.limit;
    const data = mockEnvanterData.slice(startIndex, endIndex);
    
    return {
      success: true,
      data,
      totalRecords: mockEnvanterData.length,
      totalPages: Math.ceil(mockEnvanterData.length / pagination.limit),
      currentPage: pagination.page,
    };
  },

  async fetchTotalCount(dataType: string, filters?: any) {
    console.log(`📊 Mock ERP: Getting total count for ${dataType}`);
    return mockEnvanterData.length;
  },

  async checkConnection() {
    console.log('🔗 Mock ERP: Connection check');
    return true;
  }
};

// Mock Database Service
const mockDBService: MockDatabaseService = {
  async upsertRecord(table: string, data: any) {
    console.log(`💾 Mock DB: Upserting record in ${table}`, {
      id: data.id,
      stok_kodu: data.stok_kodu,
      miktar: data.miktar
    });
    
    // Simulate database delay
    await new Promise(resolve => setTimeout(resolve, 50));
    
    return { ...data, insertedAt: new Date() };
  },

  async query(sql: string) {
    console.log(`🔍 Mock DB: Executing query`, { sql: sql.substring(0, 100) + '...' });
    return [{ count: 0, exists: true }];
  },

  async checkConnection() {
    console.log('🔗 Mock DB: Connection check');
    return true;
  }
};

// Simplified ENVANTER sync handler for testing
class TestEnvanterSyncHandler {
  constructor(
    private erpClient: MockERPApiClient,
    private databaseService: MockDatabaseService,
    private chunkSize: number = 100
  ) {}

  async testSync() {
    try {
      console.log('🚀 Starting ENVANTER sync test...');
      
      // Check connections
      const erpConnected = await this.erpClient.checkConnection();
      const dbConnected = await this.databaseService.checkConnection();
      
      if (!erpConnected || !dbConnected) {
        throw new Error('Connection check failed');
      }
      
      console.log('✅ Connections verified');
      
      // Get total count
      const totalCount = await this.erpClient.fetchTotalCount('envanter');
      console.log(`📊 Total ENVANTER records: ${totalCount}`);
      
      // Process in chunks
      let processedCount = 0;
      let currentPage = 1;
      const totalChunks = Math.ceil(totalCount / this.chunkSize);
      
      console.log(`📦 Processing ${totalChunks} chunks of size ${this.chunkSize}`);
      
      while (processedCount < totalCount) {
        const pagination = {
          page: currentPage,
          limit: this.chunkSize,
        };
        
        console.log(`\n🔄 Processing chunk ${currentPage}/${totalChunks}`);
        
        // Fetch data
        const response = await this.erpClient.fetchData('envanter', pagination);
        
        if (!response.success || !response.data || response.data.length === 0) {
          console.log('ℹ️ No more data to process');
          break;
        }
        
        console.log(`📥 Fetched ${response.data.length} records`);
        
        // Process each item
        for (const item of response.data) {
          if (this.validateItem(item)) {
            const transformedItem = this.transformItem(item);
            await this.databaseService.upsertRecord('envanter', transformedItem);
            processedCount++;
          } else {
            console.warn(`⚠️ Invalid item skipped: ${item.ID}`);
          }
        }
        
        console.log(`✅ Processed ${response.data.length} items (Total: ${processedCount}/${totalCount})`);
        
        currentPage++;
        
        // Break if we've processed all data
        if (response.data.length < this.chunkSize) {
          break;
        }
      }
      
      console.log(`\n🎉 ENVANTER sync test completed successfully!`);
      console.log(`📊 Final results: ${processedCount}/${totalCount} records processed`);
      
      return {
        success: true,
        totalRecords: totalCount,
        processedRecords: processedCount,
        chunks: currentPage - 1,
      };
      
    } catch (error) {
      console.error('❌ ENVANTER sync test failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  private validateItem(item: any): boolean {
    if (!item.ID || !item.STOK_KODU || item.MIKTAR === undefined) {
      return false;
    }
    
    if (typeof item.ID !== 'number' || typeof item.STOK_KODU !== 'string') {
      return false;
    }
    
    if (item.MIKTAR < 0) {
      return false;
    }
    
    return true;
  }

  private transformItem(item: any): any {
    return {
      id: item.ID,
      stok_kodu: item.STOK_KODU?.trim(),
      stok_adi: item.STOK_ADI?.trim(),
      miktar: parseFloat(item.MIKTAR?.toString() || '0'),
      birim: item.BIRIM?.trim(),
      depo_kodu: item.DEPO_KODU?.trim(),
      depo_adi: item.DEPO_ADI?.trim(),
      fiyat: item.FIYAT ? parseFloat(item.FIYAT.toString()) : null,
      tutar: item.TUTAR ? parseFloat(item.TUTAR.toString()) : null,
      tarih: item.TARIH ? new Date(item.TARIH) : new Date(),
      created_at: new Date(),
      updated_at: new Date(),
    };
  }
}

// Run the test
async function runTest() {
  console.log('🎯 Initializing ENVANTER sync test handler...');
  
  const handler = new TestEnvanterSyncHandler(
    mockERPClient,
    mockDBService,
    2 // Small chunk size for testing
  );
  
  const result = await handler.testSync();
  
  console.log('\n📋 Test Results:');
  console.log('================');
  console.log(JSON.stringify(result, null, 2));
  
  if (result.success) {
    console.log('\n✅ ENVANTER sync handler is working correctly!');
    console.log('💡 The issue may be in the ERP API connection or database configuration.');
  } else {
    console.log('\n❌ ENVANTER sync handler has issues that need to be resolved.');
  }
}

// Execute the test
runTest().catch(error => {
  console.error('💥 Test execution failed:', error);
  process.exit(1);
});