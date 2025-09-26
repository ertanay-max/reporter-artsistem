-- Database Sync Fixes for Reporter Artsistem
-- This script addresses critical sync issues identified in the sync logs

-- ============================================================================
-- 1. DEPENDENCY-SAFE TABLE REPLACEMENT STRATEGY
-- ============================================================================

-- Create a function to safely replace tables with dependency handling
CREATE OR REPLACE FUNCTION safe_table_replacement(
    p_table_name TEXT,
    p_temp_table_name TEXT,
    p_replacement_type TEXT DEFAULT 'FULL_REPLACE'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
    v_backup_table_name TEXT;
    v_success BOOLEAN := FALSE;
BEGIN
    -- Generate backup table name with timestamp
    v_backup_table_name := p_table_name || '_backup_' || EXTRACT(EPOCH FROM NOW())::BIGINT;
    
    -- Log the operation start
    RAISE NOTICE 'Starting safe replacement of table: %', p_table_name;
    
    BEGIN
        -- Step 1: Create backup of existing table
        EXECUTE format('CREATE TABLE %I AS SELECT * FROM %I', v_backup_table_name, p_table_name);
        RAISE NOTICE 'Backup created: %', v_backup_table_name;
        
        -- Step 2: Drop all dependent objects (indexes will be recreated)
        -- Get all indexes (except primary key and unique constraints)
        FOR rec IN 
            SELECT indexname 
            FROM pg_indexes 
            WHERE tablename = p_table_name 
            AND indexname NOT LIKE '%_pkey' 
            AND indexname NOT LIKE 'uk_%'
        LOOP
            EXECUTE format('DROP INDEX IF EXISTS %I', rec.indexname);
            RAISE NOTICE 'Dropped index: %', rec.indexname;
        END LOOP;
        
        -- Step 3: Drop the original table with CASCADE to handle any remaining dependencies
        EXECUTE format('DROP TABLE IF EXISTS %I CASCADE', p_table_name);
        RAISE NOTICE 'Original table dropped: %', p_table_name;
        
        -- Step 4: Rename temp table to original name
        EXECUTE format('ALTER TABLE %I RENAME TO %I', p_temp_table_name, p_table_name);
        RAISE NOTICE 'Temp table renamed to: %', p_table_name;
        
        -- Step 5: Recreate essential indexes
        PERFORM recreate_table_indexes(p_table_name);
        
        -- Step 6: Cleanup old backup tables (keep only last 3)
        PERFORM cleanup_backup_tables(p_table_name);
        
        v_success := TRUE;
        RAISE NOTICE 'Safe replacement completed successfully for: %', p_table_name;
        
    EXCEPTION WHEN OTHERS THEN
        -- Rollback on error - restore from backup if it exists
        RAISE WARNING 'Error during table replacement: %', SQLERRM;
        
        BEGIN
            -- Check if backup exists and original table is missing
            IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = v_backup_table_name) AND
               NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = p_table_name) THEN
                EXECUTE format('ALTER TABLE %I RENAME TO %I', v_backup_table_name, p_table_name);
                RAISE NOTICE 'Restored table from backup: %', p_table_name;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING 'Failed to restore from backup: %', SQLERRM;
        END;
        
        -- Clean up temp table if it still exists
        BEGIN
            EXECUTE format('DROP TABLE IF EXISTS %I', p_temp_table_name);
        EXCEPTION WHEN OTHERS THEN
            -- Ignore cleanup errors
        END;
        
        v_success := FALSE;
    END;
    
    RETURN v_success;
END;
$$;

-- ============================================================================
-- 2. INDEX RECREATION FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION recreate_table_indexes(p_table_name TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
    -- Recreate indexes based on table type
    CASE p_table_name
        WHEN 'raw_stoklar' THEN
            -- Primary key and unique constraint are automatically recreated
            CREATE INDEX IF NOT EXISTS idx_raw_stoklar_kod ON raw_stoklar USING btree (sto_kod);
            CREATE INDEX IF NOT EXISTS idx_raw_stoklar_isim ON raw_stoklar USING btree (sto_isim);
            CREATE INDEX IF NOT EXISTS idx_stoklar_kat1 ON raw_stoklar USING btree (sto_kat1_adi);
            CREATE INDEX IF NOT EXISTS idx_stoklar_kat2 ON raw_stoklar USING btree (sto_kat2_adi);
            CREATE INDEX IF NOT EXISTS idx_stoklar_kat3 ON raw_stoklar USING btree (sto_kat3_adi);
            CREATE INDEX IF NOT EXISTS idx_stoklar_marka ON raw_stoklar USING btree (sto_marka);
            CREATE INDEX IF NOT EXISTS idx_stoklar_marka_kat1 ON raw_stoklar USING btree (sto_marka, sto_kat1_adi);
            
        WHEN 'raw_cariler' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_cariler_kod ON raw_cariler USING btree (cari_kod);
            CREATE INDEX IF NOT EXISTS idx_raw_cariler_unvan ON raw_cariler USING btree (cari_unvan);
            CREATE INDEX IF NOT EXISTS idx_cariler_il ON raw_cariler USING btree (adr_il);
            CREATE INDEX IF NOT EXISTS idx_cariler_temsilci ON raw_cariler USING btree (cari_temsilci_kodu);
            
        WHEN 'raw_envanter' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_envanter_stok_kodu ON raw_envanter USING btree (stok_kodu);
            CREATE INDEX IF NOT EXISTS idx_raw_envanter_marka ON raw_envanter USING btree (marka);
            CREATE INDEX IF NOT EXISTS idx_raw_envanter_kat1 ON raw_envanter USING btree (kat1);
            CREATE INDEX IF NOT EXISTS idx_raw_envanter_kat2 ON raw_envanter USING btree (kat2);
            CREATE INDEX IF NOT EXISTS idx_raw_envanter_eldeki ON raw_envanter USING btree (eldeki_miktar);
            
        WHEN 'raw_satislar' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih ON raw_satislar USING btree (tarih);
            CREATE INDEX IF NOT EXISTS idx_raw_satislar_cari ON raw_satislar USING btree (cari_kod);
            CREATE INDEX IF NOT EXISTS idx_raw_satislar_stok ON raw_satislar USING btree (stok_kod);
            CREATE INDEX IF NOT EXISTS idx_satislar_cari_tarih ON raw_satislar USING btree (cari_kod, tarih);
            
        WHEN 'raw_alislar' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih ON raw_alislar USING btree (tarih);
            CREATE INDEX IF NOT EXISTS idx_raw_alislar_cari ON raw_alislar USING btree (cari_kod);
            CREATE INDEX IF NOT EXISTS idx_raw_alislar_stok ON raw_alislar USING btree (stok_kod);
            CREATE INDEX IF NOT EXISTS idx_alislar_cari_tarih ON raw_alislar USING btree (cari_kod, tarih);
    END CASE;
    
    RAISE NOTICE 'Indexes recreated for table: %', p_table_name;
END;
$$;

-- ============================================================================
-- 3. BACKUP CLEANUP FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_backup_tables(p_table_name TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    rec RECORD;
    v_backup_count INTEGER := 0;
BEGIN
    -- Count and clean up old backup tables, keeping only the 3 most recent
    FOR rec IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE tablename LIKE p_table_name || '_backup_%'
        ORDER BY tablename DESC
    LOOP
        v_backup_count := v_backup_count + 1;
        
        -- Keep only the 3 most recent backups
        IF v_backup_count > 3 THEN
            EXECUTE format('DROP TABLE IF EXISTS %I', rec.tablename);
            RAISE NOTICE 'Cleaned up old backup: %', rec.tablename;
        END IF;
    END LOOP;
END;
$$;

-- ============================================================================
-- 4. COLUMN MAPPING VALIDATION FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION validate_column_mapping(
    p_table_name TEXT,
    p_data JSONB
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
    v_expected_columns TEXT[];
    v_data_columns TEXT[];
    v_missing_columns TEXT[];
    v_extra_columns TEXT[];
    v_column TEXT;
BEGIN
    -- Get expected columns for each table
    SELECT array_agg(column_name ORDER BY ordinal_position)
    INTO v_expected_columns
    FROM information_schema.columns 
    WHERE table_name = p_table_name 
    AND column_name != 'id' 
    AND column_name != 'created_at';
    
    -- Get columns from data
    SELECT array_agg(key)
    INTO v_data_columns
    FROM jsonb_each(p_data -> 0);
    
    -- Find missing columns
    SELECT array_agg(col)
    INTO v_missing_columns
    FROM unnest(v_expected_columns) AS col
    WHERE col NOT IN (SELECT unnest(v_data_columns));
    
    -- Find extra columns  
    SELECT array_agg(col)
    INTO v_extra_columns
    FROM unnest(v_data_columns) AS col
    WHERE col NOT IN (SELECT unnest(v_expected_columns));
    
    -- Report issues
    IF v_missing_columns IS NOT NULL THEN
        RAISE WARNING 'Missing columns in data for %: %', p_table_name, array_to_string(v_missing_columns, ', ');
    END IF;
    
    IF v_extra_columns IS NOT NULL THEN
        RAISE WARNING 'Extra columns in data for %: %', p_table_name, array_to_string(v_extra_columns, ', ');
    END IF;
    
    -- Return false if there are critical mismatches
    RETURN (v_missing_columns IS NULL);
END;
$$;

-- ============================================================================
-- 5. ENHANCED ERROR LOGGING FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION log_sync_error(
    p_session_id TEXT,
    p_table_name TEXT,
    p_operation TEXT,
    p_error_message TEXT,
    p_error_details JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
    -- Create sync_error_log table if it doesn't exist
    CREATE TABLE IF NOT EXISTS sync_error_log (
        id SERIAL PRIMARY KEY,
        session_id TEXT NOT NULL,
        table_name TEXT NOT NULL,
        operation TEXT NOT NULL,
        error_message TEXT NOT NULL,
        error_details JSONB,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    
    INSERT INTO sync_error_log (session_id, table_name, operation, error_message, error_details)
    VALUES (p_session_id, p_table_name, p_operation, p_error_message, p_error_details);
    
    RAISE NOTICE 'Sync error logged: % - % - %', p_table_name, p_operation, p_error_message;
END;
$$;

-- ============================================================================
-- 6. DATE PARAMETER VALIDATION FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION validate_date_parameter(p_date_str TEXT)
RETURNS DATE
LANGUAGE plpgsql
AS $$
DECLARE
    v_result DATE;
BEGIN
    -- Try to parse Turkish date format DD.MM.YYYY
    IF p_date_str ~ '^\d{2}\.\d{2}\.\d{4}$' THEN
        v_result := to_date(p_date_str, 'DD.MM.YYYY');
    -- Try to parse ISO format YYYY-MM-DD  
    ELSIF p_date_str ~ '^\d{4}-\d{2}-\d{2}$' THEN
        v_result := p_date_str::DATE;
    -- Try to parse other common formats
    ELSE
        BEGIN
            v_result := p_date_str::DATE;
        EXCEPTION WHEN OTHERS THEN
            RAISE EXCEPTION 'Invalid date format: %. Expected DD.MM.YYYY or YYYY-MM-DD', p_date_str;
        END;
    END IF;
    
    -- Validate date range (not too far in past or future)
    IF v_result < '2020-01-01'::DATE OR v_result > CURRENT_DATE + INTERVAL '1 year' THEN
        RAISE EXCEPTION 'Date out of valid range: %. Must be between 2020-01-01 and one year from now', p_date_str;
    END IF;
    
    RETURN v_result;
END;
$$;

-- ============================================================================
-- 7. CLEANUP AND OPTIMIZATION COMMANDS
-- ============================================================================

-- Clean up any existing temp tables that might be left over
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN 
        SELECT tablename 
        FROM pg_tables 
        WHERE tablename LIKE 'temp_%' 
        AND created > CURRENT_TIMESTAMP - INTERVAL '24 hours'
    LOOP
        EXECUTE format('DROP TABLE IF EXISTS %I', rec.tablename);
        RAISE NOTICE 'Cleaned up orphaned temp table: %', rec.tablename;
    END LOOP;
END;
$$;

-- Analyze all raw tables for better query planning
ANALYZE raw_stoklar;
ANALYZE raw_cariler;
ANALYZE raw_envanter;
ANALYZE raw_satislar;
ANALYZE raw_alislar;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION safe_table_replacement(TEXT, TEXT, TEXT) TO postgres;
GRANT EXECUTE ON FUNCTION recreate_table_indexes(TEXT) TO postgres;
GRANT EXECUTE ON FUNCTION cleanup_backup_tables(TEXT) TO postgres;
GRANT EXECUTE ON FUNCTION validate_column_mapping(TEXT, JSONB) TO postgres;
GRANT EXECUTE ON FUNCTION log_sync_error(TEXT, TEXT, TEXT, TEXT, JSONB) TO postgres;
GRANT EXECUTE ON FUNCTION validate_date_parameter(TEXT) TO postgres;

-- Create indexes on backup tables for monitoring
CREATE INDEX IF NOT EXISTS idx_sync_error_log_session_id ON sync_error_log(session_id);
CREATE INDEX IF NOT EXISTS idx_sync_error_log_table_name ON sync_error_log(table_name);
CREATE INDEX IF NOT EXISTS idx_sync_error_log_created_at ON sync_error_log(created_at);

COMMENT ON FUNCTION safe_table_replacement IS 'Safely replaces tables with dependency handling and backup creation';
COMMENT ON FUNCTION recreate_table_indexes IS 'Recreates performance indexes for raw data tables';
COMMENT ON FUNCTION cleanup_backup_tables IS 'Maintains backup table retention policy (keeps last 3)';
COMMENT ON FUNCTION validate_column_mapping IS 'Validates data structure matches expected table schema';
COMMENT ON FUNCTION log_sync_error IS 'Logs sync errors with detailed context for debugging';
COMMENT ON FUNCTION validate_date_parameter IS 'Validates and converts date parameters for API calls';

-- Success message
SELECT 'Database sync fixes applied successfully. Functions created for safe table replacement and error handling.' AS status;