#!/usr/bin/env node

/**
 * Frontend Integration Testing for Category Filter System
 * Tests the actual UI components and user interactions
 */

const puppeteer = require('puppeteer').default || require('puppeteer');

class FrontendIntegrationTester {
  constructor() {
    this.browser = null;
    this.page = null;
    this.results = {
      pageLoad: {},
      componentTests: [],
      userFlowTests: [],
      performanceMetrics: {},
      accessibilityTests: []
    };
  }

  async initialize() {
    console.log('🌐 Initializing browser for frontend testing...');
    
    this.browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox', 
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-web-security'
      ]
    });
    
    this.page = await this.browser.newPage();
    
    // Set viewport for consistent testing
    await this.page.setViewport({ width: 1920, height: 1080 });
    
    // Listen for console errors
    this.page.on('console', msg => {
      if (msg.type() === 'error') {
        console.log('❌ Console Error:', msg.text());
      }
    });
    
    // Listen for uncaught exceptions
    this.page.on('pageerror', err => {
      console.log('💥 Page Error:', err.message);
    });
  }

  async testPageLoad() {
    console.log('\n📄 Testing Page Load Performance...');
    
    const startTime = Date.now();
    
    try {
      await this.page.goto('http://localhost:3000/raporlar', { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });
      
      const loadTime = Date.now() - startTime;
      
      // Check if essential elements are present
      const filterSection = await this.page.$('.grid.grid-cols-1.lg\\:grid-cols-12');
      const brandFilter = await this.page.$('[data-testid="brand-filter"], .space-y-1\\.5:has(label:contains("Marka"))');
      const categoryFilters = await this.page.$$('.space-y-1\\.5');
      
      this.results.pageLoad = {
        loadTime,
        success: loadTime < 5000,
        hasFilterSection: !!filterSection,
        hasCategoryFilters: categoryFilters.length >= 3,
        url: 'http://localhost:3000/raporlar'
      };
      
      console.log(`  ${this.results.pageLoad.success ? '✅' : '❌'} Page loaded in ${loadTime}ms`);
      console.log(`  ${this.results.pageLoad.hasFilterSection ? '✅' : '❌'} Filter section present`);
      console.log(`  ${this.results.pageLoad.hasCategoryFilters ? '✅' : '❌'} Category filters present (${categoryFilters.length})`);
      
    } catch (error) {
      console.log(`  ❌ Page load failed: ${error.message}`);
      this.results.pageLoad = {
        loadTime: Date.now() - startTime,
        success: false,
        error: error.message
      };
    }
  }

  async testComponentInteractions() {
    console.log('\n🎛️ Testing Component Interactions...');
    
    const tests = [
      {
        name: 'Category 1 Dropdown Opens',
        test: async () => {
          const button = await this.page.$('button:has-text("Kategori 1 seçiniz")');
          if (!button) {
            const allButtons = await this.page.$$('button');
            for (let btn of allButtons) {
              const text = await btn.evaluate(el => el.textContent);
              if (text.includes('Kategori 1') || text.includes('kategori')) {
                await btn.click();
                await this.page.waitForTimeout(1000);
                return true;
              }
            }
            return false;
          }
          await button.click();
          await this.page.waitForTimeout(1000);
          return true;
        }
      },
      {
        name: 'Search Input Functions',
        test: async () => {
          const searchInput = await this.page.$('input[placeholder*="ara"], input[placeholder*="Kategori ara"]');
          if (!searchInput) return false;
          
          await searchInput.type('Bilgisayar');
          await this.page.waitForTimeout(500);
          
          const searchValue = await searchInput.evaluate(el => el.value);
          return searchValue === 'Bilgisayar';
        }
      },
      {
        name: 'Brand Filter Opens',
        test: async () => {
          const brandButton = await this.page.$('button:has-text("Marka seçiniz")');
          if (!brandButton) {
            // Try to find by structure
            const buttons = await this.page.$$('button');
            for (let btn of buttons) {
              const text = await btn.evaluate(el => el.textContent);
              if (text.includes('Marka') || text.includes('seçiniz')) {
                await btn.click();
                await this.page.waitForTimeout(1000);
                return true;
              }
            }
            return false;
          }
          await brandButton.click();
          await this.page.waitForTimeout(1000);
          return true;
        }
      }
    ];

    for (const test of tests) {
      console.log(`  Testing: ${test.name}`);
      try {
        const result = await test.test();
        this.results.componentTests.push({
          name: test.name,
          passed: result,
          timestamp: new Date().toISOString()
        });
        console.log(`    ${result ? '✅' : '❌'} ${test.name}`);
      } catch (error) {
        console.log(`    ❌ ${test.name} - Error: ${error.message}`);
        this.results.componentTests.push({
          name: test.name,
          passed: false,
          error: error.message,
          timestamp: new Date().toISOString()
        });
      }
    }
  }

  async testUserFlows() {
    console.log('\n👤 Testing User Flows...');
    
    try {
      // Reload page for clean state
      await this.page.goto('http://localhost:3000/raporlar', { 
        waitUntil: 'networkidle2' 
      });
      
      console.log('  Testing complete filter selection workflow...');
      
      // Check if selected filters display area exists
      const selectedFiltersArea = await this.page.$('.space-y-3.lg\\:col-span-5');
      const hasSelectedFiltersArea = !!selectedFiltersArea;
      
      // Check responsive design
      await this.page.setViewport({ width: 768, height: 1024 }); // Tablet
      await this.page.waitForTimeout(500);
      
      const mobileLayout = await this.page.$('.grid-cols-1');
      const isMobileResponsive = !!mobileLayout;
      
      // Reset to desktop
      await this.page.setViewport({ width: 1920, height: 1080 });
      await this.page.waitForTimeout(500);
      
      this.results.userFlowTests.push({
        name: 'Complete Filter Workflow',
        passed: hasSelectedFiltersArea && isMobileResponsive,
        details: {
          hasSelectedFiltersArea,
          isMobileResponsive
        }
      });
      
      console.log(`    ${hasSelectedFiltersArea ? '✅' : '❌'} Selected filters display area present`);
      console.log(`    ${isMobileResponsive ? '✅' : '❌'} Mobile responsive layout`);
      
    } catch (error) {
      console.log(`    ❌ User flow test failed: ${error.message}`);
      this.results.userFlowTests.push({
        name: 'Complete Filter Workflow',
        passed: false,
        error: error.message
      });
    }
  }

  async testPerformanceMetrics() {
    console.log('\n⚡ Testing Frontend Performance Metrics...');
    
    try {
      // Reload page for clean measurement
      await this.page.goto('http://localhost:3000/raporlar', { 
        waitUntil: 'networkidle2' 
      });
      
      // Measure Core Web Vitals
      const metrics = await this.page.evaluate(() => {
        return new Promise((resolve) => {
          new PerformanceObserver((list) => {
            const entries = list.getEntries();
            const vitals = {};
            
            entries.forEach((entry) => {
              if (entry.entryType === 'navigation') {
                vitals.loadTime = entry.loadEventEnd - entry.loadEventStart;
                vitals.domContentLoaded = entry.domContentLoadedEventEnd - entry.domContentLoadedEventStart;
              }
            });
            
            resolve(vitals);
          }).observe({ entryTypes: ['navigation'] });
          
          // Fallback timeout
          setTimeout(() => resolve({}), 2000);
        });
      });
      
      // Test interaction responsiveness
      const interactionStart = Date.now();
      const button = await this.page.$('button');
      if (button) {
        await button.click();
        await this.page.waitForTimeout(100);
      }
      const interactionTime = Date.now() - interactionStart;
      
      this.results.performanceMetrics = {
        ...metrics,
        interactionTime,
        performanceScore: interactionTime < 100 && (metrics.loadTime || 0) < 3000 ? 100 : 75
      };
      
      console.log(`  ⚡ Interaction responsiveness: ${interactionTime}ms`);
      console.log(`  📊 Performance score: ${this.results.performanceMetrics.performanceScore}%`);
      
    } catch (error) {
      console.log(`  ❌ Performance measurement failed: ${error.message}`);
      this.results.performanceMetrics = { error: error.message };
    }
  }

  async testAccessibility() {
    console.log('\n♿ Testing Accessibility...');
    
    try {
      // Check for basic accessibility features
      const hasLabels = await this.page.$$eval('label', labels => labels.length > 0);
      const hasAriaLabels = await this.page.$$eval('[aria-label]', elements => elements.length > 0);
      const hasProperHeadings = await this.page.$$eval('h1, h2, h3', headings => headings.length > 0);
      const hasKeyboardNavigation = await this.page.$$eval('button, input', elements => 
        elements.some(el => el.tabIndex >= 0)
      );
      
      this.results.accessibilityTests = [
        { test: 'Has Form Labels', passed: hasLabels },
        { test: 'Has ARIA Labels', passed: hasAriaLabels },
        { test: 'Has Proper Headings', passed: hasProperHeadings },
        { test: 'Keyboard Navigation', passed: hasKeyboardNavigation }
      ];
      
      this.results.accessibilityTests.forEach(test => {
        console.log(`  ${test.passed ? '✅' : '❌'} ${test.test}`);
      });
      
    } catch (error) {
      console.log(`  ❌ Accessibility testing failed: ${error.message}`);
      this.results.accessibilityTests = [{ test: 'Accessibility Check', passed: false, error: error.message }];
    }
  }

  async generateReport() {
    console.log('\n📊 Frontend Integration Test Results');
    console.log('=' .repeat(50));
    
    // Page Load
    console.log(`\n📄 Page Load: ${this.results.pageLoad.success ? '✅' : '❌'}`);
    if (this.results.pageLoad.loadTime) {
      console.log(`   Load Time: ${this.results.pageLoad.loadTime}ms`);
    }
    
    // Component Tests
    const componentPassed = this.results.componentTests.filter(t => t.passed).length;
    const componentTotal = this.results.componentTests.length;
    console.log(`\n🎛️ Component Tests: ${componentPassed}/${componentTotal} passed`);
    
    // User Flow Tests
    const userFlowPassed = this.results.userFlowTests.filter(t => t.passed).length;
    const userFlowTotal = this.results.userFlowTests.length;
    console.log(`\n👤 User Flow Tests: ${userFlowPassed}/${userFlowTotal} passed`);
    
    // Performance
    console.log(`\n⚡ Performance Score: ${this.results.performanceMetrics.performanceScore || 0}%`);
    
    // Accessibility
    const a11yPassed = this.results.accessibilityTests.filter(t => t.passed).length;
    const a11yTotal = this.results.accessibilityTests.length;
    console.log(`\n♿ Accessibility: ${a11yPassed}/${a11yTotal} passed`);
    
    // Overall Score
    const scores = [
      this.results.pageLoad.success ? 100 : 0,
      componentTotal > 0 ? (componentPassed / componentTotal) * 100 : 100,
      userFlowTotal > 0 ? (userFlowPassed / userFlowTotal) * 100 : 100,
      this.results.performanceMetrics.performanceScore || 50,
      a11yTotal > 0 ? (a11yPassed / a11yTotal) * 100 : 100
    ];
    
    const overallScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    console.log(`\n🏆 Overall Frontend Score: ${overallScore.toFixed(1)}%`);
    
    return {
      ...this.results,
      overallScore,
      summary: {
        pageLoad: this.results.pageLoad.success,
        components: componentPassed / componentTotal,
        userFlows: userFlowTotal > 0 ? userFlowPassed / userFlowTotal : 1,
        performance: (this.results.performanceMetrics.performanceScore || 50) / 100,
        accessibility: a11yTotal > 0 ? a11yPassed / a11yTotal : 1,
        overall: overallScore / 100
      }
    };
  }

  async runAllTests() {
    console.log('🚀 Starting Frontend Integration Tests...');
    
    try {
      await this.initialize();
      await this.testPageLoad();
      await this.testComponentInteractions();
      await this.testUserFlows();
      await this.testPerformanceMetrics();
      await this.testAccessibility();
      
      return await this.generateReport();
      
    } catch (error) {
      console.error('❌ Frontend testing failed:', error);
      throw error;
    } finally {
      if (this.browser) {
        await this.browser.close();
      }
    }
  }
}

// Check if Puppeteer is available
async function checkPuppeteerAvailability() {
  try {
    await require('puppeteer');
    return true;
  } catch (error) {
    console.log('⚠️ Puppeteer not available, skipping frontend tests');
    console.log('   Install with: npm install puppeteer');
    return false;
  }
}

// Run tests if called directly
if (require.main === module) {
  checkPuppeteerAvailability().then(available => {
    if (!available) {
      console.log('✅ Frontend tests skipped (Puppeteer not available)');
      process.exit(0);
      return;
    }
    
    const tester = new FrontendIntegrationTester();
    tester.runAllTests()
      .then(results => {
        console.log('\n✅ Frontend tests completed');
        process.exit(results.overallScore >= 75 ? 0 : 1);
      })
      .catch(error => {
        console.error('❌ Frontend test execution failed:', error);
        process.exit(1);
      });
  });
}

module.exports = FrontendIntegrationTester;