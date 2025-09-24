#!/usr/bin/env node

/**
 * Test ENVANTER sync with fixed authentication
 * This script tests the actual sync service with proper authentication
 */

import { SyncService } from './services/sync/sync-service';

console.log('🧪 Testing ENVANTER Sync with Fixed Authentication');
console.log('==================================================');

async function testEnvanterSync() {
  try {
    console.log('🚀 Initializing Sync Service...');
    
    // Initialize sync service (it will load config with authentication)
    const syncService = new SyncService();
    
    console.log('🔍 Running health check...');
    const health = await syncService.healthCheck();
    
    console.log('📊 Health Check Results:');
    console.log(`  🌐 ERP Connection: ${health.erpConnection ? '✅ Connected' : '❌ Failed'}`);
    console.log(`  💾 Database Connection: ${health.databaseConnection ? '✅ Connected' : '❌ Failed'}`);
    console.log(`  📈 System Status: ${health.status.toUpperCase()}`);
    console.log(`  🔄 Active Jobs: ${health.activeJobs}`);
    console.log(`  📋 Queued Jobs: ${health.queuedJobs}`);
    
    if (!health.erpConnection) {
      throw new Error('ERP connection failed - cannot proceed with ENVANTER sync test');
    }
    
    if (!health.databaseConnection) {
      throw new Error('Database connection failed - cannot proceed with ENVANTER sync test');
    }
    
    console.log('\n🎯 Starting ENVANTER sync test...');
    
    // Start ENVANTER sync
    const syncResponse = await syncService.startSync({
      dataTypes: ['envanter'],
      chunkSize: 10, // Small chunk for testing
      priority: 'high',
      filters: {},
    });
    
    console.log('📋 Sync Response:');
    console.log(JSON.stringify(syncResponse, null, 2));
    
    if (syncResponse.status === 'FAILED') {
      throw new Error(`Sync failed: ${syncResponse.message}`);
    }
    
    // Monitor progress for 30 seconds
    console.log('\n📊 Monitoring sync progress...');
    let monitorCount = 0;
    const maxMonitors = 30; // 30 seconds
    
    const monitorInterval = setInterval(async () => {
      try {
        const allStatuses = syncService.getAllSyncStatuses();
        const envanterSync = allStatuses.find(s => s.dataType === 'envanter');
        
        if (envanterSync) {
          const progress = (envanterSync.processedRecords / envanterSync.totalRecords * 100).toFixed(1);
          console.log(`  📦 Chunk ${envanterSync.currentChunk}/${envanterSync.totalChunks} | ` +
                     `Records: ${envanterSync.processedRecords}/${envanterSync.totalRecords} (${progress}%) | ` +
                     `Status: ${envanterSync.status} | ` +
                     `Success: ${envanterSync.successfulRecords} | ` +
                     `Failed: ${envanterSync.failedRecords}`);
          
          if (envanterSync.status === 'COMPLETED' || envanterSync.status === 'FAILED') {
            clearInterval(monitorInterval);
            
            console.log('\n🎉 ENVANTER sync test completed!');
            console.log('==================================');
            console.log(`📊 Final Results:`);
            console.log(`  🔢 Total Records: ${envanterSync.totalRecords}`);
            console.log(`  ✅ Successful: ${envanterSync.successfulRecords}`);
            console.log(`  ❌ Failed: ${envanterSync.failedRecords}`);
            console.log(`  📦 Chunks Processed: ${envanterSync.currentChunk}/${envanterSync.totalChunks}`);
            console.log(`  ⏱️  Duration: ${envanterSync.endTime ? 
              ((new Date(envanterSync.endTime).getTime() - new Date(envanterSync.startTime).getTime()) / 1000).toFixed(1) + 's' : 
              'Still running'}`);
            console.log(`  🚀 Status: ${envanterSync.status}`);
            
            if (envanterSync.lastError) {
              console.log(`  ⚠️  Last Error: ${envanterSync.lastError.message}`);
            }
            
            // Get sync statistics
            console.log('\n📈 Getting sync statistics...');
            const stats = await syncService.getSyncStatistics();
            console.log('📊 Sync Statistics:');
            console.log(JSON.stringify(stats, null, 2));
            
            process.exit(envanterSync.status === 'COMPLETED' ? 0 : 1);
          }
        } else {
          console.log('  ⏳ Waiting for ENVANTER sync to start...');
        }
        
        monitorCount++;
        if (monitorCount >= maxMonitors) {
          clearInterval(monitorInterval);
          console.log('\n⏰ Monitoring timeout reached (30 seconds)');
          
          // Get final status
          const finalStatuses = syncService.getAllSyncStatuses();
          const finalEnvanterSync = finalStatuses.find(s => s.dataType === 'envanter');
          
          if (finalEnvanterSync) {
            console.log('📊 Final Status:', JSON.stringify(finalEnvanterSync, null, 2));
          }
          
          process.exit(1);
        }
      } catch (error) {
        console.error('❌ Error during monitoring:', error instanceof Error ? error.message : error);
        clearInterval(monitorInterval);
        process.exit(1);
      }
    }, 1000); // Check every second
    
  } catch (error) {
    console.error('💥 ENVANTER sync test failed:', error instanceof Error ? error.message : error);
    console.error('🔍 Stack trace:', error instanceof Error ? error.stack : '');
    process.exit(1);
  }
}

// Run the test
testEnvanterSync();