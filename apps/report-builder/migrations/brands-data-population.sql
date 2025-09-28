-- Brands Data Population Script
-- Updates brands table with current data from raw_stoklar
-- Ensures brands with products are marked as active
-- Version: 1.0.0
-- Date: 2025-09-27

-- ============================================================================
-- STEP 1: Update existing brands with current record counts
-- ============================================================================

UPDATE brands 
SET 
    record_count = subquery.product_count,
    is_active = CASE 
        WHEN subquery.product_count > 0 THEN true 
        ELSE false 
    END,
    updated_at = CURRENT_TIMESTAMP
FROM (
    SELECT 
        sto_marka,
        COUNT(*) as product_count
    FROM raw_stoklar 
    WHERE sto_marka IS NOT NULL 
      AND sto_marka <> ''
      AND TRIM(sto_marka) <> ''
    GROUP BY sto_marka
) AS subquery
WHERE LOWER(TRIM(brands.name)) = LOWER(TRIM(subquery.sto_marka));

-- ============================================================================
-- STEP 2: Insert new brands that don't exist in brands table
-- ============================================================================

INSERT INTO brands (name, record_count, is_active, created_at, updated_at)
SELECT 
    TRIM(sto_marka) as brand_name,
    COUNT(*) as product_count,
    true as is_active,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM raw_stoklar 
WHERE sto_marka IS NOT NULL 
  AND sto_marka <> ''
  AND TRIM(sto_marka) <> ''
  AND LOWER(TRIM(sto_marka)) NOT IN (
      SELECT LOWER(TRIM(name)) FROM brands
  )
GROUP BY TRIM(sto_marka)
HAVING COUNT(*) > 0;

-- ============================================================================
-- STEP 3: Deactivate brands that no longer have products
-- ============================================================================

UPDATE brands 
SET 
    is_active = false,
    record_count = 0,
    updated_at = CURRENT_TIMESTAMP
WHERE id NOT IN (
    SELECT DISTINCT b.id
    FROM brands b
    INNER JOIN raw_stoklar rs ON LOWER(TRIM(b.name)) = LOWER(TRIM(rs.sto_marka))
    WHERE rs.sto_marka IS NOT NULL 
      AND rs.sto_marka <> ''
      AND TRIM(rs.sto_marka) <> ''
);

-- ============================================================================
-- STEP 4: Clean up duplicate brands (case-insensitive)
-- ============================================================================

-- Mark duplicate brands as inactive (keep the one with highest ID)
WITH duplicate_brands AS (
    SELECT 
        LOWER(TRIM(name)) as normalized_name,
        COUNT(*) as brand_count,
        MAX(id) as keep_id
    FROM brands
    GROUP BY LOWER(TRIM(name))
    HAVING COUNT(*) > 1
)
UPDATE brands 
SET 
    is_active = false,
    updated_at = CURRENT_TIMESTAMP
WHERE EXISTS (
    SELECT 1 FROM duplicate_brands db
    WHERE LOWER(TRIM(brands.name)) = db.normalized_name
      AND brands.id <> db.keep_id
);

-- ============================================================================
-- STEP 5: Update statistics and verification
-- ============================================================================

-- Create a summary view for verification
DO $$ 
DECLARE
    total_brands INTEGER;
    active_brands INTEGER;
    total_products INTEGER;
    brands_with_products INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_brands FROM brands;
    SELECT COUNT(*) INTO active_brands FROM brands WHERE is_active = true;
    SELECT COUNT(DISTINCT sto_marka) INTO brands_with_products 
    FROM raw_stoklar 
    WHERE sto_marka IS NOT NULL AND sto_marka <> '' AND TRIM(sto_marka) <> '';
    SELECT SUM(record_count) INTO total_products FROM brands WHERE is_active = true;
    
    RAISE NOTICE '============================================================================';
    RAISE NOTICE 'BRANDS DATA POPULATION COMPLETED';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE 'Total brands in table: %', total_brands;
    RAISE NOTICE 'Active brands: %', active_brands;
    RAISE NOTICE 'Brands with products in raw_stoklar: %', brands_with_products;
    RAISE NOTICE 'Total products across active brands: %', total_products;
    RAISE NOTICE '============================================================================';
    
    -- Log completion
    INSERT INTO sync_logs (operation_type, table_name, status, message, created_at)
    VALUES (
        'BRANDS_POPULATION',
        'brands',
        'SUCCESS',
        FORMAT('Updated brands table: %s total, %s active brands with %s total products', 
               total_brands, active_brands, total_products),
        CURRENT_TIMESTAMP
    );
END $$;

-- ============================================================================
-- VERIFICATION QUERIES (for manual checking)
-- ============================================================================

-- Top 10 brands by product count
-- SELECT name, record_count, is_active 
-- FROM brands 
-- WHERE is_active = true 
-- ORDER BY record_count DESC 
-- LIMIT 10;

-- Brands that exist in raw_stoklar but not active in brands table
-- SELECT DISTINCT rs.sto_marka, COUNT(*) as product_count
-- FROM raw_stoklar rs
-- LEFT JOIN brands b ON LOWER(TRIM(b.name)) = LOWER(TRIM(rs.sto_marka)) AND b.is_active = true
-- WHERE rs.sto_marka IS NOT NULL 
--   AND rs.sto_marka <> ''
--   AND TRIM(rs.sto_marka) <> ''
--   AND b.id IS NULL
-- GROUP BY rs.sto_marka
-- ORDER BY product_count DESC;