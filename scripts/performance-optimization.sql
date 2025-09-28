-- ============================================================================
-- PERFORMANCE OPTIMIZATION RECOMMENDATIONS
-- Reporter Artsistem - Database Performance Tuning
-- ============================================================================
-- 
-- PURPOSE: Comprehensive performance optimization for bulk data operations and ongoing usage
-- SCOPE: PostgreSQL tuning for 18-year historical data (2007-2025 Q1)
-- FOCUS: Query performance, index optimization, and system configuration
-- 
-- OPTIMIZATION AREAS:
-- 1. PostgreSQL configuration tuning
-- 2. Strategic index design and management
-- 3. Table partitioning for large datasets
-- 4. Query optimization and monitoring
-- 5. Memory and connection pool tuning
-- 6. Turkish business-specific optimizations
-- 
-- EXECUTION:
-- Review recommendations and apply based on system resources and requirements
-- Test in development environment before production deployment
-- ============================================================================

-- Set session parameters
SET timezone = 'Europe/Istanbul';
SET client_encoding = 'UTF8';
SET lc_messages = 'C';

-- ============================================================================
-- PERFORMANCE ANALYSIS AND BASELINE
-- ============================================================================

\echo '============================================================================'
\echo 'PERFORMANCE OPTIMIZATION ANALYSIS - Reporter Artsistem'
\echo 'Historical Data Performance Tuning (2007-2025)'
\echo '============================================================================'

-- Create performance monitoring schema
CREATE SCHEMA IF NOT EXISTS performance_optimization;
GRANT USAGE ON SCHEMA performance_optimization TO postgres;

-- Table for performance benchmarks
CREATE TABLE IF NOT EXISTS performance_optimization.performance_benchmarks (
    benchmark_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    benchmark_name VARCHAR(100) NOT NULL,
    benchmark_category VARCHAR(50) NOT NULL,
    query_sql TEXT,
    execution_time_ms BIGINT,
    rows_examined BIGINT,
    rows_returned BIGINT,
    index_usage JSONB,
    execution_plan JSONB,
    system_stats JSONB,
    benchmark_timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    notes TEXT
);

-- Function to capture current performance baseline
CREATE OR REPLACE FUNCTION performance_optimization.capture_performance_baseline()
RETURNS TABLE(
    table_name TEXT,
    record_count BIGINT,
    table_size TEXT,
    index_count INTEGER,
    index_size TEXT,
    sequential_scans BIGINT,
    index_scans BIGINT,
    cache_hit_ratio DECIMAL(5,2)
) AS $$
BEGIN
    RETURN QUERY
    WITH table_stats AS (
        SELECT 
            schemaname,
            tablename,
            n_tup_ins + n_tup_upd + n_tup_del as total_operations,
            seq_scan,
            seq_tup_read,
            idx_scan,
            idx_tup_fetch
        FROM pg_stat_user_tables
        WHERE schemaname = 'public' 
        AND tablename IN ('raw_satislar', 'raw_alislar')
    ),
    table_sizes AS (
        SELECT 
            t.table_name,
            pg_total_relation_size('public.' || t.table_name) as table_bytes,
            (SELECT COUNT(*) FROM information_schema.columns 
             WHERE table_name = t.table_name AND table_schema = 'public') as column_count
        FROM (VALUES ('raw_satislar'), ('raw_alislar')) AS t(table_name)
        WHERE EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_name = t.table_name AND table_schema = 'public'
        )
    ),
    index_stats AS (
        SELECT 
            t.tablename,
            COUNT(*) as index_count,
            pg_size_pretty(SUM(pg_relation_size(indexrelid))) as total_index_size
        FROM pg_stat_user_indexes t
        WHERE t.schemaname = 'public' 
        AND t.tablename IN ('raw_satislar', 'raw_alislar')
        GROUP BY t.tablename
    )
    SELECT 
        ts.table_name::TEXT,
        COALESCE((SELECT COUNT(*) FROM public.raw_satislar WHERE ts.table_name = 'raw_satislar'), 0)::BIGINT +
        COALESCE((SELECT COUNT(*) FROM public.raw_alislar WHERE ts.table_name = 'raw_alislar'), 0)::BIGINT as record_count,
        pg_size_pretty(ts.table_bytes) as table_size,
        COALESCE(idx.index_count, 0) as index_count,
        COALESCE(idx.total_index_size, '0 bytes') as index_size,
        COALESCE(st.seq_scan, 0) as sequential_scans,
        COALESCE(st.idx_scan, 0) as index_scans,
        CASE 
            WHEN COALESCE(st.seq_tup_read, 0) + COALESCE(st.idx_tup_fetch, 0) > 0 
            THEN (COALESCE(st.idx_tup_fetch, 0)::DECIMAL / 
                  (COALESCE(st.seq_tup_read, 0) + COALESCE(st.idx_tup_fetch, 0)) * 100)
            ELSE 0 
        END as cache_hit_ratio
    FROM table_sizes ts
    LEFT JOIN table_stats st ON st.tablename = ts.table_name
    LEFT JOIN index_stats idx ON idx.tablename = ts.table_name;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- POSTGRESQL CONFIGURATION RECOMMENDATIONS
-- ============================================================================

\echo
\echo 'POSTGRESQL CONFIGURATION RECOMMENDATIONS:'
\echo '========================================='

-- Function to generate PostgreSQL configuration recommendations
CREATE OR REPLACE FUNCTION performance_optimization.postgresql_config_recommendations()
RETURNS TABLE(
    parameter_name TEXT,
    current_value TEXT,
    recommended_value TEXT,
    recommendation_reason TEXT,
    priority_level TEXT
) AS $$
BEGIN
    RETURN QUERY
    WITH config_analysis AS (
        SELECT 
            name,
            setting,
            unit,
            category,
            short_desc
        FROM pg_settings 
        WHERE name IN (
            'shared_buffers', 'effective_cache_size', 'work_mem', 'maintenance_work_mem',
            'checkpoint_completion_target', 'wal_buffers', 'random_page_cost',
            'effective_io_concurrency', 'max_worker_processes', 'max_parallel_workers',
            'max_parallel_workers_per_gather', 'autovacuum_work_mem'
        )
    )
    SELECT 
        ca.name::TEXT as parameter_name,
        ca.setting::TEXT as current_value,
        CASE ca.name
            WHEN 'shared_buffers' THEN '256MB-512MB (25% of RAM)'
            WHEN 'effective_cache_size' THEN '1GB-2GB (75% of RAM)'
            WHEN 'work_mem' THEN '32MB-64MB'
            WHEN 'maintenance_work_mem' THEN '256MB-512MB'
            WHEN 'checkpoint_completion_target' THEN '0.9'
            WHEN 'wal_buffers' THEN '16MB'
            WHEN 'random_page_cost' THEN '1.1 (SSD) / 4.0 (HDD)'
            WHEN 'effective_io_concurrency' THEN '200 (SSD) / 2 (HDD)'
            WHEN 'max_worker_processes' THEN '8-16'
            WHEN 'max_parallel_workers' THEN '8'
            WHEN 'max_parallel_workers_per_gather' THEN '4'
            WHEN 'autovacuum_work_mem' THEN '256MB'
            ELSE 'Review Required'
        END::TEXT as recommended_value,
        CASE ca.name
            WHEN 'shared_buffers' THEN 'Optimal buffer cache for large datasets'
            WHEN 'effective_cache_size' THEN 'Better query planning for large tables'
            WHEN 'work_mem' THEN 'Faster sorting and hash operations for reporting'
            WHEN 'maintenance_work_mem' THEN 'Faster index creation and VACUUM operations'
            WHEN 'checkpoint_completion_target' THEN 'Smoother checkpoint process'
            WHEN 'wal_buffers' THEN 'Better WAL performance for bulk operations'
            WHEN 'random_page_cost' THEN 'Accurate cost estimation for storage type'
            WHEN 'effective_io_concurrency' THEN 'Better I/O parallelism'
            WHEN 'max_worker_processes' THEN 'Support for parallel operations'
            WHEN 'max_parallel_workers' THEN 'Parallel query execution'
            WHEN 'max_parallel_workers_per_gather' THEN 'Parallel aggregation for reports'
            WHEN 'autovacuum_work_mem' THEN 'Faster autovacuum operations'
            ELSE 'General optimization'
        END::TEXT as recommendation_reason,
        CASE ca.name
            WHEN 'shared_buffers' THEN 'HIGH'
            WHEN 'effective_cache_size' THEN 'HIGH'
            WHEN 'work_mem' THEN 'MEDIUM'
            WHEN 'maintenance_work_mem' THEN 'HIGH'
            WHEN 'checkpoint_completion_target' THEN 'MEDIUM'
            WHEN 'wal_buffers' THEN 'LOW'
            WHEN 'random_page_cost' THEN 'HIGH'
            WHEN 'effective_io_concurrency' THEN 'MEDIUM'
            ELSE 'LOW'
        END::TEXT as priority_level
    FROM config_analysis ca;
END;
$$ LANGUAGE plpgsql;

-- Display configuration recommendations
SELECT * FROM performance_optimization.postgresql_config_recommendations()
ORDER BY 
    CASE priority_level 
        WHEN 'HIGH' THEN 1 
        WHEN 'MEDIUM' THEN 2 
        WHEN 'LOW' THEN 3 
    END;

-- ============================================================================
-- STRATEGIC INDEX DESIGN
-- ============================================================================

\echo
\echo 'STRATEGIC INDEX RECOMMENDATIONS:'
\echo '==============================='

-- Function to create optimal indexes for Turkish business queries
CREATE OR REPLACE FUNCTION performance_optimization.create_optimal_indexes()
RETURNS VOID AS $$
BEGIN
    RAISE NOTICE 'Creating optimal indexes for Turkish business queries...';
    
    -- ========== RAW_SATISLAR INDEXES ==========
    
    -- Date-based queries (most common in Turkish business)
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih_covering 
        ON public.raw_satislar(tarih) 
        INCLUDE (carI_KODU, stoK_KODU, satiS_TUTAR);
    
    -- Year-month partitioning support
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_yil_ay_covering 
        ON public.raw_satislar(yil, ay) 
        INCLUDE (tarih, carI_KODU, satiS_TUTAR);
    
    -- Customer (Cari) analysis
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_cari_date 
        ON public.raw_satislar(carI_KODU, tarih DESC);
    
    -- Product (Stock) analysis  
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_stok_date 
        ON public.raw_satislar(stoK_KODU, tarih DESC);
    
    -- Financial reporting (Turkish tax requirements)
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_financial_reporting 
        ON public.raw_satislar(yil, ay, vkn) 
        INCLUDE (satiS_TUTAR, b_KAR, toplaM_KAR);
    
    -- Geographic analysis (Turkish regions)
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_geographic 
        ON public.raw_satislar(carI_IL, carI_ILCE) 
        INCLUDE (tarih, satiS_TUTAR);
    
    -- Category-based analysis
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_categories 
        ON public.raw_satislar(temelKat, kat1) 
        INCLUDE (tarih, miktar, satiS_TUTAR);
    
    -- Currency analysis (for multi-currency businesses)
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_currency 
        ON public.raw_satislar(doviz, tarih) 
        INCLUDE (alis, satis, usD_ALIS, usD_SATIS);
    
    -- ========== RAW_ALISLAR INDEXES ==========
    
    -- Date-based queries for purchases
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih_covering 
        ON public.raw_alislar(tarih) 
        INCLUDE (carI_KOD, stoK_KOD, aL_TUTAR);
    
    -- Year-month for purchase analysis
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_yil_ay_covering 
        ON public.raw_alislar(yil, ay) 
        INCLUDE (tarih, carI_KOD, aL_TUTAR);
    
    -- Supplier (Cari) analysis
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_cari_date 
        ON public.raw_alislar(carI_KOD, tarih DESC);
    
    -- Product purchase tracking
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_stok_date 
        ON public.raw_alislar(stoK_KOD, tarih DESC);
    
    -- Purchase financial analysis
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_financial 
        ON public.raw_alislar(yil, ay) 
        INCLUDE (aL_TUTAR, usD_TOPLAM, orjinaL_TOPLAM);
    
    -- Category-based purchase analysis
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_categories 
        ON public.raw_alislar(temeL_KATEGORI, kaT1) 
        INCLUDE (tarih, miktar, aL_TUTAR);
    
    -- Invoice tracking (Turkish compliance)
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_invoice 
        ON public.raw_alislar(fT_SERI, fT_SIRA) 
        INCLUDE (tarih, carI_KOD, aL_TUTAR);
    
    -- ========== PERFORMANCE INDEXES ==========
    
    -- Created/Updated timestamp indexes for data management
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_created_at 
        ON public.raw_satislar(created_at);
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_created_at 
        ON public.raw_alislar(created_at);
    
    -- Composite indexes for common dashboard queries
    CREATE INDEX IF NOT EXISTS idx_raw_satislar_dashboard 
        ON public.raw_satislar(yil, carI_KODU, stoK_KODU) 
        INCLUDE (satiS_TUTAR, miktar);
    
    CREATE INDEX IF NOT EXISTS idx_raw_alislar_dashboard 
        ON public.raw_alislar(yil, carI_KOD, stoK_KOD) 
        INCLUDE (aL_TUTAR, miktar);
    
    RAISE NOTICE 'Optimal indexes created successfully';
END;
$$ LANGUAGE plpgsql;

-- Function to analyze index usage and efficiency
CREATE OR REPLACE FUNCTION performance_optimization.analyze_index_efficiency()
RETURNS TABLE(
    table_name TEXT,
    index_name TEXT,
    index_size TEXT,
    index_scans BIGINT,
    tuples_read BIGINT,
    tuples_fetched BIGINT,
    efficiency_score DECIMAL(5,2),
    recommendation TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        si.relname::TEXT as table_name,
        si.indexrelname::TEXT as index_name,
        pg_size_pretty(pg_relation_size(si.indexrelid)) as index_size,
        si.idx_scan as index_scans,
        si.idx_tup_read as tuples_read,
        si.idx_tup_fetch as tuples_fetched,
        CASE 
            WHEN si.idx_scan = 0 THEN 0
            ELSE ROUND((si.idx_tup_fetch::DECIMAL / GREATEST(si.idx_tup_read, 1)) * 100, 2)
        END as efficiency_score,
        CASE 
            WHEN si.idx_scan = 0 THEN 'UNUSED - Consider dropping'
            WHEN si.idx_scan < 100 THEN 'LOW USAGE - Review necessity'
            WHEN (si.idx_tup_fetch::DECIMAL / GREATEST(si.idx_tup_read, 1)) < 0.1 THEN 'LOW EFFICIENCY - Review selectivity'
            ELSE 'OPTIMAL'
        END::TEXT as recommendation
    FROM pg_stat_user_indexes si
    WHERE si.schemaname = 'public' 
    AND si.relname IN ('raw_satislar', 'raw_alislar')
    ORDER BY si.idx_scan DESC, efficiency_score DESC;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- TABLE PARTITIONING STRATEGY
-- ============================================================================

\echo
\echo 'TABLE PARTITIONING RECOMMENDATIONS:'
\echo '==================================='

-- Function to create partitioned tables for better performance
CREATE OR REPLACE FUNCTION performance_optimization.create_partitioned_tables()
RETURNS VOID AS $$
BEGIN
    RAISE NOTICE 'Creating partitioned table structure for large datasets...';
    
    -- Check if we should partition (only for large datasets > 1M records)
    IF (SELECT COUNT(*) FROM raw_satislar) > 1000000 OR (SELECT COUNT(*) FROM raw_alislar) > 1000000 THEN
        
        RAISE NOTICE 'Large dataset detected - partitioning recommended';
        
        -- Note: This would require data migration - providing template only
        RAISE NOTICE 'PARTITIONING TEMPLATE - Execute manually with data migration:';
        RAISE NOTICE '1. Create partitioned table structure';
        RAISE NOTICE '2. Migrate data in batches';
        RAISE NOTICE '3. Switch table names';
        RAISE NOTICE '4. Update application queries if needed';
        
        /*
        Example partitioning strategy for raw_satislar by year:
        
        CREATE TABLE raw_satislar_partitioned (
            ... same columns as raw_satislar ...
        ) PARTITION BY RANGE (tarih);
        
        -- Create partitions for each year
        FOR year_part IN 2007..2025 LOOP
            EXECUTE format('
                CREATE TABLE raw_satislar_y%s PARTITION OF raw_satislar_partitioned
                FOR VALUES FROM (%L) TO (%L)',
                year_part,
                year_part || '-01-01',
                (year_part + 1) || '-01-01'
            );
        END LOOP;
        */
        
    ELSE
        RAISE NOTICE 'Dataset size does not require partitioning at this time';
        RAISE NOTICE 'Consider partitioning when tables exceed 1M records each';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Execute partitioning analysis
SELECT performance_optimization.create_partitioned_tables();

-- ============================================================================
-- QUERY OPTIMIZATION TEMPLATES
-- ============================================================================

\echo
\echo 'QUERY OPTIMIZATION TEMPLATES:'
\echo '============================='

-- Create view for common Turkish business queries
CREATE OR REPLACE VIEW performance_optimization.optimized_query_templates AS
WITH query_templates AS (
    SELECT 
        'Monthly Sales Summary' as query_name,
        'REPORTING' as category,
        'HIGH' as priority,
        $query$
        -- Optimized monthly sales summary
        SELECT 
            yil,
            ay,
            COUNT(*) as transaction_count,
            SUM(satiS_TUTAR) as total_sales,
            AVG(satiS_TUTAR) as avg_transaction,
            COUNT(DISTINCT carI_KODU) as unique_customers
        FROM raw_satislar 
        WHERE tarih >= $1 AND tarih <= $2
        GROUP BY yil, ay
        ORDER BY yil DESC, ay DESC;
        $query$ as optimized_query,
        'Uses covering indexes on (yil, ay) with included columns' as optimization_notes
    
    UNION ALL
    
    SELECT 
        'Customer Analysis' as query_name,
        'ANALYTICS' as category,
        'HIGH' as priority,
        $query$
        -- Optimized customer analysis
        SELECT 
            s.carI_KODU,
            s.carI_UNVANI,
            s.carI_IL,
            COUNT(*) as transaction_count,
            SUM(s.satiS_TUTAR) as total_sales,
            MIN(s.tarih) as first_sale,
            MAX(s.tarih) as last_sale
        FROM raw_satislar s
        WHERE s.tarih >= $1 
        AND s.carI_KODU IS NOT NULL
        GROUP BY s.carI_KODU, s.carI_UNVANI, s.carI_IL
        HAVING SUM(s.satiS_TUTAR) > $2
        ORDER BY total_sales DESC
        LIMIT 100;
        $query$ as optimized_query,
        'Uses customer-date composite index for optimal performance' as optimization_notes
        
    UNION ALL
    
    SELECT 
        'Product Performance' as query_name,
        'INVENTORY' as category,
        'MEDIUM' as priority,
        $query$
        -- Optimized product performance analysis
        SELECT 
            s.stoK_KODU,
            s.stoK_ADI,
            s.temelKat,
            s.marka,
            COUNT(*) as sales_count,
            SUM(CAST(s.miktar AS DECIMAL)) as total_quantity,
            SUM(s.satiS_TUTAR) as total_revenue,
            AVG(s.satis) as avg_unit_price
        FROM raw_satislar s
        WHERE s.tarih >= $1 AND s.tarih <= $2
        AND s.stoK_KODU IS NOT NULL
        GROUP BY s.stoK_KODU, s.stoK_ADI, s.temelKat, s.marka
        ORDER BY total_revenue DESC
        LIMIT 50;
        $query$ as optimized_query,
        'Uses product-date index with category covering columns' as optimization_notes
        
    UNION ALL
    
    SELECT 
        'Regional Sales Distribution' as query_name,
        'GEOGRAPHIC' as category,
        'MEDIUM' as priority,
        $query$
        -- Optimized regional analysis for Turkey
        SELECT 
            COALESCE(carI_IL, 'Belirtilmemiş') as il,
            COALESCE(carI_ILCE, 'Belirtilmemiş') as ilce,
            COUNT(*) as transaction_count,
            SUM(satiS_TUTAR) as total_sales,
            COUNT(DISTINCT carI_KODU) as unique_customers,
            AVG(satiS_TUTAR) as avg_transaction_value
        FROM raw_satislar
        WHERE tarih >= $1 AND tarih <= $2
        AND carI_IL IS NOT NULL
        GROUP BY carI_IL, carI_ILCE
        ORDER BY total_sales DESC;
        $query$ as optimized_query,
        'Uses geographic index optimized for Turkish provinces and districts' as optimization_notes
        
    UNION ALL
    
    SELECT 
        'Purchase vs Sales Correlation' as query_name,
        'PROFITABILITY' as category,
        'HIGH' as priority,
        $query$
        -- Optimized purchase vs sales correlation
        WITH sales_data AS (
            SELECT 
                stoK_KODU,
                SUM(satiS_TUTAR) as total_sales,
                COUNT(*) as sales_transactions,
                AVG(satis) as avg_sale_price
            FROM raw_satislar 
            WHERE tarih >= $1 AND tarih <= $2
            GROUP BY stoK_KODU
        ),
        purchase_data AS (
            SELECT 
                stoK_KOD,
                SUM(aL_TUTAR) as total_purchases,
                COUNT(*) as purchase_transactions,
                AVG(aliş) as avg_purchase_price
            FROM raw_alislar
            WHERE tarih >= $1 AND tarih <= $2
            GROUP BY stoK_KOD
        )
        SELECT 
            s.stoK_KODU,
            s.total_sales,
            p.total_purchases,
            (s.total_sales - COALESCE(p.total_purchases, 0)) as gross_profit,
            CASE 
                WHEN COALESCE(p.total_purchases, 0) > 0 
                THEN ROUND(((s.total_sales - p.total_purchases) / p.total_purchases * 100)::NUMERIC, 2)
                ELSE NULL 
            END as profit_margin_percent
        FROM sales_data s
        LEFT JOIN purchase_data p ON s.stoK_KODU = p.stoK_KOD
        WHERE s.total_sales > 1000
        ORDER BY gross_profit DESC
        LIMIT 100;
        $query$ as optimized_query,
        'Uses CTEs and product indexes for efficient profit analysis' as optimization_notes
)
SELECT * FROM query_templates;

-- Display query templates
\echo 'Optimized Query Templates Available:'
SELECT query_name, category, priority, optimization_notes 
FROM performance_optimization.optimized_query_templates
ORDER BY 
    CASE priority WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 WHEN 'LOW' THEN 3 END,
    category;

-- ============================================================================
-- MONITORING AND MAINTENANCE PROCEDURES
-- ============================================================================

\echo
\echo 'MONITORING AND MAINTENANCE SETUP:'
\echo '================================='

-- Create performance monitoring table
CREATE TABLE IF NOT EXISTS performance_optimization.query_performance_log (
    log_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_name VARCHAR(100),
    query_category VARCHAR(50),
    execution_time_ms BIGINT,
    rows_examined BIGINT,
    rows_returned BIGINT,
    query_plan JSONB,
    executed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    user_session VARCHAR(100),
    performance_notes TEXT
);

-- Function for regular performance monitoring
CREATE OR REPLACE FUNCTION performance_optimization.monitor_query_performance()
RETURNS TABLE(
    query_type TEXT,
    avg_execution_time_ms BIGINT,
    total_executions BIGINT,
    slow_queries_count BIGINT,
    recommendation TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        qpl.query_category::TEXT as query_type,
        AVG(qpl.execution_time_ms)::BIGINT as avg_execution_time_ms,
        COUNT(*)::BIGINT as total_executions,
        COUNT(CASE WHEN qpl.execution_time_ms > 5000 THEN 1 END)::BIGINT as slow_queries_count,
        CASE 
            WHEN AVG(qpl.execution_time_ms) > 10000 THEN 'CRITICAL - Review indexes and query optimization'
            WHEN AVG(qpl.execution_time_ms) > 5000 THEN 'WARNING - Monitor and consider optimization'
            WHEN COUNT(CASE WHEN qpl.execution_time_ms > 5000 THEN 1 END) > 0 THEN 'INFO - Some slow queries detected'
            ELSE 'OPTIMAL - Performance within acceptable range'
        END::TEXT as recommendation
    FROM performance_optimization.query_performance_log qpl
    WHERE qpl.executed_at >= NOW() - INTERVAL '7 days'
    GROUP BY qpl.query_category
    ORDER BY avg_execution_time_ms DESC;
END;
$$ LANGUAGE plpgsql;

-- Create maintenance schedule function
CREATE OR REPLACE FUNCTION performance_optimization.create_maintenance_schedule()
RETURNS VOID AS $$
BEGIN
    RAISE NOTICE 'RECOMMENDED MAINTENANCE SCHEDULE:';
    RAISE NOTICE '================================';
    RAISE NOTICE 'DAILY:';
    RAISE NOTICE '- Monitor query performance logs';
    RAISE NOTICE '- Check for long-running queries';
    RAISE NOTICE '- Verify index usage statistics';
    RAISE NOTICE '';
    RAISE NOTICE 'WEEKLY:';
    RAISE NOTICE '- Run ANALYZE on main tables';
    RAISE NOTICE '- Review slow query log';
    RAISE NOTICE '- Check table and index sizes';
    RAISE NOTICE '- Monitor connection pool usage';
    RAISE NOTICE '';
    RAISE NOTICE 'MONTHLY:';
    RAISE NOTICE '- Full VACUUM ANALYZE on large tables';
    RAISE NOTICE '- Review and optimize unused indexes';
    RAISE NOTICE '- Analyze query patterns and add new indexes if needed';
    RAISE NOTICE '- Review PostgreSQL configuration for optimization';
    RAISE NOTICE '';
    RAISE NOTICE 'QUARTERLY:';
    RAISE NOTICE '- Complete performance benchmark review';
    RAISE NOTICE '- Consider table partitioning for growing datasets';
    RAISE NOTICE '- Archive old monitoring data';
    RAISE NOTICE '- Review backup and recovery procedures';
END;
$$ LANGUAGE plpgsql;

-- Execute maintenance schedule display
SELECT performance_optimization.create_maintenance_schedule();

-- ============================================================================
-- FINAL RECOMMENDATIONS SUMMARY
-- ============================================================================

\echo
\echo 'PERFORMANCE OPTIMIZATION SUMMARY:'
\echo '================================='

-- Create comprehensive recommendations report
CREATE OR REPLACE FUNCTION performance_optimization.generate_recommendations_report()
RETURNS TABLE(
    category TEXT,
    recommendation TEXT,
    priority TEXT,
    estimated_impact TEXT,
    implementation_effort TEXT
) AS $$
BEGIN
    RETURN QUERY
    VALUES 
        ('DATABASE_CONFIG', 'Tune shared_buffers to 25% of available RAM', 'HIGH', 'Significant query performance improvement', 'LOW'),
        ('DATABASE_CONFIG', 'Set effective_cache_size to 75% of available RAM', 'HIGH', 'Better query planning and execution', 'LOW'),
        ('DATABASE_CONFIG', 'Increase work_mem for complex reporting queries', 'MEDIUM', 'Faster sorting and aggregation', 'LOW'),
        ('DATABASE_CONFIG', 'Optimize checkpoint and WAL settings', 'MEDIUM', 'Better write performance during bulk operations', 'MEDIUM'),
        
        ('INDEXING', 'Create covering indexes for common query patterns', 'HIGH', 'Major reduction in query execution time', 'MEDIUM'),
        ('INDEXING', 'Implement date-based partitioning indexes', 'HIGH', 'Faster date range queries (common in Turkish business)', 'MEDIUM'),
        ('INDEXING', 'Add geographic indexes for Turkish provinces/districts', 'MEDIUM', 'Improved regional reporting performance', 'LOW'),
        ('INDEXING', 'Regular index usage analysis and cleanup', 'MEDIUM', 'Reduced storage and maintenance overhead', 'LOW'),
        
        ('TABLE_DESIGN', 'Consider yearly partitioning for tables > 1M records', 'MEDIUM', 'Significant performance improvement for large datasets', 'HIGH'),
        ('TABLE_DESIGN', 'Implement table compression for archival data', 'LOW', 'Reduced storage costs', 'MEDIUM'),
        
        ('QUERY_OPTIMIZATION', 'Use materialized views for complex reporting', 'MEDIUM', 'Much faster dashboard and report loading', 'MEDIUM'),
        ('QUERY_OPTIMIZATION', 'Implement query result caching', 'MEDIUM', 'Faster response for repeated queries', 'MEDIUM'),
        ('QUERY_OPTIMIZATION', 'Optimize Turkish text search with proper collation', 'LOW', 'Better search performance for Turkish characters', 'LOW'),
        
        ('MONITORING', 'Implement continuous query performance monitoring', 'HIGH', 'Proactive identification of performance issues', 'MEDIUM'),
        ('MONITORING', 'Set up automated maintenance scheduling', 'MEDIUM', 'Consistent database performance', 'LOW'),
        ('MONITORING', 'Create performance alerts and thresholds', 'MEDIUM', 'Quick response to performance degradation', 'MEDIUM'),
        
        ('APPLICATION', 'Implement connection pooling optimization', 'HIGH', 'Better resource utilization and scalability', 'MEDIUM'),
        ('APPLICATION', 'Use prepared statements for repeated queries', 'MEDIUM', 'Reduced parsing overhead', 'LOW'),
        ('APPLICATION', 'Implement query result pagination', 'MEDIUM', 'Better user experience for large result sets', 'MEDIUM');
END;
$$ LANGUAGE plpgsql;

-- Display final recommendations
SELECT * FROM performance_optimization.generate_recommendations_report()
ORDER BY 
    CASE priority WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 2 WHEN 'LOW' THEN 3 END,
    category;

-- ============================================================================
-- QUICK REFERENCE COMMANDS
-- ============================================================================

\echo
\echo 'QUICK REFERENCE - PERFORMANCE COMMANDS:'
\echo '======================================='
\echo 'Create Optimal Indexes:'
\echo '  SELECT performance_optimization.create_optimal_indexes();'
\echo
\echo 'Analyze Index Efficiency:'
\echo '  SELECT * FROM performance_optimization.analyze_index_efficiency();'
\echo
\echo 'Monitor Query Performance:'
\echo '  SELECT * FROM performance_optimization.monitor_query_performance();'
\echo
\echo 'Capture Performance Baseline:'
\echo '  SELECT * FROM performance_optimization.capture_performance_baseline();'
\echo
\echo 'PostgreSQL Config Recommendations:'
\echo '  SELECT * FROM performance_optimization.postgresql_config_recommendations();'
\echo
\echo 'Manual Maintenance Commands:'
\echo '  ANALYZE raw_satislar; ANALYZE raw_alislar;'
\echo '  VACUUM ANALYZE raw_satislar; VACUUM ANALYZE raw_alislar;'
\echo '  REINDEX TABLE raw_satislar; REINDEX TABLE raw_alislar;'
\echo

\echo '============================================================================'
\echo 'PERFORMANCE OPTIMIZATION RECOMMENDATIONS COMPLETED'
\echo 'Review and implement based on your system resources and requirements'
\echo '============================================================================'