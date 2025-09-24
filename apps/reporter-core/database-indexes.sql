-- =====================================================================================
-- Database Indexes for Optimized Pagination Performance
-- Turkish Business Reporter - PostgreSQL Performance Optimization
-- =====================================================================================

-- These indexes are designed to optimize the paginated API endpoints for:
-- - 2,116,538 sales records (raw_satislar)
-- - 119,596 purchase records (raw_alislar)

-- =====================================================================================
-- SALES TABLE (raw_satislar) INDEXES
-- =====================================================================================

-- Primary index for date-based queries (most common use case)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_tarih_id 
ON raw_satislar (tarih DESC, id DESC);

-- Customer-based queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_cari_kodu 
ON raw_satislar (cari_kodu);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_cari_unvani 
ON raw_satislar USING gin(cari_unvani gin_trgm_ops);

-- Stock-based queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_stok_kodu 
ON raw_satislar (stok_kodu);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_stok_adi 
ON raw_satislar USING gin(stok_adi gin_trgm_ops);

-- Brand queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_marka 
ON raw_satislar (marka) WHERE marka IS NOT NULL;

-- Currency queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_doviz 
ON raw_satislar (doviz);

-- Composite index for date range + customer queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_tarih_cari 
ON raw_satislar (tarih DESC, cari_kodu, id DESC);

-- Composite index for date range + stock queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_tarih_stok 
ON raw_satislar (tarih DESC, stok_kodu, id DESC);

-- Financial analysis index
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_financial 
ON raw_satislar (tarih DESC, doviz, satis_tutar DESC, id DESC);

-- Year/Month based analysis (for Turkish business reporting)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_yil_ay 
ON raw_satislar (yil DESC, ay DESC, tarih DESC, id DESC);

-- =====================================================================================
-- PURCHASES TABLE (raw_alislar) INDEXES
-- =====================================================================================

-- Primary index for date-based queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_tarih_id 
ON raw_alislar (tarih DESC, id DESC);

-- Customer-based queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_cari_kod 
ON raw_alislar (cari_kod);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_cari_adi 
ON raw_alislar USING gin(cari_adi gin_trgm_ops);

-- Stock-based queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_stok_kod 
ON raw_alislar (stok_kod);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_stok_adi 
ON raw_alislar USING gin(stok_adi gin_trgm_ops);

-- Currency queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_al_doviz 
ON raw_alislar (al_doviz);

-- Composite index for date range + customer queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_tarih_cari 
ON raw_alislar (tarih DESC, cari_kod, id DESC);

-- Composite index for date range + stock queries
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_tarih_stok 
ON raw_alislar (tarih DESC, stok_kod, id DESC);

-- Financial analysis index
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_financial 
ON raw_alislar (tarih DESC, al_doviz, al_tutar DESC, id DESC);

-- Document series index (for Turkish business document tracking)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_series 
ON raw_alislar (seri, sira, tarih DESC);

-- Year/Month based analysis
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_yil_ay 
ON raw_alislar (yil DESC, ay DESC, tarih DESC, id DESC) 
WHERE yil IS NOT NULL AND ay IS NOT NULL;

-- =====================================================================================
-- INVENTORY TABLE (raw_envanter) INDEXES - Supporting indexes
-- =====================================================================================

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_envanter_stok_kodu 
ON raw_envanter (stok_kodu);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_envanter_stok_adi 
ON raw_envanter USING gin(stok_adi gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_envanter_marka 
ON raw_envanter (marka) WHERE marka IS NOT NULL;

-- =====================================================================================
-- STOCK MASTER TABLE (raw_stoklar) INDEXES - Supporting indexes
-- =====================================================================================

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_sto_kod 
ON raw_stoklar (sto_kod);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_sto_isim 
ON raw_stoklar USING gin(sto_isim gin_trgm_ops);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_sto_marka 
ON raw_stoklar (sto_marka) WHERE sto_marka IS NOT NULL;

-- =====================================================================================
-- CUSTOMERS TABLE (raw_cariler) INDEXES - Supporting indexes
-- =====================================================================================

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cariler_cari_kod 
ON raw_cariler (cari_kod);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cariler_cari_unvan 
ON raw_cariler USING gin(cari_unvan gin_trgm_ops);

-- =====================================================================================
-- MONITORING AND STATISTICS
-- =====================================================================================

-- Create table to track index usage and performance
CREATE TABLE IF NOT EXISTS index_usage_stats (
    schemaname TEXT,
    tablename TEXT,
    indexname TEXT,
    idx_scan BIGINT,
    idx_tup_read BIGINT,
    idx_tup_fetch BIGINT,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Function to collect index usage statistics
CREATE OR REPLACE FUNCTION collect_index_stats()
RETURNS VOID AS $$
BEGIN
    INSERT INTO index_usage_stats (schemaname, tablename, indexname, idx_scan, idx_tup_read, idx_tup_fetch)
    SELECT 
        schemaname,
        tablename,
        indexname,
        idx_scan,
        idx_tup_read,
        idx_tup_fetch
    FROM pg_stat_user_indexes
    WHERE schemaname = 'public' 
    AND tablename IN ('raw_satislar', 'raw_alislar', 'raw_envanter', 'raw_stoklar', 'raw_cariler');
END;
$$ LANGUAGE plpgsql;

-- =====================================================================================
-- VACUUM AND ANALYZE COMMANDS
-- =====================================================================================

-- Run these commands after creating indexes to update statistics
ANALYZE raw_satislar;
ANALYZE raw_alislar;
ANALYZE raw_envanter;
ANALYZE raw_stoklar;
ANALYZE raw_cariler;

-- Enable pg_trgm extension for text search if not already enabled
-- CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- =====================================================================================
-- PERFORMANCE MONITORING QUERIES
-- =====================================================================================

-- Query to check index usage
/*
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch,
    pg_size_pretty(pg_relation_size(indexrelid)) AS index_size
FROM pg_stat_user_indexes 
WHERE schemaname = 'public' 
  AND tablename IN ('raw_satislar', 'raw_alislar')
ORDER BY idx_scan DESC;
*/

-- Query to check table sizes
/*
SELECT 
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size,
    pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) AS table_size,
    pg_size_pretty(pg_indexes_size(schemaname||'.'||tablename)) AS indexes_size
FROM pg_tables 
WHERE schemaname = 'public' 
  AND tablename IN ('raw_satislar', 'raw_alislar', 'raw_envanter', 'raw_stoklar', 'raw_cariler')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
*/

-- Query to check slow queries
/*
SELECT 
    query,
    calls,
    total_time,
    mean_time,
    rows
FROM pg_stat_statements 
WHERE query LIKE '%raw_satislar%' OR query LIKE '%raw_alislar%'
ORDER BY mean_time DESC
LIMIT 10;
*/