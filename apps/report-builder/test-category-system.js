#!/usr/bin/env node

/**
 * Comprehensive Category Filter System Testing
 * Phase 4 - Integration Testing & Performance Analysis
 */

const https = require('http');
const util = require('util');

const API_BASE = 'http://localhost:3000';
const CONCURRENT_REQUESTS = 10;
const PERFORMANCE_ITERATIONS = 20;

class CategorySystemTester {
  constructor() {
    this.results = {
      apiTests: [],
      performanceTests: [],
      errorTests: [],
      integrationTests: [],
      summary: {}
    };
  }

  async makeRequest(endpoint, options = {}) {
    const startTime = Date.now();
    
    return new Promise((resolve, reject) => {
      const url = `${API_BASE}${endpoint}`;
      const req = https.get(url, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          const responseTime = Date.now() - startTime;
          try {
            const parsed = JSON.parse(data);
            resolve({
              success: true,
              data: parsed,
              responseTime,
              statusCode: res.statusCode,
              headers: res.headers
            });
          } catch (e) {
            resolve({
              success: false,
              error: 'Invalid JSON response',
              responseTime,
              statusCode: res.statusCode,
              rawData: data
            });
          }
        });
      });
      
      req.on('error', (err) => {
        const responseTime = Date.now() - startTime;
        resolve({
          success: false,
          error: err.message,
          responseTime
        });
      });
      
      req.setTimeout(10000, () => {
        req.destroy();
        resolve({
          success: false,
          error: 'Request timeout',
          responseTime: 10000
        });
      });
    });
  }

  async testAPIEndpoints() {
    console.log('\n🧪 Testing API Endpoints...');
    
    const tests = [
      {
        name: 'Level 1 Categories - Basic',
        endpoint: '/api/filters/categories/1',
        expect: { success: true, minCategories: 10 }
      },
      {
        name: 'Level 1 Categories - With Brand Filter',
        endpoint: '/api/filters/categories/1?brands=ASUS,MSI',
        expect: { success: true, hasAppliedFilters: true }
      },
      {
        name: 'Level 2 Categories - Valid Dependency',
        endpoint: '/api/filters/categories/2?kategori1=Ağ%20Ürünleri',
        expect: { success: true }
      },
      {
        name: 'Level 2 Categories - Missing Dependency',
        endpoint: '/api/filters/categories/2',
        expect: { success: false, error: 'Missing kategori1 parameter' }
      },
      {
        name: 'Level 3 Categories - Valid Dependencies',
        endpoint: '/api/filters/categories/3?kategori1=Ağ%20Ürünleri&kategori2=Access%20Point',
        expect: { success: true }
      },
      {
        name: 'Level 3 Categories - Missing Dependencies',
        endpoint: '/api/filters/categories/3?kategori1=Ağ%20Ürünleri',
        expect: { success: false }
      },
      {
        name: 'Brands API - Basic',
        endpoint: '/api/filters/brands?limit=10',
        expect: { success: true, minBrands: 5 }
      },
      {
        name: 'Brands API - Category Filter',
        endpoint: '/api/filters/brands?kategori1=Bilgisayar%20Parçaları',
        expect: { success: true, hasAppliedFilters: true }
      },
      {
        name: 'Brands API - Search',
        endpoint: '/api/filters/brands?search=ASUS',
        expect: { success: true, hasSearch: true }
      }
    ];

    for (const test of tests) {
      console.log(`  Testing: ${test.name}`);
      const result = await this.makeRequest(test.endpoint);
      
      const testResult = {
        name: test.name,
        endpoint: test.endpoint,
        passed: this.validateResponse(result, test.expect),
        responseTime: result.responseTime,
        details: result
      };
      
      this.results.apiTests.push(testResult);
      console.log(`    ${testResult.passed ? '✅' : '❌'} ${testResult.responseTime}ms`);
    }
  }

  validateResponse(result, expectations) {
    if (expectations.success !== undefined && result.data?.success !== expectations.success) {
      return false;
    }
    
    if (expectations.error && !result.data?.error?.includes(expectations.error)) {
      return false;
    }
    
    if (expectations.minCategories && result.data?.data?.categories?.length < expectations.minCategories) {
      return false;
    }
    
    if (expectations.minBrands && result.data?.data?.brands?.length < expectations.minBrands) {
      return false;
    }
    
    if (expectations.hasAppliedFilters && !result.data?.data?.applied_filters) {
      return false;
    }
    
    if (expectations.hasSearch && !result.data?.data?.search) {
      return false;
    }
    
    return true;
  }

  async testPerformance() {
    console.log('\n⚡ Testing Performance...');
    
    const endpoints = [
      '/api/filters/categories/1',
      '/api/filters/categories/2?kategori1=Ağ%20Ürünleri',
      '/api/filters/brands?limit=50'
    ];

    for (const endpoint of endpoints) {
      console.log(`  Testing: ${endpoint}`);
      
      // Warm up
      await this.makeRequest(endpoint);
      
      // Sequential performance test
      const sequentialTimes = [];
      for (let i = 0; i < PERFORMANCE_ITERATIONS; i++) {
        const result = await this.makeRequest(endpoint);
        sequentialTimes.push(result.responseTime);
      }
      
      // Concurrent performance test
      const concurrentPromises = [];
      const concurrentStart = Date.now();
      for (let i = 0; i < CONCURRENT_REQUESTS; i++) {
        concurrentPromises.push(this.makeRequest(endpoint));
      }
      const concurrentResults = await Promise.all(concurrentPromises);
      const concurrentTotalTime = Date.now() - concurrentStart;
      
      const perfResult = {
        endpoint,
        sequential: {
          avg: sequentialTimes.reduce((a, b) => a + b, 0) / sequentialTimes.length,
          min: Math.min(...sequentialTimes),
          max: Math.max(...sequentialTimes),
          p95: this.percentile(sequentialTimes, 95)
        },
        concurrent: {
          totalTime: concurrentTotalTime,
          avgResponseTime: concurrentResults.reduce((a, b) => a + b.responseTime, 0) / concurrentResults.length,
          requestsPerSecond: (CONCURRENT_REQUESTS / concurrentTotalTime) * 1000
        }
      };
      
      this.results.performanceTests.push(perfResult);
      console.log(`    Sequential - Avg: ${perfResult.sequential.avg.toFixed(0)}ms, P95: ${perfResult.sequential.p95.toFixed(0)}ms`);
      console.log(`    Concurrent - ${perfResult.concurrent.requestsPerSecond.toFixed(1)} req/s`);
    }
  }

  async testErrorHandling() {
    console.log('\n🚨 Testing Error Handling...');
    
    const errorTests = [
      {
        name: 'Invalid level parameter',
        endpoint: '/api/filters/categories/4',
        expectError: true
      },
      {
        name: 'Extremely large limit',
        endpoint: '/api/filters/categories/1?limit=10000',
        expectError: true
      },
      {
        name: 'Invalid category name with special chars',
        endpoint: '/api/filters/categories/2?kategori1=<script>alert(1)</script>',
        expectError: false // Should handle gracefully
      },
      {
        name: 'SQL injection attempt',
        endpoint: "/api/filters/categories/1?brands='; DROP TABLE brands; --",
        expectError: false // Should be prevented
      }
    ];

    for (const test of errorTests) {
      console.log(`  Testing: ${test.name}`);
      const result = await this.makeRequest(test.endpoint);
      
      const testResult = {
        name: test.name,
        endpoint: test.endpoint,
        passed: test.expectError ? !result.data?.success : result.data?.success,
        details: result
      };
      
      this.results.errorTests.push(testResult);
      console.log(`    ${testResult.passed ? '✅' : '❌'} Handled correctly`);
    }
  }

  async testIntegration() {
    console.log('\n🔗 Testing Integration Scenarios...');
    
    // Test complete user workflow
    console.log('  Testing complete filter workflow...');
    
    // 1. Get brands
    const brandsResult = await this.makeRequest('/api/filters/brands?limit=5');
    const firstBrand = brandsResult.data?.data?.brands?.[0]?.name;
    
    if (!firstBrand) {
      console.log('    ❌ Could not get brands for integration test');
      return;
    }
    
    // 2. Get Level 1 categories filtered by brand
    const level1Result = await this.makeRequest(`/api/filters/categories/1?brands=${encodeURIComponent(firstBrand)}`);
    const firstCategory = level1Result.data?.data?.categories?.find(c => c.name !== 'Tümü')?.name;
    
    if (!firstCategory) {
      console.log('    ❌ Could not get Level 1 categories for integration test');
      return;
    }
    
    // 3. Get Level 2 categories
    const level2Result = await this.makeRequest(`/api/filters/categories/2?kategori1=${encodeURIComponent(firstCategory)}&brands=${encodeURIComponent(firstBrand)}`);
    
    // 4. Get brands filtered by category
    const filteredBrandsResult = await this.makeRequest(`/api/filters/brands?kategori1=${encodeURIComponent(firstCategory)}`);
    
    const integrationResult = {
      name: 'Complete Filter Workflow',
      steps: [
        { step: 'Get Brands', success: brandsResult.data?.success, responseTime: brandsResult.responseTime },
        { step: 'Get Level 1 Categories', success: level1Result.data?.success, responseTime: level1Result.responseTime },
        { step: 'Get Level 2 Categories', success: level2Result.data?.success, responseTime: level2Result.responseTime },
        { step: 'Get Filtered Brands', success: filteredBrandsResult.data?.success, responseTime: filteredBrandsResult.responseTime }
      ],
      totalTime: brandsResult.responseTime + level1Result.responseTime + level2Result.responseTime + filteredBrandsResult.responseTime,
      allSuccessful: [brandsResult, level1Result, level2Result, filteredBrandsResult].every(r => r.data?.success)
    };
    
    this.results.integrationTests.push(integrationResult);
    console.log(`    ${integrationResult.allSuccessful ? '✅' : '❌'} Workflow completed in ${integrationResult.totalTime}ms`);
  }

  percentile(arr, p) {
    const sorted = [...arr].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[index];
  }

  generateReport() {
    console.log('\n📊 Test Results Summary');
    console.log('=' .repeat(50));
    
    // API Tests Summary
    const apiPassed = this.results.apiTests.filter(t => t.passed).length;
    const apiTotal = this.results.apiTests.length;
    console.log(`\n🧪 API Tests: ${apiPassed}/${apiTotal} passed`);
    this.results.apiTests.forEach(test => {
      console.log(`  ${test.passed ? '✅' : '❌'} ${test.name} (${test.responseTime}ms)`);
    });
    
    // Performance Summary
    console.log(`\n⚡ Performance Tests:`);
    this.results.performanceTests.forEach(test => {
      const avgTime = test.sequential.avg;
      const status = avgTime < 300 ? '✅' : avgTime < 500 ? '⚠️' : '❌';
      console.log(`  ${status} ${test.endpoint}`);
      console.log(`     Avg: ${avgTime.toFixed(0)}ms, P95: ${test.sequential.p95.toFixed(0)}ms, RPS: ${test.concurrent.requestsPerSecond.toFixed(1)}`);
    });
    
    // Error Handling Summary
    const errorPassed = this.results.errorTests.filter(t => t.passed).length;
    const errorTotal = this.results.errorTests.length;
    console.log(`\n🚨 Error Handling: ${errorPassed}/${errorTotal} passed`);
    
    // Integration Summary
    const integrationPassed = this.results.integrationTests.filter(t => t.allSuccessful).length;
    const integrationTotal = this.results.integrationTests.length;
    console.log(`\n🔗 Integration Tests: ${integrationPassed}/${integrationTotal} passed`);
    
    // Overall Summary
    const overallScore = {
      api: (apiPassed / apiTotal) * 100,
      error: (errorPassed / errorTotal) * 100,
      integration: integrationTotal > 0 ? (integrationPassed / integrationTotal) * 100 : 100,
      performance: this.results.performanceTests.every(t => t.sequential.avg < 300) ? 100 : 
                  this.results.performanceTests.every(t => t.sequential.avg < 500) ? 75 : 50
    };
    
    const avgScore = Object.values(overallScore).reduce((a, b) => a + b, 0) / Object.keys(overallScore).length;
    
    console.log(`\n🏆 Overall System Health: ${avgScore.toFixed(1)}%`);
    console.log(`   API Functionality: ${overallScore.api.toFixed(1)}%`);
    console.log(`   Error Handling: ${overallScore.error.toFixed(1)}%`);
    console.log(`   Integration: ${overallScore.integration.toFixed(1)}%`);
    console.log(`   Performance: ${overallScore.performance.toFixed(1)}%`);
    
    this.results.summary = overallScore;
    this.results.summary.overall = avgScore;
    
    return this.results;
  }

  async runAllTests() {
    console.log('🚀 Starting Category Filter System Tests...');
    console.log(`📅 ${new Date().toISOString()}`);
    
    try {
      await this.testAPIEndpoints();
      await this.testPerformance();
      await this.testErrorHandling();
      await this.testIntegration();
      
      return this.generateReport();
    } catch (error) {
      console.error('❌ Test execution failed:', error);
      throw error;
    }
  }
}

// Run tests if called directly
if (require.main === module) {
  const tester = new CategorySystemTester();
  tester.runAllTests()
    .then(results => {
      console.log('\n✅ All tests completed successfully');
      process.exit(results.summary.overall >= 80 ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Test execution failed:', error);
      process.exit(1);
    });
}

module.exports = CategorySystemTester;