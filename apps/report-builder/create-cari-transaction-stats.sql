-- =========================================
-- CARI TRANSACTION STATISTICS TABLE
-- Phase 1 Database Optimization Implementation
-- =========================================
-- 
-- Purpose: Pre-calculated transaction statistics for efficient reporting
-- Data Sources: raw_alislar (119K), raw_satislar (2.1M), raw_cariler (36K)
-- Performance Target: <5 second recalculation time
-- Turkish Context: Turkish business transaction reporting optimization
--
-- =========================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- =========================================
-- 1. CREATE CARI_TRANSACTION_STATS TABLE
-- =========================================

DROP TABLE IF EXISTS cari_transaction_stats CASCADE;

CREATE TABLE cari_transaction_stats (
    id SERIAL PRIMARY KEY,
    
    -- Cari identification (from raw_cariler)
    cari_kod VARCHAR(50) NOT NULL UNIQUE,
    cari_unvan VARCHAR(255),
    cari_doviz_cinsi VARCHAR(10) DEFAULT 'TL',
    
    -- Transaction statistics
    total_transactions INTEGER DEFAULT 0,
    sales_count INTEGER DEFAULT 0,
    purchases_count INTEGER DEFAULT 0,
    
    -- Recent activity (last 3 months)
    last_3_months_count INTEGER DEFAULT 0,
    last_transaction_date DATE,
    
    -- Status and metadata
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Performance optimization: store calculated values
    sales_amount_total NUMERIC(15,2) DEFAULT 0.00,
    purchases_amount_total NUMERIC(15,2) DEFAULT 0.00,
    last_3_months_amount NUMERIC(15,2) DEFAULT 0.00
);

-- =========================================
-- 2. CREATE PERFORMANCE INDEXES
-- =========================================

-- Primary index for cari_kod lookups (most common query pattern)
CREATE INDEX idx_cari_stats_kod ON cari_transaction_stats (cari_kod);

-- Index for transaction volume sorting (DESC for top performers)
CREATE INDEX idx_cari_stats_total_transactions ON cari_transaction_stats (total_transactions DESC);

-- Index for recent activity analysis
CREATE INDEX idx_cari_stats_last_3_months ON cari_transaction_stats (last_3_months_count DESC);

-- Index for active status filtering (most queries filter by active)
CREATE INDEX idx_cari_stats_active ON cari_transaction_stats (is_active);

-- Partial index for active cariler only (performance optimization)
CREATE INDEX idx_cari_stats_active_kod ON cari_transaction_stats (cari_kod) WHERE is_active = true;

-- Index for last transaction date (temporal analysis)
CREATE INDEX idx_cari_stats_last_date ON cari_transaction_stats (last_transaction_date DESC);

-- Composite index for common filtering patterns
CREATE INDEX idx_cari_stats_active_total ON cari_transaction_stats (is_active, total_transactions DESC);

-- Index for currency-based reporting
CREATE INDEX idx_cari_stats_currency ON cari_transaction_stats (cari_doviz_cinsi);

-- Trigram index for cari_unvan search
CREATE INDEX idx_cari_stats_unvan_trgm ON cari_transaction_stats USING gin (cari_unvan gin_trgm_ops);

-- =========================================
-- 3. CREATE UPDATE TIMESTAMP TRIGGER
-- =========================================

-- Reuse existing function or create if not exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE 'plpgsql';

CREATE TRIGGER update_cari_transaction_stats_updated_at 
    BEFORE UPDATE ON cari_transaction_stats 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- =========================================
-- 4. INITIAL DATA POPULATION FUNCTION
-- =========================================

CREATE OR REPLACE FUNCTION populate_cari_transaction_stats()
RETURNS void AS $$
DECLARE
    start_time TIMESTAMP;
    end_time TIMESTAMP;
    processing_time INTERVAL;
    three_months_ago DATE;
    total_processed INTEGER := 0;
BEGIN
    start_time := CURRENT_TIMESTAMP;
    three_months_ago := CURRENT_DATE - INTERVAL '3 months';
    
    RAISE NOTICE '=== POPULATING CARI TRANSACTION STATS ===';
    RAISE NOTICE 'Start time: %', start_time;
    RAISE NOTICE 'Three months cutoff: %', three_months_ago;
    
    -- Clear existing data
    TRUNCATE cari_transaction_stats;
    
    -- Insert base cari data with calculated transaction statistics
    INSERT INTO cari_transaction_stats (
        cari_kod,
        cari_unvan,
        cari_doviz_cinsi,
        total_transactions,
        sales_count,
        purchases_count,
        last_3_months_count,
        last_transaction_date,
        sales_amount_total,
        purchases_amount_total,
        last_3_months_amount,
        is_active,
        created_at,
        updated_at
    )
    WITH cari_base AS (
        -- Base cari information
        SELECT 
            c.cari_kod,
            c.cari_unvan,
            COALESCE(c.cari_doviz_cinsi, 'TL') as cari_doviz_cinsi
        FROM raw_cariler c
        WHERE c.cari_kod IS NOT NULL 
          AND TRIM(c.cari_kod) <> ''
    ),
    sales_stats AS (
        -- Sales transaction statistics
        SELECT 
            s."carI_KODU" as cari_kod,
            COUNT(*) as sales_count,
            COALESCE(SUM(s."satiS_TUTAR"), 0) as sales_amount_total,
            MAX(s.tarih::DATE) as last_sales_date,
            COUNT(*) FILTER (WHERE s.tarih >= three_months_ago) as sales_last_3m,
            COALESCE(SUM(s."satiS_TUTAR") FILTER (WHERE s.tarih >= three_months_ago), 0) as sales_amount_3m
        FROM raw_satislar s
        WHERE s."carI_KODU" IS NOT NULL 
          AND TRIM(s."carI_KODU") <> ''
          AND s.tarih IS NOT NULL
        GROUP BY s."carI_KODU"
    ),
    purchase_stats AS (
        -- Purchase transaction statistics  
        SELECT 
            a."carI_KOD" as cari_kod,
            COUNT(*) as purchases_count,
            COALESCE(SUM(a."aL_TUTAR"), 0) as purchases_amount_total,
            MAX(a.tarih::DATE) as last_purchase_date,
            COUNT(*) FILTER (WHERE a.tarih >= three_months_ago) as purchases_last_3m,
            COALESCE(SUM(a."aL_TUTAR") FILTER (WHERE a.tarih >= three_months_ago), 0) as purchases_amount_3m
        FROM raw_alislar a
        WHERE a."carI_KOD" IS NOT NULL 
          AND TRIM(a."carI_KOD") <> ''
          AND a.tarih IS NOT NULL
        GROUP BY a."carI_KOD"
    )
    SELECT 
        cb.cari_kod,
        cb.cari_unvan,
        cb.cari_doviz_cinsi,
        -- Total transactions
        COALESCE(ss.sales_count, 0) + COALESCE(ps.purchases_count, 0) as total_transactions,
        COALESCE(ss.sales_count, 0) as sales_count,
        COALESCE(ps.purchases_count, 0) as purchases_count,
        -- Last 3 months statistics
        COALESCE(ss.sales_last_3m, 0) + COALESCE(ps.purchases_last_3m, 0) as last_3_months_count,
        GREATEST(ss.last_sales_date, ps.last_purchase_date) as last_transaction_date,
        -- Amount statistics
        COALESCE(ss.sales_amount_total, 0) as sales_amount_total,
        COALESCE(ps.purchases_amount_total, 0) as purchases_amount_total,
        COALESCE(ss.sales_amount_3m, 0) + COALESCE(ps.purchases_amount_3m, 0) as last_3_months_amount,
        -- Status
        CASE 
            WHEN GREATEST(ss.last_sales_date, ps.last_purchase_date) >= (CURRENT_DATE - INTERVAL '6 months') 
            THEN true 
            ELSE false 
        END as is_active,
        CURRENT_TIMESTAMP as created_at,
        CURRENT_TIMESTAMP as updated_at
    FROM cari_base cb
    LEFT JOIN sales_stats ss ON cb.cari_kod = ss.cari_kod
    LEFT JOIN purchase_stats ps ON cb.cari_kod = ps.cari_kod
    WHERE (COALESCE(ss.sales_count, 0) + COALESCE(ps.purchases_count, 0)) > 0;  -- Only include cariler with transactions
    
    GET DIAGNOSTICS total_processed = ROW_COUNT;
    
    -- Update table statistics
    ANALYZE cari_transaction_stats;
    
    end_time := CURRENT_TIMESTAMP;
    processing_time := end_time - start_time;
    
    RAISE NOTICE 'Processed % cari records', total_processed;
    RAISE NOTICE 'End time: %', end_time;
    RAISE NOTICE 'Processing time: %', processing_time;
    RAISE NOTICE '=== POPULATION COMPLETE ===';
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 5. AUTO-UPDATE TRIGGER FUNCTIONS
-- =========================================

-- Function to recalculate stats for specific cari
CREATE OR REPLACE FUNCTION recalculate_cari_stats(target_cari_kod VARCHAR(50))
RETURNS void AS $$
DECLARE
    three_months_ago DATE;
    stats_record RECORD;
BEGIN
    three_months_ago := CURRENT_DATE - INTERVAL '3 months';
    
    -- Calculate stats for the specific cari
    WITH sales_data AS (
        SELECT 
            COUNT(*) as sales_count,
            COALESCE(SUM("satiS_TUTAR"), 0) as sales_amount_total,
            MAX(tarih::DATE) as last_sales_date,
            COUNT(*) FILTER (WHERE tarih >= three_months_ago) as sales_last_3m,
            COALESCE(SUM("satiS_TUTAR") FILTER (WHERE tarih >= three_months_ago), 0) as sales_amount_3m
        FROM raw_satislar 
        WHERE "carI_KODU" = target_cari_kod
          AND tarih IS NOT NULL
    ),
    purchase_data AS (
        SELECT 
            COUNT(*) as purchases_count,
            COALESCE(SUM("aL_TUTAR"), 0) as purchases_amount_total,
            MAX(tarih::DATE) as last_purchase_date,
            COUNT(*) FILTER (WHERE tarih >= three_months_ago) as purchases_last_3m,
            COALESCE(SUM("aL_TUTAR") FILTER (WHERE tarih >= three_months_ago), 0) as purchases_amount_3m
        FROM raw_alislar 
        WHERE "carI_KOD" = target_cari_kod
          AND tarih IS NOT NULL
    )
    SELECT 
        sd.sales_count,
        sd.sales_amount_total,
        sd.sales_last_3m,
        sd.sales_amount_3m,
        sd.last_sales_date,
        pd.purchases_count,
        pd.purchases_amount_total,
        pd.purchases_last_3m,
        pd.purchases_amount_3m,
        pd.last_purchase_date
    FROM sales_data sd, purchase_data pd
    INTO stats_record;
    
    -- Update or insert the stats record
    INSERT INTO cari_transaction_stats (
        cari_kod,
        total_transactions,
        sales_count,
        purchases_count,
        last_3_months_count,
        last_transaction_date,
        sales_amount_total,
        purchases_amount_total,
        last_3_months_amount,
        is_active,
        created_at,
        updated_at
    ) VALUES (
        target_cari_kod,
        COALESCE(stats_record.sales_count, 0) + COALESCE(stats_record.purchases_count, 0),
        COALESCE(stats_record.sales_count, 0),
        COALESCE(stats_record.purchases_count, 0),
        COALESCE(stats_record.sales_last_3m, 0) + COALESCE(stats_record.purchases_last_3m, 0),
        GREATEST(stats_record.last_sales_date, stats_record.last_purchase_date),
        COALESCE(stats_record.sales_amount_total, 0),
        COALESCE(stats_record.purchases_amount_total, 0),
        COALESCE(stats_record.sales_amount_3m, 0) + COALESCE(stats_record.purchases_amount_3m, 0),
        CASE 
            WHEN GREATEST(stats_record.last_sales_date, stats_record.last_purchase_date) >= (CURRENT_DATE - INTERVAL '6 months')
            THEN true 
            ELSE false 
        END,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP
    ) ON CONFLICT (cari_kod) DO UPDATE SET
        total_transactions = EXCLUDED.total_transactions,
        sales_count = EXCLUDED.sales_count,
        purchases_count = EXCLUDED.purchases_count,
        last_3_months_count = EXCLUDED.last_3_months_count,
        last_transaction_date = EXCLUDED.last_transaction_date,
        sales_amount_total = EXCLUDED.sales_amount_total,
        purchases_amount_total = EXCLUDED.purchases_amount_total,
        last_3_months_amount = EXCLUDED.last_3_months_amount,
        is_active = EXCLUDED.is_active,
        updated_at = CURRENT_TIMESTAMP;
        
END;
$$ LANGUAGE plpgsql;

-- Trigger function for raw_satislar changes
CREATE OR REPLACE FUNCTION handle_sales_transaction_change()
RETURNS TRIGGER AS $$
DECLARE
    target_cari VARCHAR(50);
BEGIN
    -- Determine which cari to update
    IF TG_OP = 'DELETE' THEN
        target_cari := TRIM(OLD."carI_KODU");
    ELSE
        target_cari := TRIM(NEW."carI_KODU");
    END IF;
    
    -- Only process if cari_kod is valid
    IF target_cari IS NOT NULL AND target_cari <> '' THEN
        PERFORM recalculate_cari_stats(target_cari);
    END IF;
    
    -- Handle UPDATE case where cari_kod changes
    IF TG_OP = 'UPDATE' AND TRIM(OLD."carI_KODU") <> TRIM(NEW."carI_KODU") THEN
        IF TRIM(OLD."carI_KODU") IS NOT NULL AND TRIM(OLD."carI_KODU") <> '' THEN
            PERFORM recalculate_cari_stats(TRIM(OLD."carI_KODU"));
        END IF;
    END IF;
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger function for raw_alislar changes
CREATE OR REPLACE FUNCTION handle_purchase_transaction_change()
RETURNS TRIGGER AS $$
DECLARE
    target_cari VARCHAR(50);
BEGIN
    -- Determine which cari to update
    IF TG_OP = 'DELETE' THEN
        target_cari := TRIM(OLD."carI_KOD");
    ELSE
        target_cari := TRIM(NEW."carI_KOD");
    END IF;
    
    -- Only process if cari_kod is valid
    IF target_cari IS NOT NULL AND target_cari <> '' THEN
        PERFORM recalculate_cari_stats(target_cari);
    END IF;
    
    -- Handle UPDATE case where cari_kod changes
    IF TG_OP = 'UPDATE' AND TRIM(OLD."carI_KOD") <> TRIM(NEW."carI_KOD") THEN
        IF TRIM(OLD."carI_KOD") IS NOT NULL AND TRIM(OLD."carI_KOD") <> '' THEN
            PERFORM recalculate_cari_stats(TRIM(OLD."carI_KOD"));
        END IF;
    END IF;
    
    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 6. CREATE AUTO-UPDATE TRIGGERS
-- =========================================

-- Trigger for sales transactions
DROP TRIGGER IF EXISTS trigger_sales_stats_update ON raw_satislar;
CREATE TRIGGER trigger_sales_stats_update
    AFTER INSERT OR UPDATE OR DELETE ON raw_satislar
    FOR EACH ROW
    EXECUTE FUNCTION handle_sales_transaction_change();

-- Trigger for purchase transactions
DROP TRIGGER IF EXISTS trigger_purchase_stats_update ON raw_alislar;
CREATE TRIGGER trigger_purchase_stats_update
    AFTER INSERT OR UPDATE OR DELETE ON raw_alislar
    FOR EACH ROW
    EXECUTE FUNCTION handle_purchase_transaction_change();

-- =========================================
-- 7. MAINTENANCE AND UTILITY FUNCTIONS
-- =========================================

-- Function for full stats recalculation (for maintenance)
CREATE OR REPLACE FUNCTION refresh_all_cari_stats()
RETURNS void AS $$
DECLARE
    start_time TIMESTAMP;
    processing_time INTERVAL;
BEGIN
    start_time := CURRENT_TIMESTAMP;
    RAISE NOTICE 'Starting full cari stats refresh at %', start_time;
    
    PERFORM populate_cari_transaction_stats();
    
    processing_time := CURRENT_TIMESTAMP - start_time;
    RAISE NOTICE 'Full refresh completed in %', processing_time;
END;
$$ LANGUAGE plpgsql;

-- Function to get performance statistics
CREATE OR REPLACE FUNCTION get_cari_stats_summary()
RETURNS TABLE(
    total_cariler BIGINT,
    active_cariler BIGINT,
    inactive_cariler BIGINT,
    with_sales_only BIGINT,
    with_purchases_only BIGINT,
    with_both_transactions BIGINT,
    last_3_months_active BIGINT,
    avg_transactions_per_cari NUMERIC,
    top_transaction_count INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_cariler,
        COUNT(*) FILTER (WHERE is_active = true) as active_cariler,
        COUNT(*) FILTER (WHERE is_active = false) as inactive_cariler,
        COUNT(*) FILTER (WHERE sales_count > 0 AND purchases_count = 0) as with_sales_only,
        COUNT(*) FILTER (WHERE sales_count = 0 AND purchases_count > 0) as with_purchases_only,
        COUNT(*) FILTER (WHERE sales_count > 0 AND purchases_count > 0) as with_both_transactions,
        COUNT(*) FILTER (WHERE last_3_months_count > 0) as last_3_months_active,
        ROUND(AVG(total_transactions), 2) as avg_transactions_per_cari,
        MAX(total_transactions) as top_transaction_count
    FROM cari_transaction_stats;
END;
$$ LANGUAGE plpgsql;

-- Function to cleanup stale statistics (for maintenance)
CREATE OR REPLACE FUNCTION cleanup_stale_cari_stats(months_threshold INTEGER DEFAULT 12)
RETURNS INTEGER AS $$
DECLARE
    cleaned_count INTEGER := 0;
BEGIN
    UPDATE cari_transaction_stats 
    SET is_active = false,
        updated_at = CURRENT_TIMESTAMP
    WHERE is_active = true
      AND (last_transaction_date IS NULL OR last_transaction_date < (CURRENT_DATE - INTERVAL '1 month' * months_threshold));
      
    GET DIAGNOSTICS cleaned_count = ROW_COUNT;
    
    RAISE NOTICE 'Marked % cariler as inactive (no transactions in % months)', cleaned_count, months_threshold;
    RETURN cleaned_count;
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 8. PERFORMANCE MONITORING VIEWS
-- =========================================

-- View for top performing cariler
CREATE OR REPLACE VIEW v_top_cari_performers AS
SELECT 
    cts.cari_kod,
    cts.cari_unvan,
    cts.cari_doviz_cinsi,
    cts.total_transactions,
    cts.sales_count,
    cts.purchases_count,
    cts.last_3_months_count,
    cts.sales_amount_total,
    cts.purchases_amount_total,
    cts.last_3_months_amount,
    cts.last_transaction_date,
    -- Performance ratios
    CASE 
        WHEN cts.total_transactions > 0 
        THEN ROUND((cts.last_3_months_count::NUMERIC / cts.total_transactions) * 100, 2) 
        ELSE 0 
    END as recent_activity_ratio,
    -- Turkish business context categorization
    CASE 
        WHEN cts.sales_count > 0 AND cts.purchases_count > 0 THEN 'Müşteri & Tedarikçi'
        WHEN cts.sales_count > 0 THEN 'Müşteri'
        WHEN cts.purchases_count > 0 THEN 'Tedarikçi'
        ELSE 'Diğer'
    END as cari_tipi
FROM cari_transaction_stats cts
WHERE cts.is_active = true
ORDER BY cts.total_transactions DESC;

-- View for recent activity analysis
CREATE OR REPLACE VIEW v_cari_recent_activity AS
SELECT 
    cts.cari_kod,
    cts.cari_unvan,
    cts.last_3_months_count,
    cts.last_3_months_amount,
    cts.last_transaction_date,
    CURRENT_DATE - cts.last_transaction_date as days_since_last_transaction,
    CASE 
        WHEN cts.last_transaction_date >= (CURRENT_DATE - INTERVAL '1 month') THEN 'Bu Ay Aktif'
        WHEN cts.last_transaction_date >= (CURRENT_DATE - INTERVAL '3 months') THEN 'Son 3 Ay Aktif'
        WHEN cts.last_transaction_date >= (CURRENT_DATE - INTERVAL '6 months') THEN 'Son 6 Ay Aktif'
        ELSE 'Durgun'
    END as aktivite_durumu
FROM cari_transaction_stats cts
WHERE cts.is_active = true
  AND cts.last_transaction_date IS NOT NULL
ORDER BY cts.last_transaction_date DESC;

-- =========================================
-- 9. GRANT PERMISSIONS
-- =========================================

-- Grant permissions for application access
GRANT SELECT ON cari_transaction_stats TO reporter_app;
GRANT SELECT ON v_top_cari_performers TO reporter_app;
GRANT SELECT ON v_cari_recent_activity TO reporter_app;

-- Grant permissions for maintenance operations
GRANT SELECT, INSERT, UPDATE ON cari_transaction_stats TO postgres;
GRANT USAGE ON SEQUENCE cari_transaction_stats_id_seq TO postgres;

-- =========================================
-- 10. IMPLEMENTATION COMPLETE MESSAGE
-- =========================================

DO $$
BEGIN
    RAISE NOTICE '=== CARI TRANSACTION STATS IMPLEMENTATION COMPLETE ===';
    RAISE NOTICE 'Table: cari_transaction_stats with optimized indexes';
    RAISE NOTICE 'Performance Indexes: 9 strategic indexes created';
    RAISE NOTICE 'Auto-Update Triggers: Real-time stats maintenance';
    RAISE NOTICE 'Views: 2 reporting views for business analysis';
    RAISE NOTICE 'Functions: Population, recalculation, and maintenance';
    RAISE NOTICE 'Target: <5 second recalculation performance';
    RAISE NOTICE '======================================================';
END;
$$;