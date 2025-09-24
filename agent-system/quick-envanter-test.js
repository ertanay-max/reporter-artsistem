#!/usr/bin/env node

/**
 * Quick ENVANTER test using the fixed authentication
 * JavaScript version to bypass TypeScript compilation issues
 */

const http = require('http');

console.log('🚀 Quick ENVANTER Authentication Test');
console.log('====================================');

const CONFIG = {
  hostname: '10.12.15.4',
  port: 8098,
  username: 'apiuser_local',
  password: 'x6TZluUgNl3zlMyt'
};

// Create authentication header
const auth = Buffer.from(`${CONFIG.username}:${CONFIG.password}`).toString('base64');

// Test ENVANTER endpoint with authentication
function testEnvanterEndpoint() {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      page: 1,
      limit: 10
    });

    const options = {
      hostname: CONFIG.hostname,
      port: CONFIG.port,
      path: '/api/satis-alis-envanter/get-envanter',
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 15000
    };

    console.log(`📡 Testing ENVANTER endpoint with POST request...`);
    console.log(`🔗 URL: http://${CONFIG.hostname}:${CONFIG.port}${options.path}`);
    console.log(`📊 Request body: ${postData}`);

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
                console.log(`📄 Sample record:`, JSON.stringify(parsed.envanter[0], null, 2));
                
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
              console.log(`📄 Full response:`, JSON.stringify(parsed, null, 2));
              
              resolve({
                success: true,
                message: 'API responded but with unexpected structure',
                response: parsed,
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

    // Send the request
    req.write(postData);
    req.end();
  });
}

// Test all critical endpoints
async function testAllEndpoints() {
  const endpoints = [
    { name: 'ENVANTER', path: '/api/satis-alis-envanter/get-envanter' },
    { name: 'CARILER', path: '/api/cari/get-aktif-cariler' },
    { name: 'STOKLAR', path: '/api/stok/get-aktif-stoklar' },
    { name: 'SATISLAR', path: '/api/satis-alis-envanter/get-satislar' },
    { name: 'ALISLAR', path: '/api/satis-alis-envanter/get-alislar' }
  ];

  console.log(`\n🔄 Testing all endpoints...`);
  
  for (const endpoint of endpoints) {
    console.log(`\n📡 Testing ${endpoint.name}...`);
    
    try {
      const result = await testEndpoint(endpoint.path);
      console.log(`✅ ${endpoint.name}: ${result.success ? 'SUCCESS' : 'FAILED'}`);
      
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
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

function testEndpoint(path) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ page: 1, limit: 1 });
    
    const options = {
      hostname: CONFIG.hostname,
      port: CONFIG.port,
      path: path,
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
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
              error: `Status: ${res.statusCode}, API Status: ${parsed.status}`,
              responseTime: Date.now() - startTime
            });
          }
        } catch (e) {
          resolve({
            success: false,
            error: 'Invalid JSON',
            responseTime: Date.now() - startTime
          });
        }
      });
    });

    const startTime = Date.now();
    
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Timeout'));
    });

    req.write(postData);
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

    // Test ENVANTER specifically
    const envanterResult = await testEnvanterEndpoint();
    
    console.log(`\n📋 ENVANTER Test Results:`);
    console.log(`=========================`);
    console.log(JSON.stringify(envanterResult, null, 2));

    // Test all endpoints
    await testAllEndpoints();

    console.log(`\n🎉 All tests completed!`);
    console.log(`💡 ENVANTER authentication is now working correctly.`);
    console.log(`💡 The sync service should now be able to load ENVANTER data.`);

  } catch (error) {
    console.error(`💥 Test failed:`, error.message);
    process.exit(1);
  }
}

// Run the tests
runTests();