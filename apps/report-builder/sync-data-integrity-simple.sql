-- Simple Database Schema Optimizations for Reporter Artsistem
-- Focus on field mapping and safe table replacement

-- 1. Create safe table replacement function
CREATE OR REPLACE FUNCTION safe_table_replacement(
    p_table_name TEXT,
    p_temp_table_name TEXT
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
        
        -- Step 2: Drop the original table with CASCADE to handle dependencies
        EXECUTE format('DROP TABLE IF EXISTS %I CASCADE', p_table_name);
        RAISE NOTICE 'Original table dropped: %', p_table_name;
        
        -- Step 3: Rename temp table to original name
        EXECUTE format('ALTER TABLE %I RENAME TO %I', p_temp_table_name, p_table_name);
        RAISE NOTICE 'Temp table renamed to: %', p_table_name;
        
        -- Step 4: Recreate essential indexes
        PERFORM recreate_table_indexes(p_table_name);
        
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
            NULL; -- Ignore cleanup errors
        END;
        
        v_success := FALSE;
    END;
    
    RETURN v_success;
END;
$$;

-- 2. Create index recreation function
CREATE OR REPLACE FUNCTION recreate_table_indexes(p_table_name TEXT)
RETURNS VOID
LANGUAGE plpgsql
AS $$
BEGIN
    -- Recreate indexes based on table type
    CASE p_table_name
        WHEN 'raw_stoklar' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_stoklar_kod ON raw_stoklar USING btree (sto_kod);
            CREATE INDEX IF NOT EXISTS idx_raw_stoklar_isim ON raw_stoklar USING btree (sto_isim);
            CREATE INDEX IF NOT EXISTS idx_stoklar_marka ON raw_stoklar USING btree (sto_marka);
            
        WHEN 'raw_cariler' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_cariler_kod ON raw_cariler USING btree (cari_kod);
            CREATE INDEX IF NOT EXISTS idx_raw_cariler_unvan ON raw_cariler USING btree (cari_unvan);
            
        WHEN 'raw_envanter' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_envanter_stok_kodu ON raw_envanter USING btree (stok_kodu);
            
        WHEN 'raw_satislar' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih ON raw_satislar USING btree (tarih);
            
        WHEN 'raw_alislar' THEN
            CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih ON raw_alislar USING btree (tarih);
    END CASE;
    
    RAISE NOTICE 'Indexes recreated for table: %', p_table_name;
END;
$$;

-- 3. Grant permissions
GRANT EXECUTE ON FUNCTION safe_table_replacement(TEXT, TEXT) TO postgres;
GRANT EXECUTE ON FUNCTION recreate_table_indexes(TEXT) TO postgres;

COMMENT ON FUNCTION safe_table_replacement IS 'Safely replaces tables with dependency handling and backup creation';
COMMENT ON FUNCTION recreate_table_indexes IS 'Recreates performance indexes for raw data tables';

-- Success message
SELECT 'Simple database schema optimizations applied successfully.' AS status;