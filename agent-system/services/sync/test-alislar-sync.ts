import { AlisSyncHandler } from './handlers/alis-sync-handler';
import { ERPApiClient } from './clients/erp-client';
import { DatabaseService } from './database/database-service';
import { logger } from './utils/logger';

async function testAlisSyncHandler() {
  try {
    console.log('🚀 Starting ALISLAR sync test...');
    
    // Initialize API client
    const erpClient = new ERPApiClient(
      process.env.API_BASE_URL || 'http://10.12.15.4:8098',
      30000, // timeout
      3, // retry attempts
      1000, // retry delay
      process.env.API_USERNAME || 'apiuser_local',
      process.env.API_PASSWORD || 'x6TZluUgNl3zlMyt'
    );

    // Initialize database service
    const databaseService = new DatabaseService();

    // Initialize sync handler with smaller chunk size for testing
    const alisSyncHandler = new AlisSyncHandler(erpClient, databaseService, 50);

    console.log('🔄 Starting ALISLAR sync process...');
    
    // Start sync process with progress tracking
    const syncResult = await alisSyncHandler.sync(
      {}, // no filters
      (progress) => {
        console.log(`📊 Progress: ${progress.processedRecords}/${progress.totalRecords} (${Math.round((progress.processedRecords / progress.totalRecords) * 100)}%)`);
      }
    );

    console.log('✅ ALISLAR sync completed:', {
      status: syncResult.status,
      totalRecords: syncResult.totalRecords,
      processedRecords: syncResult.processedRecords,
      successfulRecords: syncResult.successfulRecords,
      failedRecords: syncResult.failedRecords,
      errorCount: syncResult.errorCount,
      duration: syncResult.endTime ? 
        Math.round((syncResult.endTime.getTime() - syncResult.startTime.getTime()) / 1000) + 's' : 
        'Unknown'
    });

    // Get sync summary
    const summary = await alisSyncHandler.getSyncSummary();
    console.log('📋 Sync Summary:', summary);
    
  } catch (error: any) {
    console.error('❌ ALISLAR sync test failed:', error.message);
    console.error('Error details:', error);
    process.exit(1);
  }
}

// Set environment variables
process.env.API_BASE_URL = 'http://10.12.15.4:8098';
process.env.API_USERNAME = 'apiuser_local';
process.env.API_PASSWORD = 'x6TZluUgNl3zlMyt';

testAlisSyncHandler().then(() => {
  console.log('🎉 ALISLAR sync test completed successfully');
  process.exit(0);
}).catch((error) => {
  console.error('💥 Fatal error in ALISLAR sync test:', error);
  process.exit(1);
});