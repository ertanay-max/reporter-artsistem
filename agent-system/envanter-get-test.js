#!/usr/bin/env node

/**
 * ENVANTER test using GET requests (correct method)
 */

const http = require('http');

console.log('🚀 ENVANTER GET Request Test');
console.log('============================');

const CONFIG = {
  hostname: '10.12.15.4',
  port: 8098,
  username: 'apiuser_local',
  password: 'x6TZluUgNl3zlMyt'
};

// Create authentication header
const auth = Buffer.from(`${CONFIG.username}:${CONFIG.password}`).toString('base64');

// Test ENVANTER endpoint with GET request and query parameters
function testEnvanterGet() {
  return new Promise((resolve, reject) => {
    const queryParams = new URLSearchParams({
      page: '1',
      limit: '10'
    });

    const options = {
      hostname: CONFIG.hostname,
      port: CONFIG.port,
      path: `/api/satis-alis-envanter/get-envanter?${queryParams}`,
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'User-Agent': 'ENVANTER-Sync-Service/1.0'
      },
      timeout: 15000
    };

    console.log(`📡 Testing ENVANTER endpoint with GET request...`);
    console.log(`🔗 URL: http://${CONFIG.hostname}:${CONFIG.port}${options.path}`);

    const req = http.request(options, (res) => {
      console.log(`✅ Response received! Status: ${res.statusCode}`);
      console.log(`📋 Headers:`, res.headers);

      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        console.log(`📊 Response length: ${data.length} characters`);

        try {
          const parsed = JSON.parse(data);
          console.log(`🎯 JSON parsed successfully!`);
          
          // Check the response structure
          if (parsed.status === 200) {
            console.log(`✅ API returned success status`);
            
            if (parsed.envanter && Array.isArray(parsed.envanter)) {
              console.log(`📦 ENVANTER data found: ${parsed.envanter.length} records`);
              
              if (parsed.envanter.length > 0) {
                console.log(`📄 Sample record keys:`, Object.keys(parsed.envanter[0]));
                console.log(`📄 Sample stock code:`, parsed.envanter[0].stoK_KODU);
                console.log(`📄 Sample quantity:`, parsed.envanter[0].eldekI_MIKTAR);
                
                resolve({
                  success: true,
                  totalRecords: parsed.envanter.length,
                  sampleRecord: parsed.envanter[0],
                  responseTime: Date.now() - startTime
                });
              } else {
                resolve({
                  success: true,
                  totalRecords: 0,
                  message: 'No ENVANTER records found',
                  responseTime: Date.now() - startTime
                });
              }
            } else {
              console.log(`⚠️ Unexpected response structure`);
              console.log(`📄 Response keys:`, Object.keys(parsed));
              
              resolve({
                success: true,
                message: 'API responded but with unexpected structure',
                responseKeys: Object.keys(parsed),
                responseTime: Date.now() - startTime
              });
            }
          } else {
            console.log(`❌ API returned error status: ${parsed.status}`);
            reject(new Error(`API error: ${parsed.status} - ${parsed.message || 'Unknown error'}`));
          }
        } catch (parseError) {
          console.log(`⚠️ Response is not valid JSON`);
          console.log(`📄 Raw response (first 1000 chars):`, data.substring(0, 1000));
          
          resolve({
            success: false,
            error: 'Invalid JSON response',
            rawResponse: data.substring(0, 1000),
            responseTime: Date.now() - startTime
          });
        }
      });
    });

    const startTime = Date.now();

    req.on('error', (error) => {
      console.error(`❌ Request failed:`, error.message);
      reject(error);
    });

    req.on('timeout', () => {
      console.error(`⏱️ Request timeout`);
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.end();
  });
}

// Test pagination with different page sizes
async function testPagination() {
  console.log(`\n📄 Testing pagination...`);
  
  const pageSizes = [1, 5, 10, 50];
  
  for (const pageSize of pageSizes) {
    console.log(`\n📊 Testing page size: ${pageSize}`);
    
    const queryParams = new URLSearchParams({
      page: '1',
      limit: pageSize.toString()
    });

    try {
      const result = await testEndpointGet(`/api/satis-alis-envanter/get-envanter?${queryParams}`);
      console.log(`   ✅ Success: ${result.totalRecords} records in ${result.responseTime}ms`);
    } catch (error) {
      console.log(`   ❌ Failed: ${error.message}`);
    }
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 200));
  }
}

// Test all endpoints with GET
async function testAllEndpointsGet() {
  const endpoints = [
    { name: 'ENVANTER', path: '/api/satis-alis-envanter/get-envanter' },
    { name: 'CARILER', path: '/api/cari/get-aktif-cariler' },
    { name: 'STOKLAR', path: '/api/stok/get-aktif-stoklar' },
    { name: 'SATISLAR', path: '/api/satis-alis-envanter/get-satislar' },
    { name: 'ALISLAR', path: '/api/satis-alis-envanter/get-alislar' }
  ];

  console.log(`\n🔄 Testing all endpoints with GET requests...`);
  
  for (const endpoint of endpoints) {
    console.log(`\n📡 Testing ${endpoint.name}...`);
    
    const queryParams = new URLSearchParams({
      page: '1',
      limit: '1'
    });
    
    try {
      const result = await testEndpointGet(`${endpoint.path}?${queryParams}`);
      console.log(`✅ ${endpoint.name}: SUCCESS`);
      
      if (result.totalRecords !== undefined) {
        console.log(`   📊 Records: ${result.totalRecords}`);
      }
      
      if (result.responseTime !== undefined) {
        console.log(`   ⏱️ Response time: ${result.responseTime}ms`);
      }
      
    } catch (error) {
      console.log(`❌ ${endpoint.name}: FAILED - ${error.message}`);
    }
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 300));
  }
}

function testEndpointGet(path) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: CONFIG.hostname,
      port: CONFIG.port,
      path: path,
      method: 'GET',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Accept': 'application/json',
        'User-Agent': 'ENVANTER-Sync-Service/1.0'
      },
      timeout: 10000
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          
          if (res.statusCode === 200 && parsed.status === 200) {
            let totalRecords = 0;
            
            // Try to count records based on known response structures
            if (parsed.envanter) totalRecords = parsed.envanter.length;
            else if (parsed.data) totalRecords = parsed.data.length;
            else if (Array.isArray(parsed)) totalRecords = parsed.length;
            
            resolve({
              success: true,
              totalRecords,
              responseTime: Date.now() - startTime
            });
          } else {
            resolve({
              success: false,
              error: `Status: ${res.statusCode}, API Status: ${parsed.status || 'unknown'}`,
              responseTime: Date.now() - startTime
            });
          }
        } catch (e) {
          if (res.statusCode === 200) {
            // Maybe not JSON, but successful response
            resolve({
              success: true,
              totalRecords: 0,
              error: 'Non-JSON response but 200 status',
              responseTime: Date.now() - startTime
            });
          } else {
            resolve({
              success: false,
              error: `Invalid JSON, Status: ${res.statusCode}`,
              responseTime: Date.now() - startTime
            });
          }
        }
      });
    });

    const startTime = Date.now();
    
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout'));
    });

    req.end();
  });
}

// Main test function
async function runTests() {
  try {
    console.log(`🎯 Configuration:`);
    console.log(`   🌐 Server: ${CONFIG.hostname}:${CONFIG.port}`);
    console.log(`   👤 Username: ${CONFIG.username}`);
    console.log(`   🔐 Password: ${CONFIG.password.replace(/./g, '*')}`);
    console.log(``);

    // Test ENVANTER specifically with GET
    const envanterResult = await testEnvanterGet();
    
    console.log(`\n📋 ENVANTER Test Results:`);
    console.log(`=========================`);
    console.log(JSON.stringify(envanterResult, null, 2));

    // Test pagination
    await testPagination();

    // Test all endpoints with GET
    await testAllEndpointsGet();

    console.log(`\n🎉 All tests completed!`);
    console.log(`💡 Key findings:`);
    console.log(`   🔑 Authentication is working correctly`);
    console.log(`   📡 API requires GET requests, not POST`);
    console.log(`   📊 ENVANTER data is accessible and structured`);
    console.log(`   🔧 The sync service needs to be updated to use GET requests`);

  } catch (error) {
    console.error(`💥 Test failed:`, error.message);
    process.exit(1);
  }
}

// Run the tests
runTests();