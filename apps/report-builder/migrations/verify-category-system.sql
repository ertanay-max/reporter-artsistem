-- ============================================================================
-- Category Filtering System - Verification and Monitoring Script
-- ============================================================================
-- Purpose: Verify the health and performance of the category filtering system
-- Run this script regularly to ensure system integrity
-- ============================================================================

\echo 'Category Filtering System Verification Report'
\echo '=============================================='

-- System Overview
\echo ''
\echo '1. SYSTEM OVERVIEW'
\echo '------------------'

SELECT 
    'Total Categories' as metric,
    COUNT(*) as value,
    'Records in categories table' as description
FROM categories

UNION ALL

SELECT 
    'Hierarchy Entries' as metric,
    COUNT(*) as value,
    'Records in category_hierarchy table' as description
FROM category_hierarchy

UNION ALL

SELECT 
    'Level 1 Categories' as metric,
    COUNT(*) as value,
    'Top-level categories' as description
FROM category_hierarchy WHERE level = 1

UNION ALL

SELECT 
    'Level 2 Categories' as metric,
    COUNT(*) as value,
    'Second-level categories' as description
FROM category_hierarchy WHERE level = 2

UNION ALL

SELECT 
    'Level 3 Categories' as metric,
    COUNT(*) as value,
    'Third-level categories' as description
FROM category_hierarchy WHERE level = 3;

-- Data Quality Checks
\echo ''
\echo '2. DATA QUALITY CHECKS'
\echo '----------------------'

SELECT 
    'Sync Quality' as check_name,
    CASE 
        WHEN source_count - target_count <= 100 THEN 'PASS'
        ELSE 'FAIL'
    END as status,
    source_count,
    target_count,
    source_count - target_count as difference
FROM (
    SELECT 
        (SELECT COUNT(*) FROM raw_stoklar WHERE sto_kod IS NOT NULL AND sto_kat1_adi IS NOT NULL AND LENGTH(TRIM(sto_kat1_adi)) > 0) as source_count,
        (SELECT COUNT(*) FROM categories) as target_count
) counts

UNION ALL

SELECT 
    'Hierarchy Integrity' as check_name,
    CASE 
        WHEN orphaned_count = 0 THEN 'PASS'
        ELSE 'FAIL'
    END as status,
    NULL::bigint as source_count,
    orphaned_count as target_count,
    NULL::bigint as difference
FROM (
    SELECT COUNT(*) as orphaned_count
    FROM category_hierarchy 
    WHERE level > 1 AND parent_id IS NULL
) orphan_check

UNION ALL

SELECT 
    'Unique Constraints' as check_name,
    CASE 
        WHEN duplicate_count = 0 THEN 'PASS'
        ELSE 'FAIL'
    END as status,
    NULL::bigint as source_count,
    duplicate_count as target_count,
    NULL::bigint as difference
FROM (
    SELECT COUNT(*) as duplicate_count
    FROM (
        SELECT sto_kod, COUNT(*) 
        FROM categories 
        GROUP BY sto_kod 
        HAVING COUNT(*) > 1
    ) duplicates
) duplicate_check;

-- Performance Test
\echo ''
\echo '3. PERFORMANCE TESTS'
\echo '--------------------'

-- Test category filtering performance
\echo 'Testing category filtering performance...'
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT COUNT(*) 
FROM categories 
WHERE kategori_1 = 'Bilgisayar Parçaları';

\echo ''
\echo 'Testing multi-level category filtering performance...'
EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
SELECT COUNT(*) 
FROM categories 
WHERE kategori_1 = 'Bilgisayar Parçaları' 
  AND kategori_2 IS NOT NULL;

-- Real-time Sync Test
\echo ''
\echo '4. REAL-TIME SYNC TEST'
\echo '----------------------'

-- Insert test record (check if it already exists first)
DELETE FROM raw_stoklar WHERE sto_kod = 'VERIFY_TEST';
INSERT INTO raw_stoklar (sto_kod, sto_isim, sto_marka, sto_kat1_adi, sto_kat2_adi, sto_kat3_adi) 
VALUES ('VERIFY_TEST', 'Verification Test Product', 'Test Brand', 'Test Category', 'Test Subcategory', 'Test Subsubcategory');

-- Check sync result
SELECT 
    'Real-time Sync' as test_name,
    CASE 
        WHEN COUNT(*) = 1 THEN 'PASS'
        ELSE 'FAIL'
    END as status,
    COUNT(*) as records_synced
FROM categories 
WHERE sto_kod = 'VERIFY_TEST';

-- Clean up test record
DELETE FROM raw_stoklar WHERE sto_kod = 'VERIFY_TEST';

-- Verify cleanup
SELECT 
    'Sync Cleanup' as test_name,
    CASE 
        WHEN COUNT(*) = 0 THEN 'PASS'
        ELSE 'FAIL'
    END as status,
    COUNT(*) as remaining_records
FROM categories 
WHERE sto_kod = 'VERIFY_TEST';

-- Category Distribution
\echo ''
\echo '5. CATEGORY DISTRIBUTION'
\echo '------------------------'

SELECT 
    'Top Level 1 Categories' as report,
    kategori_1,
    COUNT(*) as product_count,
    ROUND((COUNT(*) * 100.0 / (SELECT COUNT(*) FROM categories)), 2) as percentage
FROM categories
GROUP BY kategori_1
ORDER BY COUNT(*) DESC
LIMIT 10;

-- Index Usage Statistics
\echo ''
\echo '6. INDEX USAGE STATISTICS'
\echo '-------------------------'

SELECT 
    schemaname,
    relname as tablename,
    indexrelname as indexname,
    idx_scan as times_used,
    idx_tup_read as tuples_read,
    idx_tup_fetch as tuples_fetched
FROM pg_stat_user_indexes 
WHERE relname IN ('categories', 'category_hierarchy')
ORDER BY idx_scan DESC;

-- Recent Activity
\echo ''
\echo '7. RECENT ACTIVITY'
\echo '------------------'

SELECT 
    'Recent Categories' as activity_type,
    COUNT(*) as count,
    'Categories created in last 24 hours' as description
FROM categories 
WHERE created_at > NOW() - INTERVAL '24 hours'

UNION ALL

SELECT 
    'Recent Updates' as activity_type,
    COUNT(*) as count,
    'Categories updated in last 24 hours' as description
FROM categories 
WHERE updated_at > NOW() - INTERVAL '24 hours' 
  AND updated_at > created_at;

\echo ''
\echo 'Verification Complete!'
\echo '====================='