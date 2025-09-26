-- Test Script for Database Sync Fixes
-- This script validates the fixes applied to the sync system

-- ============================================================================
-- 1. TEST SAFE TABLE REPLACEMENT FUNCTION
-- ============================================================================

-- Test 1: Verify function exists and basic functionality
SELECT 'Testing safe_table_replacement function...' as test_phase;

-- Create a test table
CREATE TABLE IF NOT EXISTS test_table_original (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50),
    value INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert test data
INSERT INTO test_table_original (name, value) VALUES 
    ('test1', 100),
    ('test2', 200),
    ('test3', 300);

-- Create a temp table with new data
CREATE TABLE test_temp_table (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50),
    value INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO test_temp_table (name, value) VALUES 
    ('new1', 101),
    ('new2', 201),
    ('new3', 301);

-- Test the safe replacement
SELECT 'Before replacement - original table count:' as status, COUNT(*) FROM test_table_original;

-- Execute safe replacement
SELECT safe_table_replacement('test_table_original', 'test_temp_table', 'FULL_REPLACE') as replacement_success;

-- Verify replacement worked
SELECT 'After replacement - new table count:' as status, COUNT(*) FROM test_table_original;
SELECT 'Sample data after replacement:', name, value FROM test_table_original LIMIT 2;

-- Check if backup was created
SELECT 'Backup tables created:' as status, COUNT(*) as backup_count
FROM pg_tables 
WHERE tablename LIKE 'test_table_original_backup_%';

-- ============================================================================
-- 2. TEST DATE VALIDATION FUNCTION
-- ============================================================================

SELECT 'Testing date validation function...' as test_phase;

-- Test valid Turkish date format
SELECT 'Valid Turkish date:' as test_type, validate_date_parameter('01.01.2024') as result;

-- Test valid ISO date format
SELECT 'Valid ISO date:' as test_type, validate_date_parameter('2024-01-01') as result;

-- Test invalid date format (should fail)
DO $$
BEGIN
    BEGIN
        PERFORM validate_date_parameter('invalid-date');
        RAISE NOTICE 'ERROR: Invalid date was accepted!';
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'SUCCESS: Invalid date properly rejected: %', SQLERRM;
    END;
END $$;

-- Test date out of range (should fail)
DO $$
BEGIN
    BEGIN
        PERFORM validate_date_parameter('01.01.2010');
        RAISE NOTICE 'ERROR: Out of range date was accepted!';
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'SUCCESS: Out of range date properly rejected: %', SQLERRM;
    END;
END $$;

-- ============================================================================
-- 3. TEST COLUMN MAPPING VALIDATION
-- ============================================================================

SELECT 'Testing column structure validation...' as test_phase;

-- Check raw_envanter table structure
SELECT 'raw_envanter columns:' as test_type, 
       COUNT(*) as column_count,
       STRING_AGG(column_name, ', ' ORDER BY ordinal_position) as columns
FROM information_schema.columns 
WHERE table_name = 'raw_envanter' 
AND column_name NOT IN ('id', 'created_at');

-- Verify stok_kodu column exists (not stoK_KODU)
SELECT 'stok_kodu column exists:' as test_type,
       CASE WHEN EXISTS (
           SELECT 1 FROM information_schema.columns 
           WHERE table_name = 'raw_envanter' AND column_name = 'stok_kodu'
       ) THEN 'YES' ELSE 'NO' END as result;

SELECT 'stoK_KODU column exists (should be NO):' as test_type,
       CASE WHEN EXISTS (
           SELECT 1 FROM information_schema.columns 
           WHERE table_name = 'raw_envanter' AND column_name = 'stoK_KODU'
       ) THEN 'YES' ELSE 'NO' END as result;

-- ============================================================================
-- 4. TEST ERROR LOGGING FUNCTIONALITY
-- ============================================================================

SELECT 'Testing error logging...' as test_phase;

-- Test error logging function
SELECT log_sync_error(
    'test_session_123',
    'test_table',
    'test_operation',
    'test error message',
    '{"test": "details"}'::jsonb
);

-- Verify error was logged
SELECT 'Error log entry created:' as test_type,
       session_id, table_name, operation, error_message
FROM sync_error_log 
WHERE session_id = 'test_session_123'
ORDER BY created_at DESC 
LIMIT 1;

-- ============================================================================
-- 5. TEST EXISTING TABLE INDEXES
-- ============================================================================

SELECT 'Testing existing table indexes...' as test_phase;

-- Check raw_stoklar indexes
SELECT 'raw_stoklar indexes:' as table_name, 
       COUNT(*) as index_count,
       STRING_AGG(indexname, ', ' ORDER BY indexname) as indexes
FROM pg_indexes 
WHERE tablename = 'raw_stoklar';

-- Check raw_cariler indexes
SELECT 'raw_cariler indexes:' as table_name, 
       COUNT(*) as index_count,
       STRING_AGG(indexname, ', ' ORDER BY indexname) as indexes
FROM pg_indexes 
WHERE tablename = 'raw_cariler';

-- Check raw_envanter indexes
SELECT 'raw_envanter indexes:' as table_name, 
       COUNT(*) as index_count,
       STRING_AGG(indexname, ', ' ORDER BY indexname) as indexes
FROM pg_indexes 
WHERE tablename = 'raw_envanter';

-- ============================================================================
-- 6. TEST DATA INTEGRITY CHECKS
-- ============================================================================

SELECT 'Testing data integrity...' as test_phase;

-- Check for duplicate sto_kod in raw_stoklar (should be 0 due to unique constraint)
SELECT 'raw_stoklar duplicate sto_kod count (should be 0):' as test_type,
       COUNT(*) - COUNT(DISTINCT sto_kod) as duplicate_count
FROM raw_stoklar;

-- Check for duplicate cari_kod in raw_cariler (should be 0 due to unique constraint)
SELECT 'raw_cariler duplicate cari_kod count (should be 0):' as test_type,
       COUNT(*) - COUNT(DISTINCT cari_kod) as duplicate_count
FROM raw_cariler;

-- Check for null stok_kodu in raw_envanter
SELECT 'raw_envanter null stok_kodu count:' as test_type,
       COUNT(*) as null_count
FROM raw_envanter 
WHERE stok_kodu IS NULL;

-- ============================================================================
-- 7. PERFORMANCE TEST
-- ============================================================================

SELECT 'Testing query performance with indexes...' as test_phase;

-- Test query performance on indexed columns
EXPLAIN (ANALYZE, BUFFERS) 
SELECT COUNT(*) FROM raw_stoklar WHERE sto_kod = 'NP110RUJ0030';

EXPLAIN (ANALYZE, BUFFERS) 
SELECT COUNT(*) FROM raw_cariler WHERE cari_kod LIKE 'A%';

EXPLAIN (ANALYZE, BUFFERS) 
SELECT COUNT(*) FROM raw_envanter WHERE stok_kodu = 'NP110RUJ0030';

-- ============================================================================
-- 8. CLEANUP TEST DATA
-- ============================================================================

SELECT 'Cleaning up test data...' as test_phase;

-- Clean up test tables
DROP TABLE IF EXISTS test_table_original CASCADE;

-- Clean up test backup tables
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'test_table_original_backup_%'
    LOOP
        EXECUTE format('DROP TABLE IF EXISTS %I', rec.tablename);
        RAISE NOTICE 'Cleaned up test backup table: %', rec.tablename;
    END LOOP;
END $$;

-- Clean up test error log entries
DELETE FROM sync_error_log WHERE session_id = 'test_session_123';

-- ============================================================================
-- 9. FINAL STATUS REPORT
-- ============================================================================

SELECT 'SYNC FIXES VALIDATION COMPLETED' as status, NOW() as timestamp;

SELECT 'Summary of available functions:' as report_section;
SELECT routine_name, routine_type 
FROM information_schema.routines 
WHERE routine_name IN (
    'safe_table_replacement',
    'validate_date_parameter',
    'log_sync_error'
)
ORDER BY routine_name;

SELECT 'Summary of critical tables:' as report_section;
SELECT 
    tablename,
    schemaname,
    (SELECT COUNT(*) FROM pg_indexes WHERE tablename = t.tablename) as index_count
FROM pg_tables t
WHERE tablename IN ('raw_stoklar', 'raw_cariler', 'raw_envanter', 'raw_satislar', 'raw_alislar')
ORDER BY tablename;

SELECT 'Test completed successfully!' as final_status;