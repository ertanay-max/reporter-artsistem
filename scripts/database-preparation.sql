-- ============================================================================
-- DATABASE PREPARATION SCRIPT FOR BULK OPERATIONS
-- Reporter Artsistem - Pre-Migration Optimization
-- ============================================================================
-- 
-- PURPOSE: Prepare database for 18-year historical data import (2007-2025 Q1)
-- OPTIMIZATION: Configure PostgreSQL for bulk insert performance
-- SAFETY: Includes monitoring setup and advisory locks
-- 
-- FEATURES:
-- - Table structure validation and creation
-- - Index management for bulk operations
-- - Performance parameter optimization
-- - Connection pool configuration validation
-- - Advisory locks for operation safety
-- - Monitoring table setup
-- - Turkish locale configuration
-- 
-- EXECUTION:
-- psql -h localhost -p 5433 -U postgres -d artsistem_rapor_db_new -f database-preparation.sql
-- ============================================================================

-- Set session parameters for optimal bulk operations
SET timezone = 'Europe/Istanbul';
SET client_encoding = 'UTF8';
SET lc_messages = 'C';

-- Increase work memory for this session
SET work_mem = '256MB';
SET maintenance_work_mem = '512MB';

-- Begin preparation transaction
BEGIN;

-- ============================================================================
-- SYSTEM INFORMATION AND VALIDATION
-- ============================================================================

\echo '============================================================================'
\echo 'DATABASE PREPARATION - Reporter Artsistem'
\echo 'Bulk Data Import Optimization (2007-2025 Historical Data)'
\echo '============================================================================'

-- Display current system configuration
SELECT 
    current_database() as database_name,
    current_user as preparation_user,
    version() as postgresql_version,
    now() as preparation_start_time,
    current_setting('timezone') as timezone,
    current_setting('max_connections') as max_connections,
    current_setting('shared_buffers') as shared_buffers,
    current_setting('effective_cache_size') as effective_cache_size;

-- ============================================================================
-- TABLE STRUCTURE VALIDATION AND CREATION
-- ============================================================================

\echo
\echo 'TABLE STRUCTURE VALIDATION:'
\echo '---------------------------'

-- Function to create raw_satislar table if it doesn't exist
CREATE OR REPLACE FUNCTION ensure_raw_satislar_table()
RETURNS VOID AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'raw_satislar' AND table_schema = 'public'
    ) THEN
        CREATE TABLE public.raw_satislar (
            id SERIAL PRIMARY KEY,
            seri VARCHAR(50),
            fatNo INTEGER,
            tarih DATE,
            yil INTEGER,
            ay INTEGER,
            gun INTEGER,
            vade INTEGER,
            carI_KODU VARCHAR(100),
            carI_UNVANI VARCHAR(255),
            satici VARCHAR(255),
            temsilci VARCHAR(255),
            marka VARCHAR(255),
            temelKat VARCHAR(255),
            kat1 VARCHAR(255),
            kat2 VARCHAR(255),
            kat3 VARCHAR(255),
            kat4 VARCHAR(255),
            kat5 VARCHAR(255),
            stoK_KODU VARCHAR(100),
            stoK_ADI VARCHAR(255),
            miktar VARCHAR(50),
            doviz VARCHAR(10),
            alis DECIMAL(15,2),
            satis DECIMAL(15,2),
            usD_ALIS DECIMAL(15,2),
            usD_SATIS DECIMAL(15,2),
            satiS_TUTAR DECIMAL(15,2),
            b_KAR DECIMAL(15,2),
            toplaM_KAR DECIMAL(15,2),
            kaynak VARCHAR(255),
            vkn VARCHAR(50),
            sevK_ILCE VARCHAR(100),
            sevK_IL VARCHAR(100),
            sevK_ULKE VARCHAR(100),
            carI_ILCE VARCHAR(100),
            carI_IL VARCHAR(100),
            carI_ULKE VARCHAR(100),
            depO_NO INTEGER,
            stH_ADR_NO INTEGER,
            tesliM_TURU VARCHAR(100),
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        -- Set table comment
        COMMENT ON TABLE public.raw_satislar IS 'Raw sales data from external API - optimized for bulk operations';
        
        RAISE NOTICE 'Created table: raw_satislar';
    ELSE
        RAISE NOTICE 'Table raw_satislar already exists';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to create raw_alislar table if it doesn't exist
CREATE OR REPLACE FUNCTION ensure_raw_alislar_table()
RETURNS VOID AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'raw_alislar' AND table_schema = 'public'
    ) THEN
        CREATE TABLE public.raw_alislar (
            id SERIAL PRIMARY KEY,
            db VARCHAR(50),
            donem VARCHAR(50),
            yil INTEGER,
            ay INTEGER,
            tarih DATE,
            seri VARCHAR(50),
            sira INTEGER,
            fT_SERI VARCHAR(50),
            fT_SIRA VARCHAR(50),
            eF_NO VARCHAR(50),
            carI_KOD VARCHAR(100),
            carI_ADI VARCHAR(255),
            stoK_KOD VARCHAR(100),
            stoK_ADI VARCHAR(255),
            temeL_KATEGORI VARCHAR(255),
            kaT1 VARCHAR(255),
            kaT2 VARCHAR(255),
            kaT3 VARCHAR(255),
            kaT4 VARCHAR(255),
            kaT5 VARCHAR(255),
            marka VARCHAR(255),
            miktar DECIMAL(15,3),
            aliş DECIMAL(15,2),
            aL_TUTAR DECIMAL(15,2),
            aL_DOVIZ VARCHAR(10),
            orj DECIMAL(15,2),
            stoK_DOVIZ VARCHAR(10),
            orjinaL_TOPLAM DECIMAL(15,2),
            vade INTEGER,
            usD_TOPLAM DECIMAL(15,2),
            created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
            updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
        );
        
        -- Set table comment
        COMMENT ON TABLE public.raw_alislar IS 'Raw purchase data from external API - optimized for bulk operations';
        
        RAISE NOTICE 'Created table: raw_alislar';
    ELSE
        RAISE NOTICE 'Table raw_alislar already exists';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Execute table creation functions
SELECT ensure_raw_satislar_table();
SELECT ensure_raw_alislar_table();

-- ============================================================================
-- INDEX MANAGEMENT FOR BULK OPERATIONS
-- ============================================================================

\echo
\echo 'INDEX MANAGEMENT FOR BULK OPERATIONS:'
\echo '------------------------------------'

-- Function to drop indexes before bulk operations
CREATE OR REPLACE FUNCTION drop_bulk_operation_indexes()
RETURNS VOID AS $$
DECLARE
    index_record RECORD;
BEGIN
    -- Drop non-essential indexes from raw_satislar (keep only PRIMARY KEY)
    FOR index_record IN 
        SELECT indexname 
        FROM pg_indexes 
        WHERE tablename = 'raw_satislar' 
        AND schemaname = 'public' 
        AND indexname != 'raw_satislar_pkey'
    LOOP
        EXECUTE format('DROP INDEX IF EXISTS public.%I', index_record.indexname);
        RAISE NOTICE 'Dropped index: %', index_record.indexname;
    END LOOP;
    
    -- Drop non-essential indexes from raw_alislar (keep only PRIMARY KEY)
    FOR index_record IN 
        SELECT indexname 
        FROM pg_indexes 
        WHERE tablename = 'raw_alislar' 
        AND schemaname = 'public' 
        AND indexname != 'raw_alislar_pkey'
    LOOP
        EXECUTE format('DROP INDEX IF EXISTS public.%I', index_record.indexname);
        RAISE NOTICE 'Dropped index: %', index_record.indexname;
    END LOOP;
    
    RAISE NOTICE 'Index cleanup completed for bulk operations';
END;
$$ LANGUAGE plpgsql;

-- Function to create optimized indexes after bulk operations
CREATE OR REPLACE FUNCTION create_post_bulk_indexes()
RETURNS VOID AS $$
BEGIN
    -- Essential indexes for raw_satislar
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih 
        ON public.raw_satislar(tarih);
    
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_yil_ay 
        ON public.raw_satislar(yil, ay);
    
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_cari_kodu 
        ON public.raw_satislar(carI_KODU);
    
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_stok_kodu 
        ON public.raw_satislar(stoK_KODU);
    
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_created_at 
        ON public.raw_satislar(created_at);
    
    -- Essential indexes for raw_alislar
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih 
        ON public.raw_alislar(tarih);
    
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_yil_ay 
        ON public.raw_alislar(yil, ay);
    
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_cari_kod 
        ON public.raw_alislar(carI_KOD);
    
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_stok_kod 
        ON public.raw_alislar(stoK_KOD);
    
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_created_at 
        ON public.raw_alislar(created_at);
    
    -- Composite indexes for common queries
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_composite_date_cari 
        ON public.raw_satislar(tarih, carI_KODU);
    
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_composite_date_cari 
        ON public.raw_alislar(tarih, carI_KOD);
    
    RAISE NOTICE 'Post-bulk indexes created successfully';
END;
$$ LANGUAGE plpgsql;

-- Drop indexes for bulk operation optimization
SELECT drop_bulk_operation_indexes();

-- ============================================================================
-- BULK OPERATION MONITORING SETUP
-- ============================================================================

\echo
\echo 'BULK OPERATION MONITORING SETUP:'
\echo '--------------------------------'

-- Create monitoring schema
CREATE SCHEMA IF NOT EXISTS monitoring;

-- Create bulk operation monitoring table
CREATE TABLE IF NOT EXISTS monitoring.bulk_operation_log (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    operation_type VARCHAR(50) NOT NULL,
    operation_phase VARCHAR(50) NOT NULL,
    table_name VARCHAR(100),
    quarter_info JSONB,
    record_count BIGINT,
    processing_time_ms BIGINT,
    memory_usage_mb INTEGER,
    cpu_usage_percent DECIMAL(5,2),
    operation_status VARCHAR(20) DEFAULT 'RUNNING',
    error_message TEXT,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    session_id VARCHAR(100),
    created_by VARCHAR(50) DEFAULT current_user
);

-- Create index for monitoring queries
CREATE INDEX IF NOT EXISTS idx_bulk_operation_log_started_at 
    ON monitoring.bulk_operation_log(started_at);

CREATE INDEX IF NOT EXISTS idx_bulk_operation_log_session_id 
    ON monitoring.bulk_operation_log(session_id);

-- Function to log bulk operations
CREATE OR REPLACE FUNCTION monitoring.log_bulk_operation(
    p_operation_type VARCHAR(50),
    p_operation_phase VARCHAR(50),
    p_table_name VARCHAR(100) DEFAULT NULL,
    p_quarter_info JSONB DEFAULT NULL,
    p_record_count BIGINT DEFAULT NULL,
    p_processing_time_ms BIGINT DEFAULT NULL,
    p_session_id VARCHAR(100) DEFAULT NULL,
    p_operation_status VARCHAR(20) DEFAULT 'RUNNING',
    p_error_message TEXT DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    log_id UUID;
BEGIN
    INSERT INTO monitoring.bulk_operation_log (
        operation_type, operation_phase, table_name, quarter_info,
        record_count, processing_time_ms, operation_status, error_message, session_id
    ) VALUES (
        p_operation_type, p_operation_phase, p_table_name, p_quarter_info,
        p_record_count, p_processing_time_ms, p_operation_status, p_error_message, p_session_id
    ) RETURNING log_id INTO log_id;
    
    RETURN log_id;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- PERFORMANCE OPTIMIZATION CONFIGURATION
-- ============================================================================

\echo
\echo 'PERFORMANCE OPTIMIZATION:'
\echo '-------------------------'

-- Create function to apply bulk operation settings
CREATE OR REPLACE FUNCTION apply_bulk_operation_settings()
RETURNS VOID AS $$
BEGIN
    -- Disable autovacuum for target tables during bulk operations
    ALTER TABLE public.raw_satislar SET (autovacuum_enabled = false);
    ALTER TABLE public.raw_alislar SET (autovacuum_enabled = false);
    
    -- Set fill factor for better performance (leaves room for updates)
    ALTER TABLE public.raw_satislar SET (fillfactor = 90);
    ALTER TABLE public.raw_alislar SET (fillfactor = 90);
    
    RAISE NOTICE 'Bulk operation performance settings applied';
END;
$$ LANGUAGE plpgsql;

-- Create function to restore normal operation settings
CREATE OR REPLACE FUNCTION restore_normal_operation_settings()
RETURNS VOID AS $$
BEGIN
    -- Re-enable autovacuum
    ALTER TABLE public.raw_satislar SET (autovacuum_enabled = true);
    ALTER TABLE public.raw_alislar SET (autovacuum_enabled = true);
    
    -- Reset fill factor to default
    ALTER TABLE public.raw_satislar RESET (fillfactor);
    ALTER TABLE public.raw_alislar RESET (fillfactor);
    
    -- Run manual vacuum analyze
    VACUUM ANALYZE public.raw_satislar;
    VACUUM ANALYZE public.raw_alislar;
    
    RAISE NOTICE 'Normal operation settings restored';
END;
$$ LANGUAGE plpgsql;

-- Apply bulk operation settings
SELECT apply_bulk_operation_settings();

-- ============================================================================
-- ADVISORY LOCKS AND SAFETY MEASURES
-- ============================================================================

\echo
\echo 'ADVISORY LOCKS AND SAFETY MEASURES:'
\echo '-----------------------------------'

-- Create safety lock management functions
CREATE OR REPLACE FUNCTION acquire_permanent_download_lock()
RETURNS BOOLEAN AS $$
DECLARE
    lock_acquired BOOLEAN;
BEGIN
    -- Try to acquire advisory lock (non-blocking)
    SELECT pg_try_advisory_lock(hashtext('permanent_data_download')) INTO lock_acquired;
    
    IF lock_acquired THEN
        RAISE NOTICE 'Advisory lock acquired for permanent data download';
        
        -- Log the lock acquisition
        INSERT INTO monitoring.bulk_operation_log (
            operation_type, operation_phase, operation_status, session_id
        ) VALUES (
            'PERMANENT_DOWNLOAD', 'LOCK_ACQUIRED', 'SUCCESS', 
            'perm_download_' || extract(epoch from now())::text
        );
        
        RETURN TRUE;
    ELSE
        RAISE NOTICE 'Failed to acquire advisory lock - another operation may be running';
        RETURN FALSE;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Create function to release the lock
CREATE OR REPLACE FUNCTION release_permanent_download_lock()
RETURNS BOOLEAN AS $$
DECLARE
    lock_released BOOLEAN;
BEGIN
    SELECT pg_advisory_unlock(hashtext('permanent_data_download')) INTO lock_released;
    
    IF lock_released THEN
        RAISE NOTICE 'Advisory lock released for permanent data download';
        
        -- Log the lock release
        INSERT INTO monitoring.bulk_operation_log (
            operation_type, operation_phase, operation_status
        ) VALUES (
            'PERMANENT_DOWNLOAD', 'LOCK_RELEASED', 'SUCCESS'
        );
        
        RETURN TRUE;
    ELSE
        RAISE NOTICE 'Warning: No advisory lock was held';
        RETURN FALSE;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Acquire the lock for the upcoming operation
SELECT acquire_permanent_download_lock();

-- ============================================================================
-- DISK SPACE AND RESOURCE VALIDATION
-- ============================================================================

\echo
\echo 'RESOURCE VALIDATION:'
\echo '-------------------'

-- Function to estimate storage requirements
CREATE OR REPLACE FUNCTION estimate_storage_requirements()
RETURNS TABLE(
    estimated_records_total BIGINT,
    estimated_size_gb DECIMAL(10,2),
    current_db_size_gb DECIMAL(10,2),
    available_space_status TEXT
) AS $$
DECLARE
    current_db_size BIGINT;
    estimated_total_records BIGINT;
    estimated_size_bytes BIGINT;
BEGIN
    -- Get current database size
    SELECT pg_database_size(current_database()) INTO current_db_size;
    
    -- Estimate total records (18 years * 4 quarters * 2 tables * avg records per quarter)
    -- Conservative estimate: 50K records per quarter for satislar, 30K for alislar
    estimated_total_records := 18 * 4 * (50000 + 30000);
    
    -- Estimate storage (average 500 bytes per record + indexes + overhead)
    estimated_size_bytes := estimated_total_records * 1000; -- 1KB per record with overhead
    
    RETURN QUERY SELECT 
        estimated_total_records,
        (estimated_size_bytes / 1024.0 / 1024.0 / 1024.0)::DECIMAL(10,2),
        (current_db_size / 1024.0 / 1024.0 / 1024.0)::DECIMAL(10,2),
        CASE 
            WHEN estimated_size_bytes < current_db_size * 2 THEN 'ADEQUATE'
            WHEN estimated_size_bytes < current_db_size * 5 THEN 'MONITOR'
            ELSE 'WARNING - CHECK DISK SPACE'
        END;
END;
$$ LANGUAGE plpgsql;

-- Display storage estimates
SELECT * FROM estimate_storage_requirements();

-- ============================================================================
-- CONNECTION AND PERFORMANCE VALIDATION
-- ============================================================================

\echo
\echo 'CONNECTION AND PERFORMANCE VALIDATION:'
\echo '-------------------------------------'

-- Validate current connection settings
SELECT 
    current_setting('max_connections') as max_connections,
    current_setting('shared_buffers') as shared_buffers,
    current_setting('work_mem') as work_mem,
    current_setting('maintenance_work_mem') as maintenance_work_mem,
    current_setting('checkpoint_completion_target') as checkpoint_completion_target,
    current_setting('wal_buffers') as wal_buffers,
    current_setting('random_page_cost') as random_page_cost;

-- Check for active connections
SELECT 
    COUNT(*) as active_connections,
    COUNT(CASE WHEN state = 'active' THEN 1 END) as active_queries,
    COUNT(CASE WHEN state = 'idle' THEN 1 END) as idle_connections
FROM pg_stat_activity 
WHERE datname = current_database();

-- ============================================================================
-- PREPARATION COMPLETION SUMMARY
-- ============================================================================

\echo
\echo 'PREPARATION COMPLETION SUMMARY:'
\echo '==============================='

-- Create preparation summary
WITH preparation_summary AS (
    SELECT 
        CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_satislar' AND table_schema = 'public') 
             THEN 'READY' ELSE 'MISSING' END as satislar_table_status,
        CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_alislar' AND table_schema = 'public') 
             THEN 'READY' ELSE 'MISSING' END as alislar_table_status,
        CASE WHEN EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND objid = hashtext('permanent_data_download')) 
             THEN 'ACQUIRED' ELSE 'NOT_ACQUIRED' END as advisory_lock_status,
        CASE WHEN EXISTS (SELECT 1 FROM information_schema.schemata WHERE schema_name = 'monitoring') 
             THEN 'READY' ELSE 'MISSING' END as monitoring_schema_status
)
SELECT 
    satislar_table_status,
    alislar_table_status,
    advisory_lock_status,
    monitoring_schema_status,
    CASE 
        WHEN satislar_table_status = 'READY' 
         AND alislar_table_status = 'READY' 
         AND advisory_lock_status = 'ACQUIRED' 
         AND monitoring_schema_status = 'READY' 
        THEN 'FULLY PREPARED' 
        ELSE 'PREPARATION INCOMPLETE' 
    END as overall_status
FROM preparation_summary;

-- Log preparation completion
INSERT INTO monitoring.bulk_operation_log (
    operation_type, operation_phase, operation_status, 
    session_id, quarter_info
) VALUES (
    'PERMANENT_DOWNLOAD', 'PREPARATION_COMPLETED', 'SUCCESS',
    'prep_' || extract(epoch from now())::text,
    jsonb_build_object(
        'preparation_timestamp', now(),
        'tables_prepared', jsonb_build_array('raw_satislar', 'raw_alislar'),
        'indexes_optimized', true,
        'monitoring_enabled', true,
        'advisory_lock_acquired', true
    )
);

-- Commit preparation transaction
COMMIT;

-- ============================================================================
-- POST-PREPARATION INSTRUCTIONS
-- ============================================================================

\echo
\echo 'POST-PREPARATION INSTRUCTIONS:'
\echo '============================='
\echo '1. Database is now optimized for bulk operations'
\echo '2. Advisory lock acquired - prevents concurrent operations'
\echo '3. Indexes dropped for faster inserts'
\echo '4. Monitoring tables ready for operation tracking'
\echo '5. Autovacuum disabled for target tables'
\echo
\echo 'IMPORTANT - AFTER BULK OPERATION COMPLETION:'
\echo '1. Run: SELECT create_post_bulk_indexes();'
\echo '2. Run: SELECT restore_normal_operation_settings();'
\echo '3. Run: SELECT release_permanent_download_lock();'
\echo
\echo 'MONITORING QUERIES:'
\echo 'SELECT * FROM monitoring.bulk_operation_log ORDER BY started_at DESC LIMIT 10;'
\echo 'SELECT operation_phase, COUNT(*), AVG(processing_time_ms) FROM monitoring.bulk_operation_log GROUP BY operation_phase;'
\echo
\echo 'EMERGENCY COMMANDS:'
\echo 'SELECT release_permanent_download_lock(); -- Release lock if needed'
\echo 'SELECT restore_normal_operation_settings(); -- Restore normal settings'
\echo
\echo '============================================================================'
\echo 'DATABASE PREPARATION COMPLETED SUCCESSFULLY'
\echo 'READY FOR PERMANENT DATA DOWNLOAD OPERATION'
\echo '============================================================================'