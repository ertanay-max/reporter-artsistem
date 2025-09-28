-- ============================================================================
-- Category Filtering System - Phase 1 Implementation
-- Database Schema and Real-time Sync Infrastructure
-- ============================================================================
-- Created: 2025-09-27
-- Purpose: Implement hierarchical category system with real-time sync
-- Data Volume: 5,388 stock records, 17 Cat1, 119 Cat2, 145 Cat3, 177 brands
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. MAIN CATEGORIES TABLE
-- ============================================================================
-- Primary table for category-stock relationships with optimized structure

CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    sto_kod VARCHAR(50) NOT NULL,
    sto_marka VARCHAR(100),
    kategori_1 VARCHAR(255) NOT NULL,
    kategori_2 VARCHAR(255),
    kategori_3 VARCHAR(255),
    
    -- Metadata fields
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    source_updated_at TIMESTAMP,
    
    -- Constraints
    CONSTRAINT categories_sto_kod_unique UNIQUE(sto_kod),
    CONSTRAINT categories_kategori_1_not_empty CHECK (kategori_1 IS NOT NULL AND LENGTH(TRIM(kategori_1)) > 0)
);

-- Add table comment
COMMENT ON TABLE categories IS 'Main category-stock relationship table with hierarchical category data from raw_stoklar';
COMMENT ON COLUMN categories.sto_kod IS 'Stock code - unique identifier from raw_stoklar';
COMMENT ON COLUMN categories.sto_marka IS 'Brand name from raw_stoklar';
COMMENT ON COLUMN categories.kategori_1 IS 'Level 1 category (always required)';
COMMENT ON COLUMN categories.kategori_2 IS 'Level 2 category (optional)';
COMMENT ON COLUMN categories.kategori_3 IS 'Level 3 category (optional)';
COMMENT ON COLUMN categories.source_updated_at IS 'Timestamp from source raw_stoklar table';

-- ============================================================================
-- 2. CATEGORY HIERARCHY TABLE
-- ============================================================================
-- Normalized table for efficient hierarchical category queries

CREATE TABLE IF NOT EXISTS category_hierarchy (
    id SERIAL PRIMARY KEY,
    level INTEGER NOT NULL,
    parent_id INTEGER,
    name VARCHAR(255) NOT NULL,
    full_path VARCHAR(500),
    slug VARCHAR(255),
    item_count INTEGER DEFAULT 0,
    
    -- Metadata
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Constraints
    CONSTRAINT category_hierarchy_level_check CHECK (level IN (1, 2, 3)),
    CONSTRAINT category_hierarchy_parent_level_check CHECK (
        (level = 1 AND parent_id IS NULL) OR
        (level > 1 AND parent_id IS NOT NULL)
    ),
    CONSTRAINT category_hierarchy_unique_entry UNIQUE(level, name, parent_id)
);

-- Add foreign key constraint for parent relationships
ALTER TABLE category_hierarchy 
ADD CONSTRAINT category_hierarchy_parent_fk 
FOREIGN KEY (parent_id) REFERENCES category_hierarchy(id) ON DELETE CASCADE;

-- Add table comment
COMMENT ON TABLE category_hierarchy IS 'Normalized hierarchical category structure for optimized filtering';
COMMENT ON COLUMN category_hierarchy.level IS 'Category level: 1=top, 2=mid, 3=bottom';
COMMENT ON COLUMN category_hierarchy.parent_id IS 'Reference to parent category (NULL for level 1)';
COMMENT ON COLUMN category_hierarchy.full_path IS 'Complete hierarchical path for breadcrumbs';
COMMENT ON COLUMN category_hierarchy.slug IS 'URL-friendly version of category name';
COMMENT ON COLUMN category_hierarchy.item_count IS 'Number of products in this category';

-- ============================================================================
-- 3. OPTIMIZED INDEXES
-- ============================================================================
-- Performance indexes for category filtering and hierarchical queries

-- Primary lookup indexes for categories table
CREATE INDEX IF NOT EXISTS idx_categories_sto_kod ON categories(sto_kod);
CREATE INDEX IF NOT EXISTS idx_categories_sto_marka ON categories(sto_marka);
CREATE INDEX IF NOT EXISTS idx_categories_kategori_1 ON categories(kategori_1);
CREATE INDEX IF NOT EXISTS idx_categories_kategori_2 ON categories(kategori_2) WHERE kategori_2 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_categories_kategori_3 ON categories(kategori_3) WHERE kategori_3 IS NOT NULL;

-- Composite indexes for multi-level category filtering
CREATE INDEX IF NOT EXISTS idx_categories_brand_cat1 ON categories(sto_marka, kategori_1);
CREATE INDEX IF NOT EXISTS idx_categories_cat1_cat2 ON categories(kategori_1, kategori_2) WHERE kategori_2 IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_categories_cat1_cat2_cat3 ON categories(kategori_1, kategori_2, kategori_3) WHERE kategori_2 IS NOT NULL AND kategori_3 IS NOT NULL;

-- Time-based indexes for sync operations
CREATE INDEX IF NOT EXISTS idx_categories_created_at ON categories(created_at);
CREATE INDEX IF NOT EXISTS idx_categories_updated_at ON categories(updated_at);

-- Hierarchy table indexes
CREATE INDEX IF NOT EXISTS idx_category_hierarchy_level ON category_hierarchy(level);
CREATE INDEX IF NOT EXISTS idx_category_hierarchy_parent_id ON category_hierarchy(parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_category_hierarchy_name ON category_hierarchy(name);
CREATE INDEX IF NOT EXISTS idx_category_hierarchy_slug ON category_hierarchy(slug) WHERE slug IS NOT NULL;

-- Composite index for hierarchy traversal
CREATE INDEX IF NOT EXISTS idx_category_hierarchy_level_parent ON category_hierarchy(level, parent_id);

-- ============================================================================
-- 4. HELPER FUNCTIONS
-- ============================================================================

-- Function to generate URL-friendly slugs
CREATE OR REPLACE FUNCTION generate_category_slug(category_name VARCHAR)
RETURNS VARCHAR AS $$
BEGIN
    RETURN LOWER(
        TRIM(
            REGEXP_REPLACE(
                REGEXP_REPLACE(
                    REGEXP_REPLACE(category_name, '[çÇ]', 'c', 'g'),
                    '[ğĞ]', 'g', 'g'
                ),
                '[ıİ]', 'i', 'g'
            )
        )
    );
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to build full category path
CREATE OR REPLACE FUNCTION build_category_path(
    cat1 VARCHAR DEFAULT NULL,
    cat2 VARCHAR DEFAULT NULL, 
    cat3 VARCHAR DEFAULT NULL
) RETURNS VARCHAR AS $$
BEGIN
    IF cat3 IS NOT NULL AND cat2 IS NOT NULL THEN
        RETURN cat1 || ' > ' || cat2 || ' > ' || cat3;
    ELSIF cat2 IS NOT NULL THEN
        RETURN cat1 || ' > ' || cat2;
    ELSE
        RETURN cat1;
    END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to update category item counts
CREATE OR REPLACE FUNCTION update_category_counts()
RETURNS VOID AS $$
BEGIN
    -- Update counts for all hierarchy levels
    UPDATE category_hierarchy SET item_count = (
        SELECT COUNT(*)
        FROM categories c
        WHERE 
            (category_hierarchy.level = 1 AND c.kategori_1 = category_hierarchy.name) OR
            (category_hierarchy.level = 2 AND c.kategori_2 = category_hierarchy.name AND 
             c.kategori_1 = (SELECT name FROM category_hierarchy p WHERE p.id = category_hierarchy.parent_id)) OR
            (category_hierarchy.level = 3 AND c.kategori_3 = category_hierarchy.name AND
             c.kategori_2 = (SELECT name FROM category_hierarchy p WHERE p.id = category_hierarchy.parent_id))
    );
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 5. REAL-TIME SYNC TRIGGER FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION sync_categories_from_stoklar()
RETURNS TRIGGER AS $$
BEGIN
    -- Handle INSERT and UPDATE operations
    IF TG_OP = 'INSERT' OR TG_OP = 'UPDATE' THEN
        -- Upsert into categories table
        INSERT INTO categories (
            sto_kod,
            sto_marka,
            kategori_1,
            kategori_2,
            kategori_3,
            created_at,
            updated_at,
            source_updated_at
        ) VALUES (
            NEW.sto_kod,
            NEW.sto_marka,
            NEW.sto_kat1_adi,
            NULLIF(TRIM(NEW.sto_kat2_adi), ''),
            NULLIF(TRIM(NEW.sto_kat3_adi), ''),
            CASE WHEN TG_OP = 'INSERT' THEN NOW() ELSE (SELECT created_at FROM categories WHERE sto_kod = NEW.sto_kod) END,
            NOW(),
            COALESCE(NEW.created_at, NOW())
        )
        ON CONFLICT (sto_kod) DO UPDATE SET
            sto_marka = EXCLUDED.sto_marka,
            kategori_1 = EXCLUDED.kategori_1,
            kategori_2 = EXCLUDED.kategori_2,
            kategori_3 = EXCLUDED.kategori_3,
            updated_at = NOW(),
            source_updated_at = EXCLUDED.source_updated_at;

        RETURN NEW;
    END IF;

    -- Handle DELETE operations
    IF TG_OP = 'DELETE' THEN
        DELETE FROM categories WHERE sto_kod = OLD.sto_kod;
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 6. CREATE REAL-TIME SYNC TRIGGER
-- ============================================================================

-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS trg_sync_categories_from_stoklar ON raw_stoklar;

-- Create the trigger
CREATE TRIGGER trg_sync_categories_from_stoklar
    AFTER INSERT OR UPDATE OR DELETE ON raw_stoklar
    FOR EACH ROW
    EXECUTE FUNCTION sync_categories_from_stoklar();

COMMENT ON TRIGGER trg_sync_categories_from_stoklar ON raw_stoklar IS 
'Real-time sync trigger to maintain categories table when raw_stoklar changes';

-- ============================================================================
-- 7. INITIAL DATA MIGRATION
-- ============================================================================

-- Migrate existing data from raw_stoklar to categories
INSERT INTO categories (
    sto_kod,
    sto_marka,
    kategori_1,
    kategori_2,
    kategori_3,
    created_at,
    updated_at,
    source_updated_at
)
SELECT 
    sto_kod,
    sto_marka,
    sto_kat1_adi,
    NULLIF(TRIM(sto_kat2_adi), ''),
    NULLIF(TRIM(sto_kat3_adi), ''),
    NOW(),
    NOW(),
    COALESCE(created_at, NOW())
FROM raw_stoklar
WHERE sto_kod IS NOT NULL 
  AND sto_kat1_adi IS NOT NULL 
  AND LENGTH(TRIM(sto_kat1_adi)) > 0
ON CONFLICT (sto_kod) DO NOTHING;

-- ============================================================================
-- 8. POPULATE CATEGORY HIERARCHY
-- ============================================================================

-- Insert Level 1 categories
INSERT INTO category_hierarchy (level, parent_id, name, full_path, slug, created_at, updated_at)
SELECT DISTINCT
    1,
    NULL::INTEGER,
    kategori_1,
    kategori_1,
    generate_category_slug(kategori_1),
    NOW(),
    NOW()
FROM categories
WHERE kategori_1 IS NOT NULL
ON CONFLICT (level, name, parent_id) DO NOTHING;

-- Insert Level 2 categories
INSERT INTO category_hierarchy (level, parent_id, name, full_path, slug, created_at, updated_at)
SELECT DISTINCT
    2,
    h1.id,
    c.kategori_2,
    build_category_path(c.kategori_1, c.kategori_2),
    generate_category_slug(c.kategori_2),
    NOW(),
    NOW()
FROM categories c
JOIN category_hierarchy h1 ON h1.name = c.kategori_1 AND h1.level = 1
WHERE c.kategori_2 IS NOT NULL
ON CONFLICT (level, name, parent_id) DO NOTHING;

-- Insert Level 3 categories
INSERT INTO category_hierarchy (level, parent_id, name, full_path, slug, created_at, updated_at)
SELECT DISTINCT
    3,
    h2.id,
    c.kategori_3,
    build_category_path(c.kategori_1, c.kategori_2, c.kategori_3),
    generate_category_slug(c.kategori_3),
    NOW(),
    NOW()
FROM categories c
JOIN category_hierarchy h1 ON h1.name = c.kategori_1 AND h1.level = 1
JOIN category_hierarchy h2 ON h2.name = c.kategori_2 AND h2.level = 2 AND h2.parent_id = h1.id
WHERE c.kategori_3 IS NOT NULL
ON CONFLICT (level, name, parent_id) DO NOTHING;

-- Update item counts for all categories
SELECT update_category_counts();

-- ============================================================================
-- 9. PERFORMANCE VALIDATION QUERIES
-- ============================================================================

-- Create view for performance testing
CREATE OR REPLACE VIEW v_category_performance_test AS
SELECT 
    'categories_total' as metric,
    COUNT(*) as value,
    'Total records in categories table' as description
FROM categories

UNION ALL

SELECT 
    'hierarchy_total' as metric,
    COUNT(*) as value,
    'Total records in category_hierarchy table' as description
FROM category_hierarchy

UNION ALL

SELECT 
    'level_1_categories' as metric,
    COUNT(*) as value,
    'Level 1 categories count' as description
FROM category_hierarchy WHERE level = 1

UNION ALL

SELECT 
    'level_2_categories' as metric,
    COUNT(*) as value,
    'Level 2 categories count' as description
FROM category_hierarchy WHERE level = 2

UNION ALL

SELECT 
    'level_3_categories' as metric,
    COUNT(*) as value,
    'Level 3 categories count' as description
FROM category_hierarchy WHERE level = 3;

-- ============================================================================
-- 10. GRANT PERMISSIONS
-- ============================================================================

-- Grant appropriate permissions for the application
GRANT SELECT, INSERT, UPDATE, DELETE ON categories TO postgres;
GRANT SELECT, INSERT, UPDATE, DELETE ON category_hierarchy TO postgres;
GRANT USAGE, SELECT ON SEQUENCE categories_id_seq TO postgres;
GRANT USAGE, SELECT ON SEQUENCE category_hierarchy_id_seq TO postgres;

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

COMMIT;

-- Verification queries to run after migration
DO $$
BEGIN
    RAISE NOTICE 'Category Filtering Phase 1 Migration Completed Successfully';
    RAISE NOTICE 'Categories table: % records', (SELECT COUNT(*) FROM categories);
    RAISE NOTICE 'Category hierarchy: % records', (SELECT COUNT(*) FROM category_hierarchy);
    RAISE NOTICE 'Level 1 categories: %', (SELECT COUNT(*) FROM category_hierarchy WHERE level = 1);
    RAISE NOTICE 'Level 2 categories: %', (SELECT COUNT(*) FROM category_hierarchy WHERE level = 2);
    RAISE NOTICE 'Level 3 categories: %', (SELECT COUNT(*) FROM category_hierarchy WHERE level = 3);
END $$;