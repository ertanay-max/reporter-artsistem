-- =========================================
-- PERFORMANCE INDEXES FIX
-- Reporter Artsistem - Corrected Column Names
-- Created: 2024-01-25
-- =========================================

-- Set Turkish timezone for consistency
SET timezone = 'Europe/Istanbul';

-- =========================================
-- CORRECTED PERFORMANCE INDEXES FOR EXISTING TABLES
-- =========================================

-- Date-based indexes for satışlar table (90-day retention optimization)
DO $$ 
BEGIN
    -- Check if raw_satislar exists before creating indexes
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_satislar') THEN
        
        -- Drop existing indexes if they exist
        DROP INDEX IF EXISTS idx_raw_satislar_tarih_perf;
        DROP INDEX IF EXISTS idx_raw_satislar_tarih_retention;
        DROP INDEX IF EXISTS idx_raw_satislar_recent;
        
        -- Create optimized date indexes with correct column names
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih_perf 
            ON raw_satislar (tarih DESC, seri, "fatNo");
            
        -- Simple retention index for cleanup operations
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih_retention 
            ON raw_satislar (tarih);
            
        -- Partial index for recent data (most queries) with correct column names
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_recent 
            ON raw_satislar (tarih DESC, "carI_KODU") 
            WHERE tarih >= (CURRENT_DATE - INTERVAL '90 days');
            
        -- Additional performance indexes for common queries
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_cari_tarih 
            ON raw_satislar ("carI_KODU", tarih DESC);
            
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_yil_ay 
            ON raw_satislar (yil, ay, tarih DESC);
            
        RAISE NOTICE 'Created performance indexes for raw_satislar';
    ELSE
        RAISE NOTICE 'raw_satislar table not found, skipping indexes';
    END IF;
END $$;

-- Date-based indexes for alışlar table (90-day retention optimization) 
DO $$ 
BEGIN
    -- Check if raw_alislar exists before creating indexes
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_alislar') THEN
        
        -- Drop existing indexes if they exist
        DROP INDEX IF EXISTS idx_raw_alislar_tarih_perf;
        DROP INDEX IF EXISTS idx_raw_alislar_tarih_retention;
        DROP INDEX IF EXISTS idx_raw_alislar_recent;
        
        -- Create optimized date indexes with correct column names
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih_perf 
            ON raw_alislar (tarih DESC, seri, sira);
            
        -- Simple retention index for cleanup operations
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih_retention 
            ON raw_alislar (tarih);
            
        -- Partial index for recent data (most queries) with date filter
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_recent 
            ON raw_alislar (tarih DESC, "fT_SERI", "fT_SIRA")
            WHERE tarih >= (CURRENT_DATE - INTERVAL '90 days');
            
        -- Additional performance indexes for common queries  
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_yil_ay 
            ON raw_alislar (yil, ay, tarih DESC);
            
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_donem 
            ON raw_alislar (donem, tarih DESC);
            
        RAISE NOTICE 'Created performance indexes for raw_alislar';
    ELSE
        RAISE NOTICE 'raw_alislar table not found, skipping indexes';
    END IF;
END $$;

-- Additional performance indexes for other tables
DO $$ 
BEGIN
    -- Create indexes for raw_stoklar if exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_stoklar') THEN
        
        -- Get sample column to check structure
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'raw_stoklar' AND column_name = 'sto_kod') THEN
            CREATE INDEX IF NOT EXISTS idx_raw_stoklar_kod 
                ON raw_stoklar (sto_kod);
                
            CREATE INDEX IF NOT EXISTS idx_raw_stoklar_isim 
                ON raw_stoklar (sto_isim);
        END IF;
        
        RAISE NOTICE 'Created performance indexes for raw_stoklar';
    END IF;
    
    -- Create indexes for raw_cariler if exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_cariler') THEN
        
        -- Check for common cari column patterns
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'raw_cariler' AND column_name = 'cari_kod') THEN
            CREATE INDEX IF NOT EXISTS idx_raw_cariler_kod 
                ON raw_cariler (cari_kod);
                
            CREATE INDEX IF NOT EXISTS idx_raw_cariler_unvan 
                ON raw_cariler (cari_unvan);
        END IF;
        
        RAISE NOTICE 'Created performance indexes for raw_cariler';
    END IF;
    
    -- Create indexes for raw_envanter if exists
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_envanter') THEN
        
        -- Check for common envanter column patterns
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'raw_envanter' AND column_name = 'stok_kod') THEN
            CREATE INDEX IF NOT EXISTS idx_raw_envanter_stok 
                ON raw_envanter (stok_kod);
        END IF;
        
        RAISE NOTICE 'Created performance indexes for raw_envanter';
    END IF;
END $$;

-- Create composite indexes for sync operations performance
CREATE INDEX IF NOT EXISTS idx_sync_logs_cleanup_perf 
    ON sync_logs (created_at, success) 
    WHERE created_at < (CURRENT_TIMESTAMP - INTERVAL '90 days');

-- Index for finding failed syncs quickly
CREATE INDEX IF NOT EXISTS idx_sync_logs_failures 
    ON sync_logs (table_name, success, start_time DESC) 
    WHERE success = false;

-- Index for monitoring recent activity
CREATE INDEX IF NOT EXISTS idx_sync_logs_recent_activity 
    ON sync_logs (start_time DESC, table_name, status) 
    WHERE start_time >= (CURRENT_TIMESTAMP - INTERVAL '24 hours');

-- =========================================
-- VERIFICATION QUERIES
-- =========================================

-- Check all created indexes
SELECT 
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes 
WHERE schemaname = 'public' 
AND (indexname LIKE '%raw_%' OR indexname LIKE '%sync_%')
ORDER BY tablename, indexname;

-- Report index creation summary
DO $$
DECLARE
    satislar_indexes INTEGER;
    alislar_indexes INTEGER;
    total_indexes INTEGER;
BEGIN
    -- Count indexes for each table
    SELECT COUNT(*) INTO satislar_indexes
    FROM pg_indexes 
    WHERE tablename = 'raw_satislar' 
    AND indexname LIKE 'idx_raw_satislar%';
    
    SELECT COUNT(*) INTO alislar_indexes
    FROM pg_indexes 
    WHERE tablename = 'raw_alislar' 
    AND indexname LIKE 'idx_raw_alislar%';
    
    SELECT COUNT(*) INTO total_indexes
    FROM pg_indexes 
    WHERE schemaname = 'public' 
    AND (indexname LIKE '%raw_%' OR indexname LIKE '%sync_%');
    
    -- Report results
    RAISE NOTICE '=== PERFORMANCE INDEXES CREATION COMPLETE ===';
    RAISE NOTICE 'raw_satislar indexes: %', satislar_indexes;
    RAISE NOTICE 'raw_alislar indexes: %', alislar_indexes;
    RAISE NOTICE 'Total performance indexes: %', total_indexes;
    RAISE NOTICE '================================================';
END $$;