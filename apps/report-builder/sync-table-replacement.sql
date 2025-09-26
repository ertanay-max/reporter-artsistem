-- Create safe_table_replacement function with 3 parameters to match sync-service.ts expectation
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
    RAISE NOTICE 'Starting safe replacement of table: % (type: %)', p_table_name, p_replacement_type;
    
    BEGIN
        -- Step 1: Create backup of existing table (only for FULL_REPLACE)
        IF p_replacement_type = 'FULL_REPLACE' THEN
            EXECUTE format('CREATE TABLE %I AS SELECT * FROM %I', v_backup_table_name, p_table_name);
            RAISE NOTICE 'Backup created: %', v_backup_table_name;
        END IF;
        
        -- Step 2: Drop the original table with CASCADE to handle ALL dependencies
        EXECUTE format('DROP TABLE %I CASCADE', p_table_name);
        RAISE NOTICE 'Original table dropped with CASCADE: %', p_table_name;
        
        -- Step 3: Rename temp table to original name
        EXECUTE format('ALTER TABLE %I RENAME TO %I', p_temp_table_name, p_table_name);
        RAISE NOTICE 'Temp table renamed to: %', p_table_name;
        
        -- Step 4: Recreate essential indexes
        PERFORM recreate_table_indexes(p_table_name);
        
        -- Step 5: Cleanup old backup tables (keep only last 3)
        PERFORM cleanup_backup_tables(p_table_name);
        
        v_success := TRUE;
        RAISE NOTICE 'Safe replacement completed successfully for: %', p_table_name;
        
    EXCEPTION WHEN OTHERS THEN
        -- Rollback on error - restore from backup if it exists
        RAISE WARNING 'Error during table replacement: %', SQLERRM;
        
        -- If we have a backup, try to restore
        IF p_replacement_type = 'FULL_REPLACE' THEN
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
        END IF;
        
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

-- Create cleanup function for backup tables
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

-- Grant permissions
GRANT EXECUTE ON FUNCTION safe_table_replacement(TEXT, TEXT, TEXT) TO postgres;
GRANT EXECUTE ON FUNCTION cleanup_backup_tables(TEXT) TO postgres;

COMMENT ON FUNCTION safe_table_replacement IS 'Safely replaces tables with dependency handling and backup creation (3-parameter version)';
COMMENT ON FUNCTION cleanup_backup_tables IS 'Maintains backup table retention policy (keeps last 3)';

-- Success message
SELECT 'Safe table replacement functions created successfully.' AS status;