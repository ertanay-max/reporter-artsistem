/**
 * Phase 5: Cari Transaction Stats Setup
 * Creates optimized transaction statistics table for cari ranking
 */

import { Pool } from 'pg';

// Direct database connection for setup script
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5433'),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'artsistem',
});

async function executeQuery(sql: string, params: any[] = []) {
  try {
    const result = await pool.query(sql, params);
    return { rows: result.rows, rowCount: result.rowCount || 0 };
  } catch (error: any) {
    console.error('Query error:', error.message);
    throw error;
  }
}

async function setupPhase5() {
  console.log('Phase 5: Setting up Cari Transaction Stats...\n');

  try {
    // Step 1: Check if cari_transaction_stats table exists
    console.log('Checking for existing cari_transaction_stats table...');
    const checkTable = await executeQuery(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'cari_transaction_stats'
      )
    `);
    
    if (checkTable.rows[0].exists) {
      console.log('✓ cari_transaction_stats table already exists');
    } else {
      // Step 2: Create cari_transaction_stats table
      console.log('Creating cari_transaction_stats table...');
      await executeQuery(`
        CREATE TABLE IF NOT EXISTS cari_transaction_stats (
          cari_kod VARCHAR(255) PRIMARY KEY,
          cari_unvan VARCHAR(500),
          total_transactions INTEGER DEFAULT 0,
          last_3_months_count INTEGER DEFAULT 0,
          last_6_months_count INTEGER DEFAULT 0,
          last_transaction_date DATE,
          total_sales_amount DECIMAL(15, 2) DEFAULT 0,
          total_purchase_amount DECIMAL(15, 2) DEFAULT 0,
          currency_codes TEXT[], -- Array of currencies used
          last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT cari_kod_unique UNIQUE (cari_kod)
        );
      `);
      console.log('✓ cari_transaction_stats table created');

      // Step 3: Create indexes for performance
      console.log('Creating performance indexes...');
      await executeQuery(`
        CREATE INDEX IF NOT EXISTS idx_cari_stats_total_transactions 
        ON cari_transaction_stats(total_transactions DESC);
      `);
      
      await executeQuery(`
        CREATE INDEX IF NOT EXISTS idx_cari_stats_last_3_months 
        ON cari_transaction_stats(last_3_months_count DESC);
      `);
      
      await executeQuery(`
        CREATE INDEX IF NOT EXISTS idx_cari_stats_unvan_search 
        ON cari_transaction_stats USING gin(to_tsvector('simple', cari_unvan));
      `);
      console.log('✓ Indexes created');

      // Step 4: Populate transaction stats from existing data
      console.log('Populating transaction statistics from existing data...');
      
      // Calculate from sales (satislar)
      console.log('- Analyzing sales transactions...');
      await executeQuery(`
        INSERT INTO cari_transaction_stats (
          cari_kod, 
          cari_unvan,
          total_transactions,
          last_3_months_count,
          last_6_months_count,
          last_transaction_date,
          total_sales_amount,
          currency_codes
        )
        SELECT 
          s.cha_code AS cari_kod,
          MAX(c.cari_unvan) AS cari_unvan,
          COUNT(*) AS total_transactions,
          COUNT(CASE 
            WHEN s.cha_tarihi >= CURRENT_DATE - INTERVAL '3 months' 
            THEN 1 
          END) AS last_3_months_count,
          COUNT(CASE 
            WHEN s.cha_tarihi >= CURRENT_DATE - INTERVAL '6 months' 
            THEN 1 
          END) AS last_6_months_count,
          MAX(s.cha_tarihi) AS last_transaction_date,
          SUM(COALESCE(s.cha_meblag, 0)) AS total_sales_amount,
          ARRAY_AGG(DISTINCT s.cha_d_cinsi) FILTER (WHERE s.cha_d_cinsi IS NOT NULL) AS currency_codes
        FROM raw_satislar s
        LEFT JOIN raw_cariler c ON c.cari_kod = s.cha_code
        WHERE s.cha_code IS NOT NULL
        GROUP BY s.cha_code
        ON CONFLICT (cari_kod) DO UPDATE
        SET 
          total_transactions = EXCLUDED.total_transactions,
          last_3_months_count = EXCLUDED.last_3_months_count,
          last_6_months_count = EXCLUDED.last_6_months_count,
          last_transaction_date = GREATEST(
            cari_transaction_stats.last_transaction_date, 
            EXCLUDED.last_transaction_date
          ),
          total_sales_amount = EXCLUDED.total_sales_amount,
          currency_codes = ARRAY(
            SELECT DISTINCT unnest(
              cari_transaction_stats.currency_codes || EXCLUDED.currency_codes
            )
          ),
          last_updated = CURRENT_TIMESTAMP;
      `);
      
      // Add purchase transactions
      console.log('- Analyzing purchase transactions...');
      await executeQuery(`
        INSERT INTO cari_transaction_stats (
          cari_kod, 
          cari_unvan,
          total_transactions,
          last_3_months_count,
          last_6_months_count,
          last_transaction_date,
          total_purchase_amount,
          currency_codes
        )
        SELECT 
          a.cha_code AS cari_kod,
          MAX(c.cari_unvan) AS cari_unvan,
          COUNT(*) AS total_transactions,
          COUNT(CASE 
            WHEN a.cha_tarihi >= CURRENT_DATE - INTERVAL '3 months' 
            THEN 1 
          END) AS last_3_months_count,
          COUNT(CASE 
            WHEN a.cha_tarihi >= CURRENT_DATE - INTERVAL '6 months' 
            THEN 1 
          END) AS last_6_months_count,
          MAX(a.cha_tarihi) AS last_transaction_date,
          SUM(COALESCE(a.cha_meblag, 0)) AS total_purchase_amount,
          ARRAY_AGG(DISTINCT a.cha_d_cinsi) FILTER (WHERE a.cha_d_cinsi IS NOT NULL) AS currency_codes
        FROM raw_alislar a
        LEFT JOIN raw_cariler c ON c.cari_kod = a.cha_code
        WHERE a.cha_code IS NOT NULL
        GROUP BY a.cha_code
        ON CONFLICT (cari_kod) DO UPDATE
        SET 
          total_transactions = cari_transaction_stats.total_transactions + EXCLUDED.total_transactions,
          last_3_months_count = cari_transaction_stats.last_3_months_count + EXCLUDED.last_3_months_count,
          last_6_months_count = cari_transaction_stats.last_6_months_count + EXCLUDED.last_6_months_count,
          last_transaction_date = GREATEST(
            cari_transaction_stats.last_transaction_date, 
            EXCLUDED.last_transaction_date
          ),
          total_purchase_amount = EXCLUDED.total_purchase_amount,
          currency_codes = ARRAY(
            SELECT DISTINCT unnest(
              cari_transaction_stats.currency_codes || EXCLUDED.currency_codes
            )
          ),
          last_updated = CURRENT_TIMESTAMP;
      `);

      // Add cariler without transactions
      console.log('- Including cariler without transactions...');
      await executeQuery(`
        INSERT INTO cari_transaction_stats (
          cari_kod, 
          cari_unvan,
          total_transactions,
          currency_codes
        )
        SELECT 
          cari_kod,
          cari_unvan,
          0 AS total_transactions,
          ARRAY[cari_doviz_cinsi] AS currency_codes
        FROM raw_cariler
        WHERE cari_kod NOT IN (SELECT cari_kod FROM cari_transaction_stats)
        ON CONFLICT (cari_kod) DO NOTHING;
      `);

      console.log('✓ Transaction statistics populated');
    }

    // Step 5: Display statistics
    console.log('\n📊 Transaction Statistics Summary:');
    const stats = await executeQuery(`
      SELECT 
        COUNT(*) AS total_cariler,
        COUNT(CASE WHEN total_transactions > 0 THEN 1 END) AS active_cariler,
        COUNT(CASE WHEN last_3_months_count > 0 THEN 1 END) AS recent_active,
        MAX(total_transactions) AS max_transactions,
        AVG(total_transactions)::INTEGER AS avg_transactions
      FROM cari_transaction_stats
    `);
    
    const statsRow = stats.rows[0];
    console.log(`  - Total Cariler: ${statsRow.total_cariler}`);
    console.log(`  - Active Cariler: ${statsRow.active_cariler}`);
    console.log(`  - Recently Active (3 months): ${statsRow.recent_active}`);
    console.log(`  - Max Transactions: ${statsRow.max_transactions}`);
    console.log(`  - Avg Transactions: ${statsRow.avg_transactions}`);

    // Step 6: Show top cariler by transactions
    console.log('\n🏆 Top 10 Cariler by Transaction Count:');
    const topCariler = await executeQuery(`
      SELECT 
        cari_kod,
        cari_unvan,
        total_transactions,
        last_3_months_count,
        last_transaction_date
      FROM cari_transaction_stats
      WHERE total_transactions > 0
      ORDER BY total_transactions DESC, last_3_months_count DESC
      LIMIT 10
    `);

    topCariler.rows.forEach((cari, index) => {
      console.log(`  ${index + 1}. ${cari.cari_unvan || cari.cari_kod}`);
      console.log(`     - Total: ${cari.total_transactions} | Recent: ${cari.last_3_months_count} | Last: ${cari.last_transaction_date || 'N/A'}`);
    });

    console.log('\n✅ Phase 5 Setup Complete!');
    console.log('Transaction statistics table is ready for enhanced cari search.');
    
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error('❌ Phase 5 Setup Failed:', error);
    await pool.end();
    process.exit(1);
  }
}

// Run the setup
setupPhase5();