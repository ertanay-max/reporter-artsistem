#!/usr/bin/env node

/**
 * Diagnose ERP API and Database connection issues
 * This script checks the actual connectivity and configuration issues
 */

import * as http from 'http';
import * as https from 'https';
import { URL } from 'url';

console.log('🔍 Diagnosing Connection Issues');
console.log('===============================');

// Configuration from environment and defaults
const ERP_API_URL = process.env.ERP_API_URL || 'http://10.12.15.4:8098';
const ERP_ENDPOINTS = {
  envanter: '/api/satis-alis-envanter/get-envanter',
  cariler: '/api/cari/get-aktif-cariler',
  stoklar: '/api/stok/get-aktif-stoklar',
  satislar: '/api/satis-alis-envanter/get-satislar',
  alislar: '/api/satis-alis-envanter/get-alislar',
};

interface ConnectionTestResult {
  endpoint: string;
  status: 'success' | 'error' | 'timeout';
  statusCode?: number;
  error?: string;
  responseTime?: number;
  data?: any;
}

// Test HTTP/HTTPS connection
function testHttpConnection(url: string, timeout: number = 5000): Promise<ConnectionTestResult> {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const parsedUrl = new URL(url);
    const isHttps = parsedUrl.protocol === 'https:';
    const httpModule = isHttps ? https : http;
    
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port || (isHttps ? 443 : 80),
      path: parsedUrl.pathname + (parsedUrl.search || ''),
      method: 'GET',
      timeout: timeout,
      headers: {
        'User-Agent': 'ENVANTER-Diagnosis-Tool/1.0',
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      }
    };

    const req = httpModule.request(options, (res) => {
      const responseTime = Date.now() - startTime;
      let responseData = '';

      res.on('data', (chunk) => {
        responseData += chunk;
      });

      res.on('end', () => {
        let parsedData;
        try {
          parsedData = JSON.parse(responseData);
        } catch (e) {
          parsedData = responseData.substring(0, 200); // First 200 chars if not JSON
        }

        resolve({
          endpoint: url,
          status: 'success',
          statusCode: res.statusCode,
          responseTime,
          data: parsedData,
        });
      });
    });

    req.on('error', (error) => {
      resolve({
        endpoint: url,
        status: 'error',
        error: error.message,
        responseTime: Date.now() - startTime,
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({
        endpoint: url,
        status: 'timeout',
        error: 'Request timeout',
        responseTime: timeout,
      });
    });

    req.end();
  });
}

// Test with pagination parameters
async function testEnvanterEndpoint(): Promise<ConnectionTestResult> {
  const baseUrl = ERP_API_URL + ERP_ENDPOINTS.envanter;
  const testUrl = `${baseUrl}?page=1&limit=1&test=true`;
  
  console.log(`🔗 Testing ENVANTER endpoint: ${testUrl}`);
  
  return await testHttpConnection(testUrl, 10000);
}

// Test basic connectivity
async function testBasicConnectivity(): Promise<ConnectionTestResult> {
  const testUrl = ERP_API_URL;
  console.log(`🌐 Testing basic connectivity: ${testUrl}`);
  
  return await testHttpConnection(testUrl, 5000);
}

// Test all endpoints
async function testAllEndpoints(): Promise<ConnectionTestResult[]> {
  const results: ConnectionTestResult[] = [];
  
  for (const [name, endpoint] of Object.entries(ERP_ENDPOINTS)) {
    const testUrl = `${ERP_API_URL}${endpoint}?page=1&limit=1`;
    console.log(`📡 Testing ${name.toUpperCase()} endpoint...`);
    
    const result = await testHttpConnection(testUrl, 8000);
    result.endpoint = `${name}: ${testUrl}`;
    results.push(result);
    
    // Small delay between requests
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  return results;
}

// Check DNS resolution
async function checkDNSResolution(): Promise<void> {
  try {
    console.log('🔍 Checking DNS resolution...');
    const { hostname } = new URL(ERP_API_URL);
    
    // Try to resolve the hostname
    const dns = require('dns').promises;
    const addresses = await dns.lookup(hostname);
    console.log(`✅ DNS resolved ${hostname} to ${addresses.address}`);
  } catch (error) {
    console.error(`❌ DNS resolution failed:`, error instanceof Error ? error.message : error);
  }
}

// Check network route (simplified ping test)
async function checkNetworkRoute(): Promise<void> {
  console.log('🌐 Checking network route...');
  const { hostname } = new URL(ERP_API_URL);
  
  try {
    // Simple socket connection test
    const net = require('net');
    const socket = new net.Socket();
    
    await new Promise<void>((resolve, reject) => {
      socket.setTimeout(5000);
      
      socket.connect(8098, hostname, () => {
        console.log(`✅ Network route to ${hostname}:8098 is reachable`);
        socket.destroy();
        resolve();
      });
      
      socket.on('error', (error) => {
        console.error(`❌ Network route failed:`, error.message);
        reject(error);
      });
      
      socket.on('timeout', () => {
        console.error(`❌ Network timeout to ${hostname}:8098`);
        socket.destroy();
        reject(new Error('Network timeout'));
      });
    });
  } catch (error) {
    console.error(`❌ Network connectivity issue:`, error instanceof Error ? error.message : error);
  }
}

// Main diagnosis function
async function runDiagnosis(): Promise<void> {
  console.log(`🎯 Starting connection diagnosis for ERP API: ${ERP_API_URL}`);
  console.log('');

  // Step 1: Check DNS
  await checkDNSResolution();
  console.log('');

  // Step 2: Check network route
  await checkNetworkRoute();
  console.log('');

  // Step 3: Test basic connectivity
  const basicTest = await testBasicConnectivity();
  console.log('📊 Basic Connectivity Result:');
  console.log(JSON.stringify(basicTest, null, 2));
  console.log('');

  // Step 4: Test ENVANTER endpoint specifically
  const envanterTest = await testEnvanterEndpoint();
  console.log('📊 ENVANTER Endpoint Result:');
  console.log(JSON.stringify(envanterTest, null, 2));
  console.log('');

  // Step 5: Test all endpoints
  console.log('🔄 Testing all ERP endpoints...');
  const allTests = await testAllEndpoints();
  
  console.log('📊 All Endpoints Results:');
  console.log('=========================');
  
  for (const result of allTests) {
    const status = result.status === 'success' ? '✅' : 
                   result.status === 'timeout' ? '⏱️' : '❌';
    const statusCode = result.statusCode ? ` (${result.statusCode})` : '';
    const responseTime = result.responseTime ? ` ${result.responseTime}ms` : '';
    
    console.log(`${status} ${result.endpoint}${statusCode}${responseTime}`);
    
    if (result.error) {
      console.log(`   Error: ${result.error}`);
    }
    
    if (result.data && typeof result.data === 'object') {
      console.log(`   Response: ${JSON.stringify(result.data).substring(0, 100)}...`);
    }
  }

  // Step 6: Summary and recommendations
  console.log('');
  console.log('📋 Diagnosis Summary:');
  console.log('====================');
  
  const successfulTests = allTests.filter(t => t.status === 'success');
  const failedTests = allTests.filter(t => t.status !== 'success');
  
  console.log(`✅ Successful endpoints: ${successfulTests.length}/${allTests.length}`);
  console.log(`❌ Failed endpoints: ${failedTests.length}/${allTests.length}`);
  
  if (failedTests.length > 0) {
    console.log('');
    console.log('🔧 Recommendations:');
    console.log('===================');
    
    const timeoutTests = failedTests.filter(t => t.status === 'timeout');
    if (timeoutTests.length > 0) {
      console.log(`⏱️ ${timeoutTests.length} endpoints timed out - consider increasing timeout values`);
    }
    
    const errorTests = failedTests.filter(t => t.status === 'error');
    if (errorTests.length > 0) {
      console.log(`❌ ${errorTests.length} endpoints have connection errors - check network and firewall`);
    }
    
    console.log('💡 For ENVANTER loading issues, focus on these potential causes:');
    console.log('   1. ERP API server may be down or overloaded');
    console.log('   2. Network firewall blocking requests');
    console.log('   3. API endpoint configuration changes');
    console.log('   4. Authentication or authorization issues');
    console.log('   5. Database connection problems on ERP side');
  } else {
    console.log('');
    console.log('✅ All endpoints are accessible!');
    console.log('💡 ENVANTER loading issue may be in:');
    console.log('   1. Request parameters or filters');
    console.log('   2. Database table structure');
    console.log('   3. Chunk processing configuration');
    console.log('   4. Application-level error handling');
  }
}

// Run the diagnosis
runDiagnosis().catch(error => {
  console.error('💥 Diagnosis failed:', error);
  process.exit(1);
});