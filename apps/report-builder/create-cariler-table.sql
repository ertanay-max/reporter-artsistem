-- Reporter Artsistem - Cariler Table Implementation
-- Implementation Date: 2025-01-24
-- Based on Brands Table Pattern
-- Terminology: Cari = Accounting Parties (Customers + Suppliers + End Users)

-- =========================================
-- 1. CREATE CARILER TABLE
-- =========================================

DROP TABLE IF EXISTS cariler CASCADE;

CREATE TABLE cariler (
    id SERIAL PRIMARY KEY,
    cari_kod VARCHAR(50) NOT NULL UNIQUE,  -- Cari code (unique identifier)
    cari_unvan VARCHAR(500) NOT NULL,       -- Cari name/title
    para_birimi VARCHAR(10) DEFAULT 'TL',   -- Currency (TL, USD, EUR, etc.)
    is_active BOOLEAN DEFAULT true,
    record_count INTEGER DEFAULT 0,          -- Number of related transactions
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 2. CREATE INDEXES FOR PERFORMANCE
-- =========================================

-- Primary index for cari_kod lookups (most common query)
CREATE INDEX idx_cariler_kod ON cariler (cari_kod);

-- Index for cari_unvan searches (name searches)
CREATE INDEX idx_cariler_unvan ON cariler (cari_unvan);

-- Index for active cariler filtering
CREATE INDEX idx_cariler_active ON cariler (is_active);

-- Partial index for active cariler only (performance optimization)
CREATE INDEX idx_cariler_active_kod ON cariler (cari_kod) WHERE is_active = true;

-- Index for currency filtering
CREATE INDEX idx_cariler_para_birimi ON cariler (para_birimi);

-- Composite index for common filtering and sorting
CREATE INDEX idx_cariler_active_unvan ON cariler (is_active, cari_unvan);

-- Index for sorting by record count
CREATE INDEX idx_cariler_record_count ON cariler (record_count DESC);

-- =========================================
-- 3. CREATE UPDATE TIMESTAMP TRIGGER
-- =========================================

-- Use existing function if it exists, otherwise create it
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_cariler_updated_at 
    BEFORE UPDATE ON cariler 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- =========================================
-- 4. CREATE SYNC FUNCTIONS
-- =========================================

-- Function to sync cari record counts (based on future transaction tables)
CREATE OR REPLACE FUNCTION sync_cari_counts()
RETURNS void AS $$
BEGIN
    -- For now, set all record counts to 1 since we don't have transaction tables yet
    -- This will be updated when transaction tables are implemented
    UPDATE cariler 
    SET record_count = 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE is_active = true;
    
    RAISE NOTICE 'Cari counts synchronized successfully';
END;
$$ LANGUAGE plpgsql;

-- Function to add new cariler
CREATE OR REPLACE FUNCTION add_new_cariler()
RETURNS void AS $$
DECLARE
    cari_record RECORD;
    inserted_count INTEGER := 0;
BEGIN
    -- Insert new cariler that don't exist yet
    FOR cari_record IN
        SELECT DISTINCT 
            TRIM(cari_kod) as kod,
            TRIM(cari_unvan) as unvan,
            COALESCE(TRIM(cari_doviz_cinsi), 'TL') as doviz
        FROM raw_cariler rc
        WHERE cari_kod IS NOT NULL 
          AND TRIM(cari_kod) <> ''
          AND NOT EXISTS (
              SELECT 1 FROM cariler c WHERE c.cari_kod = TRIM(rc.cari_kod)
          )
    LOOP
        INSERT INTO cariler (cari_kod, cari_unvan, para_birimi, record_count, is_active, created_at, updated_at)
        VALUES (
            cari_record.kod,
            cari_record.unvan,
            cari_record.doviz,
            1,  -- Default record count
            true,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        );
        inserted_count := inserted_count + 1;
    END LOOP;
    
    RAISE NOTICE 'Added % new cariler', inserted_count;
END;
$$ LANGUAGE plpgsql;

-- Combined sync function
CREATE OR REPLACE FUNCTION sync_cariler_complete()
RETURNS void AS $$
BEGIN
    PERFORM add_new_cariler();
    PERFORM sync_cari_counts();
    RAISE NOTICE 'Complete cariler synchronization finished';
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 5. CREATE AUTO-SYNC TRIGGERS
-- =========================================

-- Function to handle cari changes
CREATE OR REPLACE FUNCTION handle_cari_change()
RETURNS TRIGGER AS $$
DECLARE
    old_cari_kod VARCHAR(50);
    new_cari_kod VARCHAR(50);
    old_cari_unvan VARCHAR(500);
    new_cari_unvan VARCHAR(500);
    old_para_birimi VARCHAR(10);
    new_para_birimi VARCHAR(10);
BEGIN
    -- Handle different trigger operations
    IF TG_OP = 'DELETE' THEN
        old_cari_kod := TRIM(OLD.cari_kod);
        
        -- Only process if cari exists and is not empty
        IF old_cari_kod IS NOT NULL AND old_cari_kod <> '' THEN
            -- Mark as inactive (don't delete, preserve for historical data)
            UPDATE cariler 
            SET is_active = false, 
                updated_at = CURRENT_TIMESTAMP
            WHERE cari_kod = old_cari_kod;
        END IF;
        
        RETURN OLD;
    END IF;
    
    IF TG_OP = 'INSERT' THEN
        new_cari_kod := TRIM(NEW.cari_kod);
        new_cari_unvan := TRIM(NEW.cari_unvan);
        new_para_birimi := COALESCE(TRIM(NEW.cari_doviz_cinsi), 'TL');
        
        -- Only process if cari_kod exists and is not empty
        IF new_cari_kod IS NOT NULL AND new_cari_kod <> '' THEN
            -- Insert cari if it doesn't exist
            INSERT INTO cariler (cari_kod, cari_unvan, para_birimi, record_count, is_active, created_at, updated_at)
            VALUES (new_cari_kod, new_cari_unvan, new_para_birimi, 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            ON CONFLICT (cari_kod) DO UPDATE SET
                cari_unvan = EXCLUDED.cari_unvan,
                para_birimi = EXCLUDED.para_birimi,
                is_active = true,
                updated_at = CURRENT_TIMESTAMP;
        END IF;
        
        RETURN NEW;
    END IF;
    
    IF TG_OP = 'UPDATE' THEN
        old_cari_kod := TRIM(OLD.cari_kod);
        new_cari_kod := TRIM(NEW.cari_kod);
        new_cari_unvan := TRIM(NEW.cari_unvan);
        new_para_birimi := COALESCE(TRIM(NEW.cari_doviz_cinsi), 'TL');
        
        -- Handle cari_kod change
        IF old_cari_kod IS NOT NULL AND old_cari_kod <> '' AND 
           (new_cari_kod IS NULL OR new_cari_kod = '' OR old_cari_kod <> new_cari_kod) THEN
            -- Mark old cari as inactive
            UPDATE cariler 
            SET is_active = false,
                updated_at = CURRENT_TIMESTAMP
            WHERE cari_kod = old_cari_kod;
        END IF;
        
        -- Handle new or updated cari
        IF new_cari_kod IS NOT NULL AND new_cari_kod <> '' THEN
            -- Insert or update cari
            INSERT INTO cariler (cari_kod, cari_unvan, para_birimi, record_count, is_active, created_at, updated_at)
            VALUES (new_cari_kod, new_cari_unvan, new_para_birimi, 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            ON CONFLICT (cari_kod) DO UPDATE SET
                cari_unvan = EXCLUDED.cari_unvan,
                para_birimi = EXCLUDED.para_birimi,
                is_active = true,
                updated_at = CURRENT_TIMESTAMP;
        END IF;
        
        RETURN NEW;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
CREATE TRIGGER trigger_cari_sync
    AFTER INSERT OR UPDATE OR DELETE ON raw_cariler
    FOR EACH ROW
    EXECUTE FUNCTION handle_cari_change();

-- =========================================
-- 6. INITIAL DATA POPULATION
-- =========================================

-- Insert all existing cariler with their details
INSERT INTO cariler (cari_kod, cari_unvan, para_birimi, record_count, is_active, created_at, updated_at)
SELECT 
    TRIM(cari_kod) as cari_kod,
    TRIM(cari_unvan) as cari_unvan,
    COALESCE(TRIM(cari_doviz_cinsi), 'TL') as para_birimi,
    1 as record_count,  -- Default count, will be updated when transaction tables are ready
    true as is_active,
    CURRENT_TIMESTAMP as created_at,
    CURRENT_TIMESTAMP as updated_at
FROM raw_cariler
WHERE cari_kod IS NOT NULL AND TRIM(cari_kod) <> ''
ORDER BY cari_kod;

-- =========================================
-- 7. CREATE MAINTENANCE FUNCTIONS
-- =========================================

-- Function for manual cleanup of inactive cariler
CREATE OR REPLACE FUNCTION cleanup_inactive_cariler(days_threshold INTEGER DEFAULT 90)
RETURNS void AS $$
BEGIN
    UPDATE cariler 
    SET is_active = false,
        updated_at = CURRENT_TIMESTAMP
    WHERE record_count = 0 
      AND is_active = true
      AND updated_at < (CURRENT_TIMESTAMP - INTERVAL '1 day' * days_threshold);
      
    RAISE NOTICE 'Cleaned up inactive cariler older than % days', days_threshold;
END;
$$ LANGUAGE plpgsql;

-- Function to get cari statistics
CREATE OR REPLACE FUNCTION get_cari_statistics()
RETURNS TABLE(
    total_cariler BIGINT,
    active_cariler BIGINT,
    inactive_cariler BIGINT,
    tl_cariler BIGINT,
    usd_cariler BIGINT,
    eur_cariler BIGINT,
    other_currency_cariler BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_cariler,
        COUNT(*) FILTER (WHERE is_active = true) as active_cariler,
        COUNT(*) FILTER (WHERE is_active = false) as inactive_cariler,
        COUNT(*) FILTER (WHERE para_birimi = 'TL') as tl_cariler,
        COUNT(*) FILTER (WHERE para_birimi = 'USD') as usd_cariler,
        COUNT(*) FILTER (WHERE para_birimi = 'EUR') as eur_cariler,
        COUNT(*) FILTER (WHERE para_birimi NOT IN ('TL', 'USD', 'EUR')) as other_currency_cariler
    FROM cariler;
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 8. GRANT PERMISSIONS
-- =========================================

-- Grant necessary permissions (adjust user as needed)
GRANT SELECT ON cariler TO postgres;
GRANT INSERT, UPDATE ON cariler TO postgres;
GRANT USAGE ON SEQUENCE cariler_id_seq TO postgres;

-- =========================================
-- 9. CREATE PERFORMANCE MONITORING VIEWS
-- =========================================

-- View for cari performance monitoring
CREATE OR REPLACE VIEW v_cari_performance AS
SELECT 
    c.cari_kod,
    c.cari_unvan,
    c.para_birimi,
    c.record_count,
    c.is_active,
    c.created_at,
    c.updated_at,
    CASE 
        WHEN c.para_birimi = 'TL' THEN 'Türk Lirası'
        WHEN c.para_birimi = 'USD' THEN 'Amerikan Doları'
        WHEN c.para_birimi = 'EUR' THEN 'Euro'
        ELSE 'Diğer'
    END as para_birimi_aciklama
FROM cariler c
WHERE c.is_active = true
ORDER BY c.cari_unvan;

-- =========================================
-- 10. VALIDATION QUERIES
-- =========================================

-- Verify data integrity
DO $$
DECLARE
    cariler_total INTEGER;
    raw_cariler_unique INTEGER;
    mismatch_found BOOLEAN := false;
BEGIN
    -- Count cariler in our table
    SELECT COUNT(*) INTO cariler_total FROM cariler WHERE is_active = true;
    
    -- Count unique cariler in source table
    SELECT COUNT(DISTINCT TRIM(cari_kod)) INTO raw_cariler_unique 
    FROM raw_cariler 
    WHERE cari_kod IS NOT NULL AND TRIM(cari_kod) <> '';
    
    -- Check for mismatches
    IF cariler_total <> raw_cariler_unique THEN
        mismatch_found := true;
    END IF;
    
    -- Report results
    RAISE NOTICE '=== CARILER TABLE VALIDATION ===';
    RAISE NOTICE 'Active cariler in cariler table: %', cariler_total;
    RAISE NOTICE 'Unique cariler in raw_cariler: %', raw_cariler_unique;
    RAISE NOTICE 'Data integrity check: %', CASE WHEN mismatch_found THEN 'MISMATCH FOUND' ELSE 'PASSED' END;
    RAISE NOTICE '================================';
END;
$$;

-- Show sample data
SELECT 'Cariler Table Sample:' as section;
SELECT cari_kod, cari_unvan, para_birimi, is_active, created_at 
FROM cariler 
ORDER BY cari_kod 
LIMIT 10;

-- Show statistics
SELECT 'Cari Statistics:' as section;
SELECT * FROM get_cari_statistics();

-- Performance test query examples
SELECT 'Performance Test Queries:' as section;
EXPLAIN (ANALYZE, BUFFERS) 
SELECT * FROM cariler WHERE is_active = true ORDER BY cari_unvan LIMIT 20;

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM cariler WHERE cari_unvan ILIKE '%bilgisayar%' AND is_active = true;

-- =========================================
-- API QUERY EXAMPLES FOR BACKEND
-- =========================================

-- Example 1: Get active cariler with pagination
/*
SELECT 
    id,
    cari_kod,
    cari_unvan,
    para_birimi,
    record_count,
    is_active
FROM cariler
WHERE is_active = true
ORDER BY cari_unvan
LIMIT 50 OFFSET 0;
*/

-- Example 2: Search cariler by name
/*
SELECT 
    id,
    cari_kod,
    cari_unvan,
    para_birimi,
    record_count,
    is_active
FROM cariler
WHERE is_active = true 
  AND cari_unvan ILIKE '%search_term%'
ORDER BY 
    CASE 
        WHEN cari_unvan ILIKE 'search_term%' THEN 1
        ELSE 2
    END,
    cari_unvan
LIMIT 50;
*/

-- Example 3: Filter by currency
/*
SELECT 
    id,
    cari_kod,
    cari_unvan,
    para_birimi,
    record_count,
    is_active
FROM cariler
WHERE is_active = true 
  AND para_birimi = 'USD'
ORDER BY cari_unvan
LIMIT 50;
*/

-- =========================================
-- IMPLEMENTATION COMPLETE
-- =========================================

-- Final status message
DO $$
BEGIN
    RAISE NOTICE '=== CARILER TABLE IMPLEMENTATION COMPLETE ===';
    RAISE NOTICE 'Created: cariler table with auto-sync triggers';
    RAISE NOTICE 'Indexes: 7 performance indexes created';
    RAISE NOTICE 'Functions: 5 maintenance functions created';
    RAISE NOTICE 'Triggers: Auto-sync trigger on raw_cariler';
    RAISE NOTICE 'Views: Performance monitoring view created';
    RAISE NOTICE 'Terminology: Cari = Accounting parties (customers + suppliers + end users)';
    RAISE NOTICE '================================================';
END;
$$;