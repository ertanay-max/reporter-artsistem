#!/usr/bin/env node

/**
 * Data Loading Diagnostic Script
 * Identifies why API endpoints return empty data despite having 2.2M+ records
 * 
 * CRITICAL ISSUE: API returns correct structure but empty records arrays
 * LIKELY CAUSE: Database name mismatch between loaded data and API configuration
 * 
 * This script will:
 * 1. Test all possible database configurations
 * 2. Find which database contains the actual data
 * 3. Show exact table names and record counts
 * 4. Provide the correct .env.local configuration
 */

const { Pool } = require('pg');

// All possible database configurations to test
const configs = [
  // Current API configuration
  {
    name: 'Current API Config (artsistem)',
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'artsistem'
  },
  // Alternative configurations where data might be
  {
    name: 'Reporter Artsistem DB',
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'reporter_artsistem'
  },
  {
    name: 'Reporter DB',
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'reporter_db'
  },
  {
    name: 'Default Postgres DB',
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: 'postgres',
    database: 'postgres'
  }
];

// Tables we expect to find with their expected record counts
const expectedTables = {
  'raw_cariler': 36876,
  'raw_satislar': 2116538,
  'raw_alislar': 119596,
  'raw_stoklar': 5311,
  'raw_envanter': 2178
};

async function testDatabaseConfig(config) {
  const pool = new Pool(config);
  
  try {
    console.log(`\n🔍 Testing: ${config.name}`);
    console.log(`   Database: ${config.database}`);
    
    // Test connection
    const client = await pool.connect();
    console.log(`   ✅ Connection successful`);
    
    // List all tables
    const tablesResult = await client.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name LIKE 'raw_%'
      ORDER BY table_name;
    `);
    
    const tables = tablesResult.rows.map(row => row.table_name);
    console.log(`   📋 Raw tables found: ${tables.length > 0 ? tables.join(', ') : 'NONE'}`);
    
    if (tables.length === 0) {
      console.log(`   ❌ No raw_ tables found in ${config.database}`);
      client.release();
      await pool.end();
      return { success: false, reason: 'No raw tables' };
    }
    
    // Check record counts for each table
    let totalRecords = 0;
    const tableCounts = {};
    
    for (const tableName of tables) {
      try {
        const countResult = await client.query(`SELECT COUNT(*) as count FROM ${tableName}`);
        const count = parseInt(countResult.rows[0].count);
        tableCounts[tableName] = count;
        totalRecords += count;
        
        const expected = expectedTables[tableName];
        const status = expected && count === expected ? '✅' : count > 0 ? '⚠️' : '❌';
        console.log(`   ${status} ${tableName}: ${count.toLocaleString()} records ${expected ? `(expected: ${expected.toLocaleString()})` : ''}`);
      } catch (err) {
        console.log(`   ❌ ${tableName}: Error reading table - ${err.message}`);
      }
    }
    
    console.log(`   📊 Total records: ${totalRecords.toLocaleString()}`);
    
    client.release();
    await pool.end();
    
    // Success criteria: Has the expected total records (2.2M+)
    if (totalRecords > 2000000) {
      console.log(`   🎯 SUCCESS! This database contains the production data!`);
      return { 
        success: true, 
        config, 
        tableCounts, 
        totalRecords,
        tables
      };
    } else if (totalRecords > 0) {
      console.log(`   ⚠️  Has some data but not the full dataset`);
      return { success: false, reason: 'Partial data', totalRecords };
    } else {
      console.log(`   ❌ No data found`);
      return { success: false, reason: 'No data' };
    }
    
  } catch (error) {
    console.log(`   ❌ Connection failed: ${error.message}`);
    try {
      await pool.end();
    } catch (e) {
      // Ignore cleanup errors
    }
    return { success: false, reason: error.message };
  }
}

async function main() {
  console.log('🚨 DATA LOADING DIAGNOSTIC SCRIPT');
  console.log('=====================================');
  console.log('');
  console.log('PROBLEM: API endpoints return empty data despite having 2.2M+ records');
  console.log('GOAL: Find which database contains the actual production data');
  console.log('');
  
  let foundDataConfig = null;
  
  for (const config of configs) {
    const result = await testDatabaseConfig(config);
    
    if (result.success) {
      foundDataConfig = result;
      break;
    }
  }
  
  console.log('\n' + '='.repeat(50));
  
  if (foundDataConfig) {
    console.log('🎉 SOLUTION FOUND!');
    console.log('');
    console.log(`✅ Production data is in database: "${foundDataConfig.config.database}"`);
    console.log(`📊 Total records: ${foundDataConfig.totalRecords.toLocaleString()}`);
    console.log('');
    console.log('📋 Table breakdown:');
    Object.entries(foundDataConfig.tableCounts).forEach(([table, count]) => {
      console.log(`   ${table}: ${count.toLocaleString()} records`);
    });
    
    console.log('\n🔧 TO FIX THE ISSUE:');
    console.log('');
    console.log('1. Update your .env.local file:');
    console.log(`   DB_NAME=${foundDataConfig.config.database}`);
    console.log(`   DB_READONLY_NAME=${foundDataConfig.config.database}`);
    console.log('');
    console.log('2. Restart the development server:');
    console.log('   PORT=3001 npm run dev');
    console.log('');
    console.log('3. Test the API:');
    console.log('   curl "http://localhost:3001/api/data/stoklar?page=1&limit=5"');
    console.log('');
    console.log('✅ After this fix, all data tables will load with real production data!');
    
  } else {
    console.log('❌ NO PRODUCTION DATA FOUND');
    console.log('');
    console.log('None of the tested databases contain the expected 2.2M+ records.');
    console.log('');
    console.log('🔍 Next steps:');
    console.log('1. Check if PostgreSQL service is running:');
    console.log('   docker ps | grep postgres');
    console.log('');
    console.log('2. List all databases to find where data was loaded:');
    console.log('   docker exec -it postgres-artsistem psql -U postgres -c "\\l"');
    console.log('');
    console.log('3. Check if data loading scripts completed successfully:');
    console.log('   ls -la *.log');
  }
  
  console.log('\n' + '='.repeat(50));
}

// Handle errors gracefully
process.on('unhandledRejection', (error) => {
  console.error('\n❌ Unexpected error:', error.message);
  process.exit(1);
});

main().catch(console.error);