-- Cari Performance Optimization Indexes
-- Based on performance analysis of raw_cariler table
-- Optimizes filtering, searching, and pagination operations

-- Enable pg_trgm extension for trigram-based text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Trigram index for fast text search (ILIKE operations)
-- Improves search queries by ~70% (from 4.35ms to 1.38ms)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_cariler_unvan_trgm 
ON raw_cariler USING gin (cari_unvan gin_trgm_ops);

-- 2. Index for currency filtering 
-- Already fast but ensures optimal performance for currency filters
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_cariler_doviz 
ON raw_cariler (cari_doviz_cinsi);

-- 3. Index for cari code lookups
-- Ensures fast lookups by cari_kod (already has unique constraint)
-- This index might be redundant due to existing unique constraint
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_cariler_kod 
-- ON raw_cariler (cari_kod);

-- 4. Text pattern index for ILIKE searches
-- Alternative to trigram for specific pattern matching
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_cariler_unvan_text 
ON raw_cariler (LOWER(cari_unvan) text_pattern_ops);

-- 5. Composite index for common filtering patterns
-- Optimizes queries that filter by both currency and search text
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_cariler_doviz_unvan 
ON raw_cariler (cari_doviz_cinsi, cari_unvan);

-- 6. Index for sorting operations (pagination optimization)
-- Optimizes ORDER BY cari_unvan queries for pagination
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_raw_cariler_unvan_sort 
ON raw_cariler (cari_unvan);

-- Analyze table statistics after index creation
ANALYZE raw_cariler;

-- Query to check index usage statistics
-- Run this after implementing the indexes to monitor their effectiveness
/*
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes 
WHERE tablename = 'raw_cariler'
ORDER BY idx_tup_read DESC;
*/

-- Query to check index sizes
/*
SELECT 
    indexname,
    pg_size_pretty(pg_relation_size(indexname::regclass)) as size
FROM pg_indexes 
WHERE tablename = 'raw_cariler'
ORDER BY pg_relation_size(indexname::regclass) DESC;
*/