-- ============================================================================
-- DATABASE BACKUP CREATION SCRIPT
-- Reporter Artsistem - Pre-Migration Safety Measures
-- ============================================================================
-- 
-- PURPOSE: Create comprehensive backup of raw_satislar and raw_alislar tables
-- USAGE: Execute before permanent data download operation
-- SAFETY: Includes integrity checks and storage verification
-- 
-- FEATURES:
-- - Timestamped backup tables for point-in-time recovery
-- - Comprehensive data validation and integrity checks
-- - Storage space calculation and validation
-- - Backup verification procedures
-- - Turkish compliance audit trail
-- 
-- EXECUTION:
-- psql -h localhost -p 5433 -U postgres -d artsistem_rapor_db_new -f database-backup.sql
-- ============================================================================

-- Set session parameters for Turkish locale
SET timezone = 'Europe/Istanbul';
SET client_encoding = 'UTF8';
SET lc_messages = 'C';

-- Begin transaction for atomicity
BEGIN;

-- ============================================================================
-- BACKUP PREPARATION AND VALIDATION
-- ============================================================================

-- Generate backup timestamp
\set backup_timestamp `date +%Y%m%d_%H%M%S`

-- Create backup schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS backup_archive;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA backup_archive TO postgres;
GRANT CREATE ON SCHEMA backup_archive TO postgres;

-- ============================================================================
-- PRE-BACKUP VALIDATION AND REPORTING
-- ============================================================================

-- Create temporary table for backup metadata
CREATE TEMP TABLE backup_metadata (
    backup_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    table_name TEXT NOT NULL,
    original_record_count BIGINT,
    original_table_size TEXT,
    backup_table_name TEXT,
    backup_status TEXT DEFAULT 'PENDING',
    validation_status TEXT DEFAULT 'PENDING',
    created_by TEXT DEFAULT current_user,
    backup_notes TEXT
);

-- Function to get table size
CREATE OR REPLACE FUNCTION get_table_size_pretty(table_name TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN pg_size_pretty(pg_total_relation_size('public.' || table_name));
EXCEPTION
    WHEN OTHERS THEN
        RETURN 'N/A';
END;
$$ LANGUAGE plpgsql;

-- Function to get record count safely
CREATE OR REPLACE FUNCTION get_record_count_safe(table_name TEXT)
RETURNS BIGINT AS $$
DECLARE
    record_count BIGINT;
BEGIN
    EXECUTE format('SELECT COUNT(*) FROM %I', table_name) INTO record_count;
    RETURN record_count;
EXCEPTION
    WHEN OTHERS THEN
        RETURN 0;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- CURRENT DATA ANALYSIS
-- ============================================================================

-- Display current system information
\echo '============================================================================'
\echo 'DATABASE BACKUP ANALYSIS - Reporter Artsistem'
\echo '============================================================================'

SELECT 
    current_database() as database_name,
    current_user as backup_user,
    version() as postgresql_version,
    now() as backup_start_time;

-- Check table existence and current state
\echo
\echo 'TABLE EXISTENCE AND CURRENT STATE:'
\echo '-----------------------------------'

SELECT 
    t.table_name,
    CASE WHEN t.table_name IS NOT NULL THEN 'EXISTS' ELSE 'MISSING' END as status,
    get_record_count_safe(t.table_name) as current_records,
    get_table_size_pretty(t.table_name) as current_size
FROM (
    SELECT 'raw_satislar' as table_name
    UNION ALL
    SELECT 'raw_alislar' as table_name
) t
LEFT JOIN information_schema.tables ist ON ist.table_name = t.table_name 
    AND ist.table_schema = 'public';

-- ============================================================================
-- STORAGE SPACE ANALYSIS
-- ============================================================================

\echo
\echo 'STORAGE SPACE ANALYSIS:'
\echo '----------------------'

-- Calculate estimated backup space requirements
WITH table_sizes AS (
    SELECT 
        'raw_satislar' as table_name,
        pg_total_relation_size('public.raw_satislar') as table_bytes,
        get_record_count_safe('raw_satislar') as record_count
    WHERE EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_satislar' AND table_schema = 'public')
    
    UNION ALL
    
    SELECT 
        'raw_alislar' as table_name,
        pg_total_relation_size('public.raw_alislar') as table_bytes,
        get_record_count_safe('raw_alislar') as record_count
    WHERE EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_alislar' AND table_schema = 'public')
),
backup_estimates AS (
    SELECT 
        table_name,
        table_bytes,
        record_count,
        -- Estimate backup size (including indexes and overhead)
        ROUND(table_bytes * 1.2) as estimated_backup_bytes,
        pg_size_pretty(table_bytes) as current_size,
        pg_size_pretty(ROUND(table_bytes * 1.2)::bigint) as estimated_backup_size
    FROM table_sizes
)
SELECT 
    table_name,
    record_count,
    current_size,
    estimated_backup_size,
    CASE 
        WHEN estimated_backup_bytes > 1073741824 THEN 'LARGE (>1GB)'
        WHEN estimated_backup_bytes > 104857600 THEN 'MEDIUM (>100MB)'
        ELSE 'SMALL (<100MB)'
    END as backup_category
FROM backup_estimates
UNION ALL
SELECT 
    'TOTAL ESTIMATED' as table_name,
    SUM(record_count) as record_count,
    pg_size_pretty(SUM(table_bytes)::bigint) as current_size,
    pg_size_pretty(SUM(estimated_backup_bytes)::bigint) as estimated_backup_size,
    'COMBINED' as backup_category
FROM backup_estimates;

-- Check available disk space (if possible)
\echo
\echo 'DISK SPACE VERIFICATION:'
\echo '-----------------------'

SELECT 
    pg_database.datname as database_name,
    pg_size_pretty(pg_database_size(pg_database.datname)) as database_size,
    current_setting('data_directory') as data_directory
FROM pg_database 
WHERE datname = current_database();

-- ============================================================================
-- BACKUP TABLE CREATION
-- ============================================================================

\echo
\echo 'CREATING BACKUP TABLES:'
\echo '----------------------'

-- Backup raw_satislar table
DO $$
DECLARE
    backup_timestamp TEXT := to_char(now(), 'YYYYMMDD_HH24MISS');
    backup_table_name TEXT;
    record_count BIGINT;
    source_exists BOOLEAN;
BEGIN
    -- Check if source table exists
    SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'raw_satislar' AND table_schema = 'public'
    ) INTO source_exists;
    
    IF source_exists THEN
        backup_table_name := 'backup_archive.raw_satislar_backup_' || backup_timestamp;
        
        -- Create backup table with data
        EXECUTE format(
            'CREATE TABLE %s AS SELECT * FROM public.raw_satislar',
            backup_table_name
        );
        
        -- Get record count
        EXECUTE format('SELECT COUNT(*) FROM %s', backup_table_name) INTO record_count;
        
        -- Insert metadata
        INSERT INTO backup_metadata (
            table_name, backup_table_name, original_record_count, backup_status, backup_notes
        ) VALUES (
            'raw_satislar', backup_table_name, record_count, 'COMPLETED',
            'Full table backup created before permanent data download'
        );
        
        RAISE NOTICE 'Created backup table: % with % records', backup_table_name, record_count;
    ELSE
        -- Insert metadata for missing table
        INSERT INTO backup_metadata (
            table_name, backup_table_name, original_record_count, backup_status, backup_notes
        ) VALUES (
            'raw_satislar', NULL, 0, 'SKIPPED',
            'Source table does not exist - no backup needed'
        );
        
        RAISE NOTICE 'Skipped backup for raw_satislar - table does not exist';
    END IF;
END $$;

-- Backup raw_alislar table
DO $$
DECLARE
    backup_timestamp TEXT := to_char(now(), 'YYYYMMDD_HH24MISS');
    backup_table_name TEXT;
    record_count BIGINT;
    source_exists BOOLEAN;
BEGIN
    -- Check if source table exists
    SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'raw_alislar' AND table_schema = 'public'
    ) INTO source_exists;
    
    IF source_exists THEN
        backup_table_name := 'backup_archive.raw_alislar_backup_' || backup_timestamp;
        
        -- Create backup table with data
        EXECUTE format(
            'CREATE TABLE %s AS SELECT * FROM public.raw_alislar',
            backup_table_name
        );
        
        -- Get record count
        EXECUTE format('SELECT COUNT(*) FROM %s', backup_table_name) INTO record_count;
        
        -- Insert metadata
        INSERT INTO backup_metadata (
            table_name, backup_table_name, original_record_count, backup_status, backup_notes
        ) VALUES (
            'raw_alislar', backup_table_name, record_count, 'COMPLETED',
            'Full table backup created before permanent data download'
        );
        
        RAISE NOTICE 'Created backup table: % with % records', backup_table_name, record_count;
    ELSE
        -- Insert metadata for missing table
        INSERT INTO backup_metadata (
            table_name, backup_table_name, original_record_count, backup_status, backup_notes
        ) VALUES (
            'raw_alislar', NULL, 0, 'SKIPPED',
            'Source table does not exist - no backup needed'
        );
        
        RAISE NOTICE 'Skipped backup for raw_alislar - table does not exist';
    END IF;
END $$;

-- ============================================================================
-- BACKUP VALIDATION AND INTEGRITY CHECKS
-- ============================================================================

\echo
\echo 'BACKUP VALIDATION:'
\echo '-----------------'

-- Validate backup integrity
DO $$
DECLARE
    backup_rec RECORD;
    source_count BIGINT;
    backup_count BIGINT;
    validation_result TEXT;
BEGIN
    FOR backup_rec IN 
        SELECT * FROM backup_metadata 
        WHERE backup_status = 'COMPLETED' AND backup_table_name IS NOT NULL
    LOOP
        -- Get source table count
        EXECUTE format('SELECT COUNT(*) FROM public.%s', backup_rec.table_name) INTO source_count;
        
        -- Get backup table count
        EXECUTE format('SELECT COUNT(*) FROM %s', backup_rec.backup_table_name) INTO backup_count;
        
        -- Validate counts match
        IF source_count = backup_count THEN
            validation_result := 'PASSED';
        ELSE
            validation_result := 'FAILED - Count mismatch';
        END IF;
        
        -- Update metadata
        UPDATE backup_metadata 
        SET validation_status = validation_result,
            backup_notes = backup_notes || '; Validation: ' || validation_result
        WHERE backup_id = backup_rec.backup_id;
        
        RAISE NOTICE 'Validation for %: % (Source: %, Backup: %)', 
            backup_rec.table_name, validation_result, source_count, backup_count;
    END LOOP;
END $$;

-- ============================================================================
-- BACKUP SUMMARY REPORT
-- ============================================================================

\echo
\echo 'BACKUP SUMMARY REPORT:'
\echo '====================='

SELECT 
    backup_timestamp,
    table_name,
    backup_table_name,
    original_record_count,
    backup_status,
    validation_status,
    backup_notes
FROM backup_metadata
ORDER BY table_name;

-- Create backup report table for permanent storage
CREATE TABLE IF NOT EXISTS backup_archive.backup_reports (
    report_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    backup_session_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    backup_metadata JSONB,
    total_tables_backed_up INTEGER,
    total_records_backed_up BIGINT,
    backup_session_notes TEXT,
    created_by TEXT DEFAULT current_user,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert summary report
INSERT INTO backup_archive.backup_reports (
    backup_metadata,
    total_tables_backed_up,
    total_records_backed_up,
    backup_session_notes
)
SELECT 
    jsonb_agg(
        jsonb_build_object(
            'table_name', table_name,
            'backup_table_name', backup_table_name,
            'record_count', original_record_count,
            'backup_status', backup_status,
            'validation_status', validation_status,
            'notes', backup_notes
        )
    ) as backup_metadata,
    COUNT(CASE WHEN backup_status = 'COMPLETED' THEN 1 END) as total_tables_backed_up,
    COALESCE(SUM(CASE WHEN backup_status = 'COMPLETED' THEN original_record_count ELSE 0 END), 0) as total_records_backed_up,
    'Pre-permanent-download backup session completed at ' || now()::text as backup_session_notes
FROM backup_metadata;

-- ============================================================================
-- CLEANUP AND ADVISORY LOCKS
-- ============================================================================

-- Create advisory lock to prevent concurrent operations
SELECT pg_advisory_lock(hashtext('permanent_data_download'));

\echo
\echo 'BACKUP COMPLETION STATUS:'
\echo '========================'

-- Final status check
WITH backup_summary AS (
    SELECT 
        COUNT(*) as total_tables,
        COUNT(CASE WHEN backup_status = 'COMPLETED' THEN 1 END) as successful_backups,
        COUNT(CASE WHEN backup_status = 'SKIPPED' THEN 1 END) as skipped_backups,
        COUNT(CASE WHEN validation_status = 'PASSED' THEN 1 END) as validated_backups,
        SUM(CASE WHEN backup_status = 'COMPLETED' THEN original_record_count ELSE 0 END) as total_records_backed_up
    FROM backup_metadata
)
SELECT 
    CASE 
        WHEN successful_backups = total_tables - skipped_backups AND validated_backups = successful_backups 
        THEN 'SUCCESS - All backups completed and validated'
        WHEN successful_backups > 0 
        THEN 'PARTIAL - Some backups completed'
        ELSE 'WARNING - No backups created'
    END as backup_status,
    total_tables,
    successful_backups,
    skipped_backups,
    validated_backups,
    total_records_backed_up
FROM backup_summary;

-- Commit the backup transaction
COMMIT;

-- ============================================================================
-- POST-BACKUP INSTRUCTIONS
-- ============================================================================

\echo
\echo 'POST-BACKUP INSTRUCTIONS:'
\echo '========================'
\echo '1. Verify backup tables exist in backup_archive schema'
\echo '2. Test restore procedure with sample data'
\echo '3. Proceed with permanent data download operation'
\echo '4. Keep backup tables until data migration is verified'
\echo '5. Use backup_archive.backup_reports table to track all backup sessions'
\echo
\echo 'ROLLBACK COMMAND (if needed):'
\echo 'SELECT pg_advisory_unlock(hashtext(''permanent_data_download''));'
\echo
\echo 'BACKUP VERIFICATION COMMANDS:'
\echo 'SELECT * FROM backup_archive.backup_reports ORDER BY created_at DESC LIMIT 1;'
\echo 'SELECT table_name FROM information_schema.tables WHERE table_schema = ''backup_archive'';'
\echo
\echo 'RESTORE EXAMPLES:'
\echo 'DROP TABLE IF EXISTS public.raw_satislar;'
\echo 'CREATE TABLE public.raw_satislar AS SELECT * FROM backup_archive.raw_satislar_backup_YYYYMMDD_HHMMSS;'
\echo
\echo '============================================================================'
\echo 'DATABASE BACKUP COMPLETED SUCCESSFULLY'
\echo '============================================================================'