#!/usr/bin/env node

/**
 * API Test for 90-day rule sync endpoints
 * Tests the sync API endpoints with various scenarios
 */

const http = require('http');

const API_BASE = 'http://localhost:3000';

async function makeRequest(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Sync-Test/1.0'
      }
    };

    if (body) {
      const bodyString = JSON.stringify(body);
      options.headers['Content-Length'] = Buffer.byteLength(bodyString);
    }

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const response = {
            statusCode: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null
          };
          resolve(response);
        } catch (error) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data,
            parseError: error.message
          });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }
    
    req.end();
  });
}

async function testSyncEndpoints() {
  console.log('🧪 Testing Sync API Endpoints with 90-Day Rule');
  console.log('===============================================');

  // Test cases for different scenarios
  const testCases = [
    {
      name: 'Test stoklar sync (regular table)',
      endpoint: '/api/sync/table/stoklar',
      method: 'POST',
      body: {},
      expectedBehavior: 'Should allow full sync (no 90-day restrictions)'
    },
    {
      name: 'Test satislar sync without date (should use 90-day window)',
      endpoint: '/api/sync/table/satislar',
      method: 'POST', 
      body: {},
      expectedBehavior: 'Should auto-generate 90-day begin date'
    },
    {
      name: 'Test satislar sync with old date (should be adjusted)',
      endpoint: '/api/sync/table/satislar',
      method: 'POST',
      body: { beginDate: '2024-01-01' }, // Old date in ISO format
      expectedBehavior: 'Should adjust to 90-day window or deny'
    },
    {
      name: 'Test satislar sync with recent date',
      endpoint: '/api/sync/table/satislar',
      method: 'POST',
      body: { beginDate: '2025-06-29' }, // Within 90-day window in ISO format
      expectedBehavior: 'Should accept the date'
    },
    {
      name: 'Test alislar sync info (GET)',
      endpoint: '/api/sync/table/alislar',
      method: 'GET',
      expectedBehavior: 'Should return table info with 90-day context'
    }
  ];

  // Check if server is running
  try {
    console.log('🔍 Checking if sync server is running...');
    const healthCheck = await makeRequest('/api/sync/status', 'GET');
    
    if (healthCheck.statusCode === 404) {
      console.log('ℹ️ Sync status endpoint not found, but server is responding');
    } else if (healthCheck.statusCode >= 200 && healthCheck.statusCode < 500) {
      console.log('✅ Sync server is responding');
      if (healthCheck.body) {
        console.log('📊 Current sync status:', JSON.stringify(healthCheck.body, null, 2));
      }
    } else {
      console.log(`⚠️ Server returned status ${healthCheck.statusCode}`);
    }
  } catch (error) {
    console.log('❌ Cannot connect to sync server:', error.message);
    console.log('ℹ️ Make sure the Next.js development server is running on port 3000');
    console.log('   Run: npm run dev');
    return;
  }

  console.log('\n🚀 Running sync endpoint tests...\n');

  // Run test cases
  for (const testCase of testCases) {
    console.log(`📋 ${testCase.name}`);
    console.log(`   Expected: ${testCase.expectedBehavior}`);
    
    try {
      const response = await makeRequest(testCase.endpoint, testCase.method, testCase.body);
      
      console.log(`   Status: ${response.statusCode}`);
      
      if (response.body) {
        // Extract key information from response
        if (response.body.success !== undefined) {
          console.log(`   Success: ${response.body.success}`);
        }
        
        if (response.body.error) {
          console.log(`   Error: ${response.body.error}`);
        }
        
        if (response.body.message) {
          console.log(`   Message: ${response.body.message}`);
        }
        
        // 90-day rule specific information
        if (response.body.validationInfo) {
          console.log(`   90-Day Rule: ${response.body.validationInfo.rule}`);
          console.log(`   Validation Action: ${response.body.validationInfo.action}`);
          
          if (response.body.validationInfo.warnings.length > 0) {
            console.log(`   Warnings: ${response.body.validationInfo.warnings.join(', ')}`);
          }
        }
        
        if (response.body.validationDetails) {
          console.log(`   Validation: ${response.body.validationDetails.rule}`);
          console.log(`   Action: ${response.body.validationDetails.action}`);
        }
        
        // Check for boundary information
        if (response.body.boundaryInfo) {
          console.log(`   Boundary Info: Cutoff ${response.body.boundaryInfo.permanentCutoff}`);
        }
        
        if (response.body.metadata && response.body.metadata.permanentCutoff) {
          console.log(`   Permanent Cutoff: ${response.body.metadata.permanentCutoff}`);
        }
      }
      
    } catch (error) {
      console.log(`   ❌ Request failed: ${error.message}`);
    }
    
    console.log(''); // Empty line for readability
  }

  console.log('🏁 Sync API Test Complete!');
  console.log('\nℹ️ If tests failed with connection errors, ensure:');
  console.log('   1. Next.js development server is running (npm run dev)');
  console.log('   2. Database is accessible');
  console.log('   3. Environment variables are set');
}

// Run the tests
testSyncEndpoints().catch(console.error);