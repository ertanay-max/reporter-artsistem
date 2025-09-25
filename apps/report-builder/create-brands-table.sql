-- Reporter Artsistem - Brands Table Implementation
-- Day 2: Database Schema Development
-- Created: 2024-01-24

-- =========================================
-- 1. CREATE BRANDS TABLE
-- =========================================

DROP TABLE IF EXISTS brands CASCADE;

CREATE TABLE brands (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    is_active BOOLEAN DEFAULT true,
    record_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================
-- 2. CREATE INDEXES FOR PERFORMANCE
-- =========================================

-- Primary index for name-based lookups (most common query)
CREATE INDEX idx_brands_name ON brands (name);

-- Index for active brands filtering
CREATE INDEX idx_brands_active ON brands (is_active);

-- Partial index for active brands only (performance optimization)
CREATE INDEX idx_brands_active_name ON brands (name) WHERE is_active = true;

-- Index for sorting by record count
CREATE INDEX idx_brands_record_count ON brands (record_count DESC);

-- Composite index for common filtering and sorting
CREATE INDEX idx_brands_active_count ON brands (is_active, record_count DESC);

-- =========================================
-- 3. CREATE UPDATE TIMESTAMP TRIGGER
-- =========================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_brands_updated_at 
    BEFORE UPDATE ON brands 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- =========================================
-- 4. CREATE SYNC FUNCTIONS
-- =========================================

-- Function to sync brand record counts
CREATE OR REPLACE FUNCTION sync_brand_counts()
RETURNS void AS $$
BEGIN
    -- Update record counts for all brands
    UPDATE brands 
    SET record_count = subq.count_val,
        updated_at = CURRENT_TIMESTAMP
    FROM (
        SELECT sto_marka, COUNT(*) as count_val
        FROM raw_stoklar
        WHERE sto_marka IS NOT NULL AND TRIM(sto_marka) <> ''
        GROUP BY sto_marka
    ) subq
    WHERE brands.name = subq.sto_marka;
    
    -- Mark brands as inactive if they have no records
    UPDATE brands 
    SET is_active = false, 
        updated_at = CURRENT_TIMESTAMP
    WHERE record_count = 0 AND is_active = true;
    
    -- Reactivate brands that have records again
    UPDATE brands 
    SET is_active = true,
        updated_at = CURRENT_TIMESTAMP
    WHERE record_count > 0 AND is_active = false;
    
    RAISE NOTICE 'Brand counts synchronized successfully';
END;
$$ LANGUAGE plpgsql;

-- Function to add new brands
CREATE OR REPLACE FUNCTION add_new_brands()
RETURNS void AS $$
DECLARE
    brand_record RECORD;
    inserted_count INTEGER := 0;
BEGIN
    -- Insert new brands that don't exist yet
    FOR brand_record IN
        SELECT DISTINCT TRIM(sto_marka) as brand_name, COUNT(*) as count_val
        FROM raw_stoklar rs
        WHERE sto_marka IS NOT NULL 
          AND TRIM(sto_marka) <> ''
          AND NOT EXISTS (
              SELECT 1 FROM brands b WHERE b.name = TRIM(rs.sto_marka)
          )
        GROUP BY TRIM(sto_marka)
    LOOP
        INSERT INTO brands (name, record_count, is_active, created_at, updated_at)
        VALUES (
            brand_record.brand_name,
            brand_record.count_val,
            true,
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
        );
        inserted_count := inserted_count + 1;
    END LOOP;
    
    RAISE NOTICE 'Added % new brands', inserted_count;
END;
$$ LANGUAGE plpgsql;

-- Combined sync function
CREATE OR REPLACE FUNCTION sync_brands_complete()
RETURNS void AS $$
BEGIN
    PERFORM add_new_brands();
    PERFORM sync_brand_counts();
    RAISE NOTICE 'Complete brand synchronization finished';
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 5. CREATE AUTO-SYNC TRIGGERS
-- =========================================

-- Function to handle brand changes
CREATE OR REPLACE FUNCTION handle_brand_change()
RETURNS TRIGGER AS $$
DECLARE
    old_brand VARCHAR(255);
    new_brand VARCHAR(255);
BEGIN
    -- Handle different trigger operations
    IF TG_OP = 'DELETE' THEN
        old_brand := TRIM(OLD.sto_marka);
        
        -- Only process if brand exists and is not empty
        IF old_brand IS NOT NULL AND old_brand <> '' THEN
            -- Update record count for the old brand
            UPDATE brands 
            SET record_count = (
                SELECT COUNT(*) FROM raw_stoklar 
                WHERE TRIM(sto_marka) = old_brand
            ),
            updated_at = CURRENT_TIMESTAMP
            WHERE name = old_brand;
            
            -- Mark as inactive if no records left
            UPDATE brands 
            SET is_active = false, updated_at = CURRENT_TIMESTAMP
            WHERE name = old_brand AND record_count = 0;
        END IF;
        
        RETURN OLD;
    END IF;
    
    IF TG_OP = 'INSERT' THEN
        new_brand := TRIM(NEW.sto_marka);
        
        -- Only process if brand exists and is not empty
        IF new_brand IS NOT NULL AND new_brand <> '' THEN
            -- Insert brand if it doesn't exist
            INSERT INTO brands (name, record_count, is_active, created_at, updated_at)
            VALUES (new_brand, 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            ON CONFLICT (name) DO UPDATE SET
                record_count = brands.record_count + 1,
                is_active = true,
                updated_at = CURRENT_TIMESTAMP;
        END IF;
        
        RETURN NEW;
    END IF;
    
    IF TG_OP = 'UPDATE' THEN
        old_brand := TRIM(OLD.sto_marka);
        new_brand := TRIM(NEW.sto_marka);
        
        -- Handle old brand (if it existed and was different)
        IF old_brand IS NOT NULL AND old_brand <> '' AND 
           (new_brand IS NULL OR new_brand = '' OR old_brand <> new_brand) THEN
            UPDATE brands 
            SET record_count = (
                SELECT COUNT(*) FROM raw_stoklar 
                WHERE TRIM(sto_marka) = old_brand
            ),
            updated_at = CURRENT_TIMESTAMP
            WHERE name = old_brand;
            
            -- Mark as inactive if no records left
            UPDATE brands 
            SET is_active = false, updated_at = CURRENT_TIMESTAMP
            WHERE name = old_brand AND record_count = 0;
        END IF;
        
        -- Handle new brand (if it exists and is different)
        IF new_brand IS NOT NULL AND new_brand <> '' AND 
           (old_brand IS NULL OR old_brand = '' OR old_brand <> new_brand) THEN
            -- Insert or update new brand
            INSERT INTO brands (name, record_count, is_active, created_at, updated_at)
            VALUES (new_brand, 1, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            ON CONFLICT (name) DO UPDATE SET
                record_count = (
                    SELECT COUNT(*) FROM raw_stoklar 
                    WHERE TRIM(sto_marka) = new_brand
                ),
                is_active = true,
                updated_at = CURRENT_TIMESTAMP;
        END IF;
        
        RETURN NEW;
    END IF;
    
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger
CREATE TRIGGER trigger_brand_sync
    AFTER INSERT OR UPDATE OR DELETE ON raw_stoklar
    FOR EACH ROW
    EXECUTE FUNCTION handle_brand_change();

-- =========================================
-- 6. INITIAL DATA POPULATION
-- =========================================

-- Insert all existing brands with their counts
INSERT INTO brands (name, record_count, is_active, created_at, updated_at)
SELECT 
    TRIM(sto_marka) as brand_name,
    COUNT(*) as count_val,
    true as is_active,
    CURRENT_TIMESTAMP as created_at,
    CURRENT_TIMESTAMP as updated_at
FROM raw_stoklar
WHERE sto_marka IS NOT NULL AND TRIM(sto_marka) <> ''
GROUP BY TRIM(sto_marka)
ORDER BY brand_name;

-- =========================================
-- 7. CREATE MAINTENANCE FUNCTIONS
-- =========================================

-- Function for manual cleanup of inactive brands
CREATE OR REPLACE FUNCTION cleanup_inactive_brands(days_threshold INTEGER DEFAULT 90)
RETURNS void AS $$
BEGIN
    UPDATE brands 
    SET is_active = false,
        updated_at = CURRENT_TIMESTAMP
    WHERE record_count = 0 
      AND is_active = true
      AND updated_at < (CURRENT_TIMESTAMP - INTERVAL '1 day' * days_threshold);
      
    RAISE NOTICE 'Cleaned up inactive brands older than % days', days_threshold;
END;
$$ LANGUAGE plpgsql;

-- Function to get brand statistics
CREATE OR REPLACE FUNCTION get_brand_statistics()
RETURNS TABLE(
    total_brands BIGINT,
    active_brands BIGINT,
    inactive_brands BIGINT,
    total_records BIGINT,
    avg_records_per_brand NUMERIC,
    most_popular_brand VARCHAR,
    most_popular_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_brands,
        COUNT(*) FILTER (WHERE is_active = true) as active_brands,
        COUNT(*) FILTER (WHERE is_active = false) as inactive_brands,
        SUM(record_count) as total_records,
        AVG(record_count) as avg_records_per_brand,
        (SELECT name FROM brands ORDER BY record_count DESC LIMIT 1) as most_popular_brand,
        (SELECT record_count FROM brands ORDER BY record_count DESC LIMIT 1) as most_popular_count
    FROM brands;
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 8. GRANT PERMISSIONS
-- =========================================

-- Grant necessary permissions (adjust user as needed)
GRANT SELECT ON brands TO postgres;
GRANT INSERT, UPDATE ON brands TO postgres;
GRANT USAGE ON SEQUENCE brands_id_seq TO postgres;

-- =========================================
-- 9. CREATE PERFORMANCE MONITORING VIEWS
-- =========================================

-- View for brand performance monitoring
CREATE OR REPLACE VIEW v_brand_performance AS
SELECT 
    b.name,
    b.record_count,
    b.is_active,
    b.created_at,
    b.updated_at,
    CASE 
        WHEN b.record_count = 0 THEN 'No Records'
        WHEN b.record_count < 10 THEN 'Low Volume'
        WHEN b.record_count < 100 THEN 'Medium Volume'
        ELSE 'High Volume'
    END as volume_category,
    ROUND((b.record_count * 100.0 / total_stats.total_records), 2) as percentage_share
FROM brands b
CROSS JOIN (
    SELECT SUM(record_count) as total_records
    FROM brands
    WHERE is_active = true
) total_stats
WHERE b.is_active = true
ORDER BY b.record_count DESC;

-- =========================================
-- 10. VALIDATION QUERIES
-- =========================================

-- Verify data integrity
DO $$
DECLARE
    brands_total INTEGER;
    stoklar_unique INTEGER;
    mismatch_found BOOLEAN := false;
BEGIN
    -- Count brands in our table
    SELECT COUNT(*) INTO brands_total FROM brands WHERE is_active = true;
    
    -- Count unique brands in source table
    SELECT COUNT(DISTINCT TRIM(sto_marka)) INTO stoklar_unique 
    FROM raw_stoklar 
    WHERE sto_marka IS NOT NULL AND TRIM(sto_marka) <> '';
    
    -- Check for mismatches
    IF brands_total <> stoklar_unique THEN
        mismatch_found := true;
    END IF;
    
    -- Report results
    RAISE NOTICE '=== BRANDS TABLE VALIDATION ===';
    RAISE NOTICE 'Active brands in brands table: %', brands_total;
    RAISE NOTICE 'Unique brands in raw_stoklar: %', stoklar_unique;
    RAISE NOTICE 'Data integrity check: %', CASE WHEN mismatch_found THEN 'MISMATCH FOUND' ELSE 'PASSED' END;
    RAISE NOTICE '================================';
END;
$$;

-- Show sample data
SELECT 'Brand Table Sample:' as section;
SELECT name, record_count, is_active, created_at 
FROM brands 
ORDER BY record_count DESC 
LIMIT 10;

-- Show statistics
SELECT 'Brand Statistics:' as section;
SELECT * FROM get_brand_statistics();

-- Performance test query examples
SELECT 'Performance Test Queries:' as section;
EXPLAIN (ANALYZE, BUFFERS) 
SELECT * FROM brands WHERE is_active = true ORDER BY name LIMIT 20;

EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM brands WHERE name ILIKE '%asus%' AND is_active = true;

-- =========================================
-- IMPLEMENTATION COMPLETE
-- =========================================

RAISE NOTICE '=== BRANDS TABLE IMPLEMENTATION COMPLETE ===';
RAISE NOTICE 'Created: brands table with auto-sync triggers';
RAISE NOTICE 'Indexes: 5 performance indexes created';
RAISE NOTICE 'Functions: 5 maintenance functions created';
RAISE NOTICE 'Triggers: Auto-sync trigger on raw_stoklar';
RAISE NOTICE 'Views: Performance monitoring view created';
RAISE NOTICE '================================================';