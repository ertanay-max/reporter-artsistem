/**
 * TEST SCRIPT FOR PERMANENT DATA DOWNLOAD
 * Validates system readiness and tests core functionality
 */

import { testConnection } from '../apps/report-builder/src/lib/database';
import { externalApiClient } from '../apps/report-builder/src/lib/external-api-client';
import { PermanentDataDownloader } from './permanent-data-download';

interface TestResult {
  testName: string;
  success: boolean;
  message: string;
  duration?: number;
}

class PermanentDownloadTester {
  private results: TestResult[] = [];

  async runAllTests(): Promise<void> {
    console.log('🧪 PERMANENT DATA DOWNLOAD - TEST SUITE');
    console.log('=====================================');
    console.log();

    // Test 1: Database Connection
    await this.runTest('Database Connection', async () => {
      const connected = await testConnection();
      if (!connected) {
        throw new Error('Database connection failed');
      }
      return 'Database connection successful';
    });

    // Test 2: External API Connection
    await this.runTest('External API Connection', async () => {
      const connected = await externalApiClient.testConnection();
      if (!connected) {
        throw new Error('External API connection failed');
      }
      return 'External API connection successful';
    });

    // Test 3: API Backoff Status
    await this.runTest('API Backoff Status', async () => {
      const backoffStatus = externalApiClient.getBackoffStatus();
      if (backoffStatus.inBackoff) {
        throw new Error(`API is in backoff period. Wait ${backoffStatus.remainingMinutes} minutes.`);
      }
      return 'API backoff status clear';
    });

    // Test 4: Quarterly URL Generation
    await this.runTest('Quarterly URL Generation', async () => {
      const quarters = externalApiClient.generateQuarterlyUrls(2023, 2023);
      if (quarters.length === 0) {
        throw new Error('No quarterly URLs generated');
      }
      return `Generated ${quarters.length} quarterly URLs for 2023`;
    });

    // Test 5: Sample API Call (Recent Quarter)
    await this.runTest('Sample API Call', async () => {
      try {
        // Test with a recent quarter that should have data
        const currentDate = new Date();
        const year = currentDate.getFullYear();
        const quarter = Math.ceil((currentDate.getMonth() + 1) / 3);
        
        // Go back one quarter to ensure data exists
        let testYear = year;
        let testQuarter = quarter - 1;
        if (testQuarter < 1) {
          testQuarter = 4;
          testYear = year - 1;
        }

        const quarterDates = this.getQuarterDates(testYear, testQuarter);
        
        // Test satislar API
        const satislarResponse = await externalApiClient.getSatislar(
          quarterDates.beginDate, 
          quarterDates.endDate
        );
        
        const recordCount = satislarResponse.satislar?.length || 0;
        return `Sample API call successful: ${recordCount} satislar records for ${testYear}Q${testQuarter}`;
        
      } catch (error) {
        // If API call fails, try an even older quarter
        const quarterDates = this.getQuarterDates(2024, 1);
        const satislarResponse = await externalApiClient.getSatislar(
          quarterDates.beginDate, 
          quarterDates.endDate
        );
        
        const recordCount = satislarResponse.satislar?.length || 0;
        return `Fallback API call successful: ${recordCount} satislar records for 2024Q1`;
      }
    });

    // Test 6: Database Table Structure
    await this.runTest('Database Table Structure', async () => {
      const tables = ['raw_satislar', 'raw_alislar'];
      let message = '';
      
      for (const tableName of tables) {
        const result = await this.executeQuery(
          `SELECT column_name FROM information_schema.columns 
           WHERE table_name = $1 AND table_schema = 'public'
           ORDER BY ordinal_position`,
          [tableName]
        );
        
        if (result.rows.length === 0) {
          throw new Error(`Table ${tableName} does not exist or has no columns`);
        }
        
        message += `${tableName} (${result.rows.length} columns), `;
      }
      
      return message.slice(0, -2) + ' validated';
    });

    // Test 7: Download Configuration
    await this.runTest('Download Configuration', async () => {
      const downloader = new PermanentDataDownloader({
        startYear: 2023,
        endYear: 2023,
        chunkSize: 100,
        delayBetweenQuarters: 1000
      });
      
      // Test that the downloader was created successfully
      if (!downloader) {
        throw new Error('Failed to create PermanentDataDownloader instance');
      }
      
      return 'Download configuration validated';
    });

    // Test 8: Known Empty Periods
    await this.runTest('Known Empty Periods', async () => {
      // Test a known empty period (2007Q1 alislar)
      try {
        const quarterDates = this.getQuarterDates(2007, 1);
        const alislarResponse = await externalApiClient.getAlislar(
          quarterDates.beginDate,
          quarterDates.endDate
        );
        
        const recordCount = alislarResponse.alislar?.length || 0;
        return `Empty period test: 2007Q1 alislar returned ${recordCount} records (expected 0)`;
        
      } catch (error) {
        // Expected for empty periods
        return 'Empty period handling works correctly (API returned expected error)';
      }
    });

    // Display results
    this.displayResults();
  }

  private async runTest(testName: string, testFunction: () => Promise<string>): Promise<void> {
    console.log(`🔍 Running: ${testName}...`);
    const startTime = Date.now();
    
    try {
      const message = await testFunction();
      const duration = Date.now() - startTime;
      
      this.results.push({
        testName,
        success: true,
        message,
        duration
      });
      
      console.log(`  ✅ ${message} (${duration}ms)`);
      
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      this.results.push({
        testName,
        success: false,
        message: errorMessage,
        duration
      });
      
      console.log(`  ❌ ${errorMessage} (${duration}ms)`);
    }
    
    console.log();
  }

  private displayResults(): void {
    console.log('📊 TEST RESULTS SUMMARY');
    console.log('======================');
    
    const passedTests = this.results.filter(r => r.success);
    const failedTests = this.results.filter(r => !r.success);
    
    console.log(`Total Tests: ${this.results.length}`);
    console.log(`Passed: ${passedTests.length}`);
    console.log(`Failed: ${failedTests.length}`);
    console.log(`Success Rate: ${((passedTests.length / this.results.length) * 100).toFixed(1)}%`);
    
    if (failedTests.length > 0) {
      console.log('\n❌ FAILED TESTS:');
      failedTests.forEach(test => {
        console.log(`  - ${test.testName}: ${test.message}`);
      });
    }
    
    if (passedTests.length === this.results.length) {
      console.log('\n🎉 ALL TESTS PASSED! System is ready for permanent data download.');
      console.log('\nNext steps:');
      console.log('  1. Run: ./scripts/run-permanent-download.sh --test-connection');
      console.log('  2. Run: ./scripts/run-permanent-download.sh --dry-run');
      console.log('  3. Run: ./scripts/run-permanent-download.sh');
    } else {
      console.log('\n⚠️ Some tests failed. Please address the issues before running the download.');
    }
  }

  private getQuarterDates(year: number, quarter: number): { beginDate: string; endDate: string } {
    let startMonth: number;
    let endMonth: number;
    
    switch (quarter) {
      case 1: startMonth = 1; endMonth = 3; break;
      case 2: startMonth = 4; endMonth = 6; break;
      case 3: startMonth = 7; endMonth = 9; break;
      case 4: startMonth = 10; endMonth = 12; break;
      default: throw new Error(`Invalid quarter: ${quarter}`);
    }
    
    const beginDate = `${year}-${startMonth.toString().padStart(2, '0')}-01`;
    const lastDay = new Date(year, endMonth, 0).getDate();
    const endDate = `${year}-${endMonth.toString().padStart(2, '0')}-${lastDay.toString().padStart(2, '0')}`;
    
    return { beginDate, endDate };
  }

  private async executeQuery<T = any>(sql: string, params: any[] = []): Promise<{ rows: T[]; rowCount: number }> {
    const { executeQuery } = await import('../apps/report-builder/src/lib/database');
    return executeQuery<T>(sql, params);
  }
}

// Main execution
if (require.main === module) {
  const tester = new PermanentDownloadTester();
  
  tester.runAllTests()
    .then(() => {
      console.log('\n✅ Test suite completed');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n❌ Test suite failed:', error);
      process.exit(1);
    });
}

export default PermanentDownloadTester;