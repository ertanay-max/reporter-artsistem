#!/usr/bin/env node

/**
 * Test script for 90-day rule implementation
 * Validates the core boundary calculation functions
 */

// Simple 90-day rule implementation for testing
function getPermanentDataCutoff() {
  const today = new Date();
  const cutoff = new Date(today);
  cutoff.setDate(today.getDate() - 90);
  return cutoff.toISOString().split('T')[0]; // YYYY-MM-DD
}

function getRegularSyncStartDate() {
  return getPermanentDataCutoff();
}

function get90DayWindow() {
  const endDate = new Date().toISOString().split('T')[0]; // Today
  const startDate = getRegularSyncStartDate(); // 90 days ago
  return { startDate, endDate };
}

function isWithin90DayWindow(date) {
  const targetDate = new Date(date);
  const cutoffDate = new Date(getPermanentDataCutoff());
  const today = new Date();
  
  return targetDate >= cutoffDate && targetDate <= today;
}

function isPermanentDate(date) {
  const targetDate = new Date(date);
  const cutoffDate = new Date(getPermanentDataCutoff());
  
  return targetDate < cutoffDate;
}

// Test the 90-day rule
console.log('🧪 Testing 90-Day Rule Implementation');
console.log('=====================================');

const cutoff = getPermanentDataCutoff();
const syncStart = getRegularSyncStartDate();
const window = get90DayWindow();

console.log('📅 Current 90-day boundaries:');
console.log(`  Permanent data cutoff: ${cutoff}`);
console.log(`  Regular sync start:    ${syncStart}`);
console.log(`  90-day window:         ${window.startDate} to ${window.endDate}`);

// Test dates
const testDates = [
  '2024-01-01', // Should be permanent
  '2024-06-01', // Should be permanent  
  cutoff,       // Should be on the boundary
  new Date().toISOString().split('T')[0], // Today - should be in window
];

console.log('\n🔍 Testing dates:');
testDates.forEach(date => {
  const permanent = isPermanentDate(date);
  const inWindow = isWithin90DayWindow(date);
  
  console.log(`  ${date}: ${permanent ? 'PERMANENT' : 'REGULAR'} ${inWindow ? '(in 90-day window)' : '(outside window)'}`);
});

// Test table sync logic
console.log('\n📊 Testing table sync logic:');
const tables = ['stoklar', 'cariler', 'envanter', 'satislar', 'alislar'];

tables.forEach(table => {
  const isPermanentTable = ['satislar', 'alislar'].includes(table);
  const isRegularTable = ['stoklar', 'cariler', 'envanter'].includes(table);
  
  console.log(`  ${table}: ${isPermanentTable ? 'PERMANENT TABLE (90-day rule applies)' : 'REGULAR TABLE (full sync)'}`);
});

// Test sync validation
console.log('\n✅ Testing sync validation:');

function validateSyncForTable(tableName, requestedDate) {
  if (['stoklar', 'cariler', 'envanter'].includes(tableName)) {
    return { valid: true, reason: 'Regular table - no date restrictions' };
  }
  
  if (['satislar', 'alislar'].includes(tableName)) {
    if (!requestedDate) {
      return { 
        valid: true, 
        reason: 'No date provided - will use 90-day window',
        suggestedDate: cutoff
      };
    }
    
    if (isPermanentDate(requestedDate)) {
      return { 
        valid: false, 
        reason: `Date ${requestedDate} is older than 90 days (permanent data)`,
        suggestedDate: cutoff
      };
    }
    
    if (isWithin90DayWindow(requestedDate)) {
      return { valid: true, reason: 'Date is within 90-day window' };
    }
    
    return { valid: false, reason: 'Date is outside 90-day window' };
  }
  
  return { valid: false, reason: 'Unknown table' };
}

// Test various scenarios
const testScenarios = [
  { table: 'stoklar', date: null },
  { table: 'satislar', date: null },
  { table: 'satislar', date: '2024-01-01' },
  { table: 'satislar', date: cutoff },
  { table: 'alislar', date: new Date().toISOString().split('T')[0] },
];

testScenarios.forEach(scenario => {
  const result = validateSyncForTable(scenario.table, scenario.date);
  const status = result.valid ? '✅ VALID' : '❌ INVALID';
  
  console.log(`  ${scenario.table} (${scenario.date || 'no date'}): ${status}`);
  console.log(`    Reason: ${result.reason}`);
  if (result.suggestedDate) {
    console.log(`    Suggested: ${result.suggestedDate}`);
  }
});

console.log('\n🎉 90-Day Rule Test Complete!');

// Calculate some statistics
const today = new Date();
const cutoffDate = new Date(cutoff);
const daysSinceCutoff = Math.floor((today - cutoffDate) / (1000 * 60 * 60 * 24));

console.log('\n📈 Statistics:');
console.log(`  Days in 90-day window: ${daysSinceCutoff}`);
console.log(`  Permanent data protection: ${daysSinceCutoff > 90 ? 'ACTIVE' : 'PENDING'}`);
console.log(`  Next boundary update: Tomorrow (dynamic calculation)`);