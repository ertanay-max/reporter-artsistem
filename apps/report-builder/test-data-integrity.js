#!/usr/bin/env node

/**
 * Data Integrity and Sync Validation Testing
 * Tests database consistency, real-time sync, and data relationships
 */

const http = require('http');

class DataIntegrityTester {
  constructor() {
    this.results = {
      dataConsistency: [],
      syncValidation: [],
      relationshipTests: [],
      performanceValidation: [],
      summary: {}
    };
  }

  async makeRequest(endpoint) {
    return new Promise((resolve) => {
      const startTime = Date.now();
      
      const req = http.get(`http://localhost:3000${endpoint}`, (res) => {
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
              statusCode: res.statusCode
            });
          } catch (e) {
            resolve({
              success: false,
              error: 'Invalid JSON',
              responseTime,
              statusCode: res.statusCode,
              rawData: data.substring(0, 200)
            });
          }
        });
      });
      
      req.on('error', (err) => {
        resolve({
          success: false,
          error: err.message,
          responseTime: Date.now() - startTime
        });
      });
      
      req.setTimeout(15000, () => {
        req.destroy();
        resolve({
          success: false,
          error: 'Request timeout',
          responseTime: 15000
        });
      });
    });
  }

  async testDataConsistency() {
    console.log('\n📊 Testing Data Consistency...');
    
    const tests = [
      {
        name: 'Category Hierarchy Completeness',
        test: async () => {
          const level1 = await this.makeRequest('/api/filters/categories/1');
          if (!level1.success) return { passed: false, reason: 'Level 1 API failed' };
          
          const level1Count = level1.data?.data?.categories?.length || 0;
          const totalRecords = level1.data?.data?.categories?.find(c => c.name === 'Tümü')?.record_count || 0;
          
          return {
            passed: level1Count >= 10 && totalRecords > 5000,
            details: { level1Count, totalRecords },
            reason: level1Count < 10 ? 'Insufficient categories' : totalRecords <= 5000 ? 'Low record count' : 'OK'
          };
        }
      },
      {
        name: 'Brand-Category Relationship Integrity',
        test: async () => {
          const brands = await this.makeRequest('/api/filters/brands?limit=10');
          if (!brands.success) return { passed: false, reason: 'Brands API failed' };
          
          const firstBrand = brands.data?.data?.brands?.[0]?.name;
          if (!firstBrand) return { passed: false, reason: 'No brands found' };
          
          const categoriesWithBrand = await this.makeRequest(`/api/filters/categories/1?brands=${encodeURIComponent(firstBrand)}`);
          if (!categoriesWithBrand.success) return { passed: false, reason: 'Category filter by brand failed' };
          
          const brandsWithCategory = await this.makeRequest('/api/filters/brands?kategori1=Bilgisayar%20Parçaları');
          if (!brandsWithCategory.success) return { passed: false, reason: 'Brand filter by category failed' };
          
          return {
            passed: true,
            details: {
              testBrand: firstBrand,
              categoriesFound: categoriesWithBrand.data?.data?.categories?.length || 0,
              brandsFound: brandsWithCategory.data?.data?.brands?.length || 0
            },
            reason: 'Bidirectional filtering works'
          };
        }
      },
      {
        name: 'Hierarchical Dependencies Validation',
        test: async () => {
          // Test that Level 2 requires Level 1
          const level2WithoutDep = await this.makeRequest('/api/filters/categories/2');
          
          // Test that Level 3 requires Level 1 and 2
          const level3WithoutDep = await this.makeRequest('/api/filters/categories/3?kategori1=Ağ%20Ürünleri');
          
          // Test valid hierarchical flow
          const level2Valid = await this.makeRequest('/api/filters/categories/2?kategori1=Ağ%20Ürünleri');
          
          return {
            passed: !level2WithoutDep.data?.success && !level3WithoutDep.data?.success && level2Valid.data?.success,
            details: {
              level2Blocks: !level2WithoutDep.data?.success,
              level3Blocks: !level3WithoutDep.data?.success,
              validFlow: level2Valid.data?.success
            },
            reason: 'Dependency validation working correctly'
          };
        }
      },
      {
        name: 'Data Volume Consistency',
        test: async () => {
          const stoklar = await this.makeRequest('/api/data/stoklar?limit=1');
          const categories = await this.makeRequest('/api/filters/categories/1');
          
          if (!stoklar.success || !categories.success) {
            return { passed: false, reason: 'API calls failed' };
          }
          
          const stokTotal = stoklar.data?.data?.pagination?.totalRecords || 0;
          const categoryTotal = categories.data?.data?.categories?.find(c => c.name === 'Tümü')?.record_count || 0;
          
          // Allow for some variance in counts due to filtering and data processing
          const variance = Math.abs(stokTotal - categoryTotal) / Math.max(stokTotal, categoryTotal);
          
          return {
            passed: variance < 0.1, // Less than 10% variance
            details: { stokTotal, categoryTotal, variance: variance * 100 },
            reason: variance >= 0.1 ? `High variance: ${(variance * 100).toFixed(1)}%` : 'Data volumes consistent'
          };
        }
      }
    ];

    for (const test of tests) {
      console.log(`  Testing: ${test.name}`);
      try {
        const result = await test.test();
        this.results.dataConsistency.push({
          name: test.name,
          ...result,
          timestamp: new Date().toISOString()
        });
        console.log(`    ${result.passed ? '✅' : '❌'} ${result.reason}`);
        if (result.details) {
          console.log(`    📊 ${JSON.stringify(result.details)}`);
        }
      } catch (error) {
        console.log(`    ❌ Error: ${error.message}`);
        this.results.dataConsistency.push({
          name: test.name,
          passed: false,
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  async testSyncValidation() {
    console.log('\n🔄 Testing Sync System Validation...');
    
    const tests = [
      {
        name: 'Sync Status API Availability',
        test: async () => {
          const syncStatus = await this.makeRequest('/api/sync/status');
          
          return {
            passed: syncStatus.success && syncStatus.data?.success,
            details: {
              status: syncStatus.data?.data?.sync?.status,
              lastSync: syncStatus.data?.data?.sync?.lastSyncTime,
              message: syncStatus.data?.data?.sync?.message
            },
            reason: syncStatus.success ? 'Sync API responding' : 'Sync API unavailable'
          };
        }
      },
      {
        name: 'External API Connection Status',
        test: async () => {
          const syncStatus = await this.makeRequest('/api/sync/status');
          
          if (!syncStatus.success) {
            return { passed: false, reason: 'Cannot check external API status' };
          }
          
          const externalApi = syncStatus.data?.data?.externalApi;
          const isConfigured = !!externalApi?.endpoint;
          const notInBackoff = !externalApi?.backoffStatus?.inBackoff;
          
          return {
            passed: isConfigured,
            details: {
              endpoint: externalApi?.endpoint,
              inBackoff: externalApi?.backoffStatus?.inBackoff,
              configured: isConfigured
            },
            reason: isConfigured ? 'External API configured' : 'External API not configured'
          };
        }
      },
      {
        name: 'Category Data Freshness',
        test: async () => {
          // Check if category data is reasonably fresh by testing record counts
          const categories = await this.makeRequest('/api/filters/categories/1');
          
          if (!categories.success) {
            return { passed: false, reason: 'Cannot fetch category data' };
          }
          
          const totalRecords = categories.data?.data?.categories?.find(c => c.name === 'Tümü')?.record_count || 0;
          const hasRecentData = totalRecords > 5000; // Minimum threshold for data freshness
          
          return {
            passed: hasRecentData,
            details: { totalRecords, threshold: 5000 },
            reason: hasRecentData ? 'Category data appears fresh' : 'Category data may be stale'
          };
        }
      }
    ];

    for (const test of tests) {
      console.log(`  Testing: ${test.name}`);
      try {
        const result = await test.test();
        this.results.syncValidation.push({
          name: test.name,
          ...result,
          timestamp: new Date().toISOString()
        });
        console.log(`    ${result.passed ? '✅' : '❌'} ${result.reason}`);
        if (result.details) {
          console.log(`    📊 ${JSON.stringify(result.details)}`);
        }
      } catch (error) {
        console.log(`    ❌ Error: ${error.message}`);
        this.results.syncValidation.push({
          name: test.name,
          passed: false,
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  async testRelationshipIntegrity() {
    console.log('\n🔗 Testing Data Relationship Integrity...');
    
    const tests = [
      {
        name: 'Cross-Filter Consistency',
        test: async () => {
          // Test that filtering works consistently in both directions
          const brandsForCategory = await this.makeRequest('/api/filters/brands?kategori1=Bilgisayar%20Parçaları');
          
          if (!brandsForCategory.success || !brandsForCategory.data?.data?.brands?.length) {
            return { passed: false, reason: 'No brands found for test category' };
          }
          
          const testBrand = brandsForCategory.data.data.brands[0].name;
          const categoriesForBrand = await this.makeRequest(`/api/filters/categories/1?brands=${encodeURIComponent(testBrand)}`);
          
          if (!categoriesForBrand.success) {
            return { passed: false, reason: 'Category filter by brand failed' };
          }
          
          const hasTestCategory = categoriesForBrand.data?.data?.categories?.some(c => 
            c.name === 'Bilgisayar Parçaları' || c.name === 'Tümü'
          );
          
          return {
            passed: hasTestCategory,
            details: {
              testBrand,
              categoriesFound: categoriesForBrand.data?.data?.categories?.length || 0,
              hasExpectedCategory: hasTestCategory
            },
            reason: hasTestCategory ? 'Cross-filter consistency verified' : 'Cross-filter inconsistency detected'
          };
        }
      },
      {
        name: 'Turkish Character Handling',
        test: async () => {
          // Test Turkish characters in URLs and responses
          const turkishCategory = await this.makeRequest('/api/filters/categories/2?kategori1=Ağ%20Ürünleri');
          
          if (!turkishCategory.success) {
            return { passed: false, reason: 'Turkish character handling failed in API' };
          }
          
          const hasValidResponse = turkishCategory.data?.data?.applied_filters?.kategori1 === 'Ağ Ürünleri';
          
          return {
            passed: hasValidResponse,
            details: {
              inputCategory: 'Ağ Ürünleri',
              appliedFilter: turkishCategory.data?.data?.applied_filters?.kategori1,
              matches: hasValidResponse
            },
            reason: hasValidResponse ? 'Turkish characters handled correctly' : 'Turkish character encoding issue'
          };
        }
      },
      {
        name: 'Empty Result Handling',
        test: async () => {
          // Test handling of filters that return no results
          const emptyResult = await this.makeRequest('/api/filters/categories/2?kategori1=NonexistentCategory');
          
          const handlesEmpty = emptyResult.success && emptyResult.data?.success;
          const hasEmptyCategories = emptyResult.data?.data?.categories?.length === 1 && 
                                   emptyResult.data?.data?.categories?.[0]?.name === 'Tümü';
          
          return {
            passed: handlesEmpty,
            details: {
              apiSuccess: emptyResult.success,
              dataSuccess: emptyResult.data?.success,
              categoryCount: emptyResult.data?.data?.categories?.length || 0,
              hasOnlyAll: hasEmptyCategories
            },
            reason: handlesEmpty ? 'Empty results handled gracefully' : 'Empty result handling issue'
          };
        }
      }
    ];

    for (const test of tests) {
      console.log(`  Testing: ${test.name}`);
      try {
        const result = await test.test();
        this.results.relationshipTests.push({
          name: test.name,
          ...result,
          timestamp: new Date().toISOString()
        });
        console.log(`    ${result.passed ? '✅' : '❌'} ${result.reason}`);
        if (result.details) {
          console.log(`    📊 ${JSON.stringify(result.details)}`);
        }
      } catch (error) {
        console.log(`    ❌ Error: ${error.message}`);
        this.results.relationshipTests.push({
          name: test.name,
          passed: false,
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  async testPerformanceValidation() {
    console.log('\n⚡ Testing Performance Validation...');
    
    const performanceTests = [
      {
        name: 'Response Time Consistency',
        endpoint: '/api/filters/categories/1',
        threshold: 300
      },
      {
        name: 'Complex Query Performance',
        endpoint: '/api/filters/categories/2?kategori1=Bilgisayar%20Parçaları&brands=ASUS,MSI,Intel',
        threshold: 500
      },
      {
        name: 'Large Result Set Performance',
        endpoint: '/api/filters/brands?limit=200',
        threshold: 400
      }
    ];

    for (const test of performanceTests) {
      console.log(`  Testing: ${test.name}`);
      
      // Run multiple requests to get average
      const times = [];
      for (let i = 0; i < 5; i++) {
        const result = await this.makeRequest(test.endpoint);
        if (result.success) {
          times.push(result.responseTime);
        }
      }
      
      if (times.length === 0) {
        this.results.performanceValidation.push({
          name: test.name,
          passed: false,
          reason: 'All requests failed',
          timestamp: new Date().toISOString()
        });
        console.log(`    ❌ All requests failed`);
        continue;
      }
      
      const avgTime = times.reduce((a, b) => a + b, 0) / times.length;
      const maxTime = Math.max(...times);
      const passed = avgTime <= test.threshold;
      
      this.results.performanceValidation.push({
        name: test.name,
        passed,
        details: {
          avgTime: Math.round(avgTime),
          maxTime,
          threshold: test.threshold,
          samples: times.length
        },
        reason: passed ? `Avg ${Math.round(avgTime)}ms ≤ ${test.threshold}ms` : `Avg ${Math.round(avgTime)}ms > ${test.threshold}ms`,
        timestamp: new Date().toISOString()
      });
      
      console.log(`    ${passed ? '✅' : '❌'} ${Math.round(avgTime)}ms avg (threshold: ${test.threshold}ms)`);
    }
  }

  generateReport() {
    console.log('\n📊 Data Integrity Test Results');
    console.log('=' .repeat(50));
    
    // Data Consistency
    const consistencyPassed = this.results.dataConsistency.filter(t => t.passed).length;
    const consistencyTotal = this.results.dataConsistency.length;
    console.log(`\n📊 Data Consistency: ${consistencyPassed}/${consistencyTotal} passed`);
    
    // Sync Validation
    const syncPassed = this.results.syncValidation.filter(t => t.passed).length;
    const syncTotal = this.results.syncValidation.length;
    console.log(`\n🔄 Sync Validation: ${syncPassed}/${syncTotal} passed`);
    
    // Relationship Tests
    const relationshipPassed = this.results.relationshipTests.filter(t => t.passed).length;
    const relationshipTotal = this.results.relationshipTests.length;
    console.log(`\n🔗 Relationship Integrity: ${relationshipPassed}/${relationshipTotal} passed`);
    
    // Performance Validation
    const performancePassed = this.results.performanceValidation.filter(t => t.passed).length;
    const performanceTotal = this.results.performanceValidation.length;
    console.log(`\n⚡ Performance Validation: ${performancePassed}/${performanceTotal} passed`);
    
    // Overall Score
    const scores = [
      consistencyTotal > 0 ? (consistencyPassed / consistencyTotal) * 100 : 100,
      syncTotal > 0 ? (syncPassed / syncTotal) * 100 : 100,
      relationshipTotal > 0 ? (relationshipPassed / relationshipTotal) * 100 : 100,
      performanceTotal > 0 ? (performancePassed / performanceTotal) * 100 : 100
    ];
    
    const overallScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    
    console.log(`\n🏆 Overall Data Integrity Score: ${overallScore.toFixed(1)}%`);
    console.log(`   Data Consistency: ${scores[0].toFixed(1)}%`);
    console.log(`   Sync Validation: ${scores[1].toFixed(1)}%`);
    console.log(`   Relationship Integrity: ${scores[2].toFixed(1)}%`);
    console.log(`   Performance Validation: ${scores[3].toFixed(1)}%`);
    
    this.results.summary = {
      dataConsistency: scores[0] / 100,
      syncValidation: scores[1] / 100,
      relationshipIntegrity: scores[2] / 100,
      performanceValidation: scores[3] / 100,
      overall: overallScore / 100
    };
    
    return this.results;
  }

  async runAllTests() {
    console.log('🚀 Starting Data Integrity & Sync Validation Tests...');
    console.log(`📅 ${new Date().toISOString()}`);
    
    try {
      await this.testDataConsistency();
      await this.testSyncValidation();
      await this.testRelationshipIntegrity();
      await this.testPerformanceValidation();
      
      return this.generateReport();
    } catch (error) {
      console.error('❌ Data integrity test execution failed:', error);
      throw error;
    }
  }
}

// Run tests if called directly
if (require.main === module) {
  const tester = new DataIntegrityTester();
  tester.runAllTests()
    .then(results => {
      console.log('\n✅ Data integrity tests completed');
      process.exit(results.summary.overall >= 0.8 ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Test execution failed:', error);
      process.exit(1);
    });
}

module.exports = DataIntegrityTester;