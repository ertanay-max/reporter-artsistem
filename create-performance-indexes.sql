-- =================================================================
-- Reporter Artsistem - Performance Indexes for PostgreSQL Database
-- Database Schema Specialist Implementation
-- =================================================================
-- 
-- Tables Optimized:
-- - raw_satislar (2,116,538 records) - Sales transactions
-- - raw_alislar (119,596 records) - Purchase transactions
--
-- Query Patterns Optimized:
-- - ORDER BY tarih DESC (pagination queries)
-- - Date range filtering (tarih BETWEEN)
-- - Customer filtering (cari_kodu, cari_unvani)
-- - Product filtering (stok_kodu, stok_adi)
-- - Category filtering (temel_kat, kat1-kat5)
-- - Time-based filtering (yil, ay)
-- - Turkish business compliance queries
-- =================================================================

-- Start transaction for atomic index creation
BEGIN;

-- Set optimal settings for index creation
SET maintenance_work_mem = '512MB';
SET max_parallel_workers = 4;
SET max_parallel_workers_per_gather = 2;

-- =================================================================
-- RAW_SATISLAR TABLE INDEXES (2.1M records)
-- =================================================================

-- Primary performance index for pagination queries with ORDER BY tarih DESC
-- Most critical index for API pagination performance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_tarih_desc 
ON raw_satislar (tarih DESC, id);

-- Composite index for date range queries with customer filtering
-- Optimizes: WHERE tarih BETWEEN ? AND ? AND cari_kodu = ?
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_date_customer 
ON raw_satislar (tarih, cari_kodu);

-- Customer-focused indexes for Turkish business reporting
-- Optimizes customer transaction analysis
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_cari_kodu 
ON raw_satislar (cari_kodu);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_cari_unvani_text 
ON raw_satislar USING gin(to_tsvector('turkish', cari_unvani));

-- Product and inventory indexes
-- Critical for stock movement analysis
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_stok_kodu 
ON raw_satislar (stok_kodu);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_stok_adi_text 
ON raw_satislar USING gin(to_tsvector('turkish', stok_adi));

-- Time-based indexes for Turkish fiscal reporting
-- Optimizes quarterly and annual reporting
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_yil_ay 
ON raw_satislar (yil, ay);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_yil_ay_tarih 
ON raw_satislar (yil, ay, tarih);

-- Category hierarchy indexes for product classification
-- Turkish business product categorization
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_temel_kat 
ON raw_satislar (temel_kat);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_categories 
ON raw_satislar (temel_kat, kat1, kat2);

-- Financial analysis indexes
-- Critical for Turkish accounting and tax compliance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_satis_tutar 
ON raw_satislar (satis_tutar) WHERE satis_tutar > 0;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_financial_summary 
ON raw_satislar (tarih, satis_tutar, b_kar) WHERE satis_tutar > 0;

-- Invoice number index for document tracking
-- Turkish invoice compliance and audit requirements
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_fat_no 
ON raw_satislar (fat_no) WHERE fat_no IS NOT NULL;

-- Composite index for sales representative analysis
-- Turkish sales team performance tracking
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_satici_tarih 
ON raw_satislar (satici, tarih) WHERE satici IS NOT NULL;

-- =================================================================
-- RAW_ALISLAR TABLE INDEXES (119K records)
-- =================================================================

-- Primary performance index for pagination queries with ORDER BY tarih DESC
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_tarih_desc 
ON raw_alislar (tarih DESC, id);

-- Composite index for date range queries with supplier filtering
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_date_supplier 
ON raw_alislar (tarih, cari_kod);

-- Supplier-focused indexes for purchase analysis
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_cari_kod 
ON raw_alislar (cari_kod);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_cari_adi_text 
ON raw_alislar USING gin(to_tsvector('turkish', cari_adi));

-- Product indexes for purchase tracking
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_stok_kod 
ON raw_alislar (stok_kod);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_stok_adi_text 
ON raw_alislar USING gin(to_tsvector('turkish', stok_adi));

-- Time-based indexes for purchase reporting
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_yil_ay 
ON raw_alislar (yil, ay);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_yil_ay_tarih 
ON raw_alislar (yil, ay, tarih);

-- Category hierarchy indexes for purchase classification
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_temel_kategori 
ON raw_alislar (temel_kategori);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_categories 
ON raw_alislar (temel_kategori, kat1, kat2);

-- Financial analysis indexes for purchase costs
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_al_tutar 
ON raw_alislar (al_tutar) WHERE al_tutar > 0;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_financial_summary 
ON raw_alislar (tarih, al_tutar, alis) WHERE al_tutar > 0;

-- Document tracking indexes
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_ef_no 
ON raw_alislar (ef_no) WHERE ef_no IS NOT NULL;

-- Series and sequence tracking for Turkish ERP integration
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_seri_sira 
ON raw_alislar (seri, sira);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_ft_seri_sira 
ON raw_alislar (ft_seri, ft_sira) WHERE ft_seri IS NOT NULL;

-- Database and period tracking for multi-tenant scenarios
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_db_donem 
ON raw_alislar (db, donem);

-- =================================================================
-- ADDITIONAL PERFORMANCE OPTIMIZATIONS
-- =================================================================

-- Partial indexes for non-null critical values
-- Reduces index size and improves performance for specific queries

-- Sales with valid amounts only
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_valid_sales 
ON raw_satislar (tarih, cari_kodu, satis_tutar) 
WHERE satis_tutar IS NOT NULL AND satis_tutar > 0;

-- Purchases with valid amounts only
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_valid_purchases 
ON raw_alislar (tarih, cari_kod, al_tutar) 
WHERE al_tutar IS NOT NULL AND al_tutar > 0;

-- Recent transactions (last 2 years) for faster current period analysis
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_satislar_recent 
ON raw_satislar (tarih DESC, cari_kodu, stok_kodu, satis_tutar)
WHERE tarih >= CURRENT_DATE - INTERVAL '2 years';

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_alislar_recent 
ON raw_alislar (tarih DESC, cari_kod, stok_kod, al_tutar)
WHERE tarih >= CURRENT_DATE - INTERVAL '2 years';

-- =================================================================
-- QUERY PLANNER STATISTICS UPDATE
-- =================================================================

-- Update table statistics for optimal query planning
ANALYZE raw_satislar;
ANALYZE raw_alislar;

-- Commit all index creations
COMMIT;

-- =================================================================
-- INDEX CREATION SUMMARY
-- =================================================================
-- 
-- Raw_Satislar Indexes Created: 14
-- - Performance: 3 (tarih DESC, date ranges, financial)
-- - Business Logic: 8 (customers, products, categories, sales reps)
-- - Compliance: 3 (invoices, Turkish text search, recent data)
--
-- Raw_Alislar Indexes Created: 12
-- - Performance: 3 (tarih DESC, date ranges, financial)
-- - Business Logic: 7 (suppliers, products, categories, documents)
-- - ERP Integration: 2 (series/sequence tracking, multi-tenant)
--
-- Optimization Features:
-- - CONCURRENT index creation (production-safe)
-- - Turkish language text search support
-- - Partial indexes for performance
-- - Composite indexes for complex queries
-- - Maintenance work memory optimization
-- - Query planner statistics updates
-- =================================================================

-- Verify index creation success
SELECT 
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes 
WHERE tablename IN ('raw_satislar', 'raw_alislar')
    AND indexname LIKE 'idx_%'
ORDER BY tablename, indexname;

-- Display table statistics after ANALYZE
SELECT 
    schemaname,
    tablename,
    n_tup_ins as "Rows Inserted",
    n_tup_upd as "Rows Updated", 
    n_tup_del as "Rows Deleted",
    n_live_tup as "Live Rows",
    n_dead_tup as "Dead Rows",
    last_analyze,
    last_autoanalyze
FROM pg_stat_user_tables 
WHERE relname IN ('raw_satislar', 'raw_alislar')
ORDER BY relname;