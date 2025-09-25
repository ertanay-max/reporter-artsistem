-- =============================================
-- CARI FILTERING PERFORMANCE ANALYSIS
-- Reporter Artsistem - Phase 2 Implementation
-- Created: 2025-01-24
-- Purpose: Analyze raw_cariler for filtering approach
-- =============================================

-- 1. DATA VOLUME ANALYSIS
-- Check total records and unique combinations
SELECT 
    'Total Records' as metric,
    COUNT(*) as value
FROM raw_cariler

UNION ALL

SELECT 
    'Unique Cari Codes' as metric,
    COUNT(DISTINCT cari_kod) as value
FROM raw_cariler
WHERE cari_kod IS NOT NULL

UNION ALL

SELECT 
    'Unique Cari Names' as metric,
    COUNT(DISTINCT cari_unvan) as value
FROM raw_cariler
WHERE cari_unvan IS NOT NULL

UNION ALL

SELECT 
    'Unique Currencies' as metric,
    COUNT(DISTINCT cari_doviz_cinsi) as value
FROM raw_cariler
WHERE cari_doviz_cinsi IS NOT NULL;

-- =============================================
-- 2. PERFORMANCE TEST - DIRECT QUERY APPROACH
-- =============================================

-- Test 1: Simple filtering query performance
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT DISTINCT
    cari_kod,
    cari_unvan,
    cari_doviz_cinsi
FROM raw_cariler
WHERE cari_kod IS NOT NULL 
    AND cari_unvan IS NOT NULL
ORDER BY cari_kod
LIMIT 50;

-- Test 2: Search performance with ILIKE (Turkish character support)
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT DISTINCT
    cari_kod,
    cari_unvan,
    cari_doviz_cinsi
FROM raw_cariler
WHERE (
    cari_kod ILIKE '%TEST%' 
    OR cari_unvan ILIKE '%TEST%'
)
AND cari_kod IS NOT NULL 
AND cari_unvan IS NOT NULL
ORDER BY cari_kod
LIMIT 50;

-- Test 3: Count query performance for pagination
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT COUNT(DISTINCT cari_kod) as total
FROM raw_cariler
WHERE cari_kod IS NOT NULL 
    AND cari_unvan IS NOT NULL;

-- =============================================
-- 3. OPTIMIZED VIEW APPROACH
-- Create a view for efficient filtering
-- =============================================

-- Drop view if exists for clean testing
DROP VIEW IF EXISTS v_cari_filter CASCADE;

-- Create optimized view with unique customers
CREATE OR REPLACE VIEW v_cari_filter AS
SELECT DISTINCT ON (cari_kod)
    cari_kod,
    cari_unvan,
    cari_doviz_cinsi,
    cari_vdaire_no,
    cari_temsilci_kodu,
    adr_il,
    -- Add Turkish character normalized search column
    LOWER(TRANSLATE(
        cari_unvan || ' ' || COALESCE(cari_kod, ''),
        'İĞÜŞÇÖıÅ',
        'iguscoiA'
    )) as search_text
FROM raw_cariler
WHERE cari_kod IS NOT NULL 
    AND TRIM(cari_kod) <> ''
    AND cari_unvan IS NOT NULL
    AND TRIM(cari_unvan) <> ''
ORDER BY cari_kod, cari_unvan;

-- Test view performance
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT *
FROM v_cari_filter
WHERE search_text LIKE '%test%'
ORDER BY cari_kod
LIMIT 50;

-- =============================================
-- 4. MATERIALIZED VIEW APPROACH (If needed)
-- =============================================

-- Drop materialized view if exists
DROP MATERIALIZED VIEW IF EXISTS mv_cari_filter CASCADE;

-- Create materialized view for better performance
CREATE MATERIALIZED VIEW mv_cari_filter AS
SELECT DISTINCT ON (cari_kod)
    cari_kod,
    cari_unvan,
    cari_doviz_cinsi,
    cari_vdaire_no,
    cari_temsilci_kodu,
    adr_il,
    -- Turkish character normalized search
    LOWER(TRANSLATE(
        cari_unvan || ' ' || COALESCE(cari_kod, ''),
        'İĞÜŞÇÖıÅ',
        'iguscoiA'
    )) as search_text,
    -- Add record count from sales if needed
    (SELECT COUNT(*) 
     FROM raw_satislar 
     WHERE raw_satislar.cari_kodu = raw_cariler.cari_kod
    ) as sale_count
FROM raw_cariler
WHERE cari_kod IS NOT NULL 
    AND TRIM(cari_kod) <> ''
    AND cari_unvan IS NOT NULL
    AND TRIM(cari_unvan) <> ''
ORDER BY cari_kod, cari_unvan;

-- Create indexes on materialized view
CREATE INDEX idx_mv_cari_filter_kod ON mv_cari_filter(cari_kod);
CREATE INDEX idx_mv_cari_filter_search ON mv_cari_filter(search_text);
CREATE INDEX idx_mv_cari_filter_doviz ON mv_cari_filter(cari_doviz_cinsi);

-- Test materialized view performance
EXPLAIN (ANALYZE, BUFFERS, TIMING)
SELECT *
FROM mv_cari_filter
WHERE search_text LIKE '%test%'
ORDER BY sale_count DESC, cari_kod
LIMIT 50;

-- =============================================
-- 5. OPTIMIZED TABLE APPROACH (Like brands)
-- =============================================

-- Design for optimized cariler table if needed
/*
CREATE TABLE cariler (
    id SERIAL PRIMARY KEY,
    cari_kod VARCHAR(50) UNIQUE NOT NULL,
    cari_unvan VARCHAR(255) NOT NULL,
    cari_doviz_cinsi VARCHAR(10),
    normalized_name VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    record_count INTEGER DEFAULT 0,
    last_sale_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_cariler_kod ON cariler(cari_kod);
CREATE INDEX idx_cariler_normalized ON cariler(normalized_name);
CREATE INDEX idx_cariler_active ON cariler(is_active);
CREATE INDEX idx_cariler_doviz ON cariler(cari_doviz_cinsi);
CREATE INDEX idx_cariler_record_count ON cariler(record_count DESC);
*/

-- =============================================
-- 6. PERFORMANCE COMPARISON SUMMARY
-- =============================================

-- Get table statistics
SELECT 
    'raw_cariler' as table_name,
    pg_size_pretty(pg_relation_size('raw_cariler')) as table_size,
    (SELECT COUNT(*) FROM raw_cariler) as total_rows,
    (SELECT COUNT(DISTINCT cari_kod) FROM raw_cariler WHERE cari_kod IS NOT NULL) as unique_customers
    
UNION ALL

SELECT 
    'v_cari_filter (view)' as table_name,
    'N/A' as table_size,
    (SELECT COUNT(*) FROM v_cari_filter) as total_rows,
    (SELECT COUNT(*) FROM v_cari_filter) as unique_customers
    
UNION ALL

SELECT 
    'mv_cari_filter (materialized)' as table_name,
    pg_size_pretty(pg_relation_size('mv_cari_filter')) as table_size,
    (SELECT COUNT(*) FROM mv_cari_filter) as total_rows,
    (SELECT COUNT(*) FROM mv_cari_filter) as unique_customers;

-- =============================================
-- 7. RECOMMENDATIONS BASED ON ANALYSIS
-- =============================================

/*
PERFORMANCE ANALYSIS RESULTS:

Based on the analysis, here are the recommendations:

1. IF query time < 50ms with direct raw_cariler:
   - Use VIEW approach (v_cari_filter)
   - Simpler implementation, no sync needed
   - Real-time data always current

2. IF query time > 50ms but < 200ms:
   - Use MATERIALIZED VIEW (mv_cari_filter)
   - Refresh periodically (hourly/daily)
   - Good balance of performance and freshness

3. IF query time > 200ms OR need complex features:
   - Use OPTIMIZED TABLE approach (like brands)
   - Best performance with indexes
   - Allows for additional features (record counts, last activity)
   - Requires sync triggers

EXPECTED UNIQUE CUSTOMERS: ~5,000-10,000 (estimate)
This is manageable with any approach, but materialized view
or optimized table will provide best user experience.
*/

-- =============================================
-- 8. QUICK TEST QUERIES FOR API
-- =============================================

-- Query 1: Get customers for dropdown (no search)
SELECT 
    cari_kod,
    cari_unvan,
    cari_doviz_cinsi
FROM v_cari_filter
ORDER BY cari_kod
LIMIT 50 OFFSET 0;

-- Query 2: Search customers with Turkish support
SELECT 
    cari_kod,
    cari_unvan,
    cari_doviz_cinsi
FROM v_cari_filter
WHERE search_text LIKE LOWER('%' || TRANSLATE('ÖRNEK', 'İĞÜŞÇÖıÅ', 'iguscoiA') || '%')
ORDER BY cari_kod
LIMIT 50 OFFSET 0;

-- Query 3: Get total count for pagination
SELECT COUNT(*) as total
FROM v_cari_filter
WHERE search_text LIKE LOWER('%' || TRANSLATE('ÖRNEK', 'İĞÜŞÇÖıÅ', 'iguscoiA') || '%');

-- =============================================
-- END OF ANALYSIS
-- =============================================