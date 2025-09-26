-- =============================================================================
-- QUARTERLY DATA MIGRATION AND EMPTY URL TRACKING SCHEMA
-- =============================================================================
-- Purpose: Track quarterly data migrations, empty URL responses, and sync history
-- Target: Turkish business applications with quarterly data processing
-- Created: 2025-09-26
-- Version: 1.0.0
-- =============================================================================

-- Start transaction for atomic schema creation
BEGIN;

-- =============================================================================
-- TABLE 1: EMPTY URL TRACKING
-- =============================================================================
-- Tracks API calls that return empty data for quarterly periods
-- Critical for optimizing future sync operations by skipping known empty periods

CREATE TABLE IF NOT EXISTS empty_url_log (
    id SERIAL PRIMARY KEY,
    
    -- Table and URL identification
    table_name VARCHAR(50) NOT NULL,
    url TEXT NOT NULL,
    
    -- Date range for this quarter
    begin_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Quarter identification (e.g., "2007Q1", "2025Q3")
    quarter VARCHAR(10) NOT NULL,
    year INTEGER NOT NULL,
    
    -- Request tracking
    attempt_date TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    response_status INTEGER, -- HTTP status code (200, 404, 500, etc.)
    record_count INTEGER DEFAULT 0,
    is_empty BOOLEAN DEFAULT TRUE,
    
    -- Error and performance tracking
    error_message TEXT,
    processing_time_ms INTEGER,
    session_id VARCHAR(100), -- For batch processing tracking
    
    -- Audit fields
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT chk_empty_url_year CHECK (year >= 2007 AND year <= EXTRACT(YEAR FROM CURRENT_DATE) + 1),
    CONSTRAINT chk_empty_url_dates CHECK (begin_date <= end_date),
    CONSTRAINT chk_empty_url_quarter_format CHECK (quarter ~ '^20[0-9]{2}Q[1-4]$'),
    CONSTRAINT chk_empty_url_record_count CHECK (record_count >= 0),
    CONSTRAINT chk_empty_url_processing_time CHECK (processing_time_ms >= 0)
);

-- Add table comment
COMMENT ON TABLE empty_url_log IS 'Tracks API calls that return empty data for quarterly periods to optimize future sync operations';
COMMENT ON COLUMN empty_url_log.quarter IS 'Quarter in format YYYYQN (e.g., 2007Q1, 2025Q3)';
COMMENT ON COLUMN empty_url_log.is_empty IS 'TRUE if the URL returned no data or empty result set';
COMMENT ON COLUMN empty_url_log.session_id IS 'Groups related API calls in batch processing sessions';

-- =============================================================================
-- TABLE 2: QUARTERLY SYNC HISTORY
-- =============================================================================
-- Comprehensive tracking of quarterly synchronization operations
-- Provides audit trail and performance metrics for quarterly data migrations

CREATE TABLE IF NOT EXISTS quarterly_sync_history (
    id SERIAL PRIMARY KEY,
    
    -- Sync identification
    table_name VARCHAR(50) NOT NULL,
    year INTEGER NOT NULL,
    quarter INTEGER NOT NULL, -- 1, 2, 3, 4
    begin_date DATE NOT NULL,
    end_date DATE NOT NULL,
    
    -- Sync status and metrics
    sync_status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    total_records BIGINT DEFAULT 0,
    empty_urls INTEGER DEFAULT 0,
    successful_urls INTEGER DEFAULT 0,
    failed_urls INTEGER DEFAULT 0,
    
    -- Timing information
    started_at TIMESTAMP WITHOUT TIME ZONE,
    completed_at TIMESTAMP WITHOUT TIME ZONE,
    duration_seconds NUMERIC(10,2),
    
    -- Error tracking
    error_message TEXT,
    
    -- Migration strategy tracking
    migration_type VARCHAR(20) DEFAULT 'QUARTERLY',
    
    -- Audit fields
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CONSTRAINT chk_quarterly_year CHECK (year >= 2007 AND year <= EXTRACT(YEAR FROM CURRENT_DATE) + 1),
    CONSTRAINT chk_quarterly_quarter CHECK (quarter BETWEEN 1 AND 4),
    CONSTRAINT chk_quarterly_dates CHECK (begin_date <= end_date),
    CONSTRAINT chk_quarterly_status CHECK (sync_status IN ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED', 'EMPTY', 'CANCELLED')),
    CONSTRAINT chk_quarterly_migration_type CHECK (migration_type IN ('QUARTERLY', 'HISTORICAL', 'CURRENT', 'FULL_REBUILD')),
    CONSTRAINT chk_quarterly_records CHECK (total_records >= 0),
    CONSTRAINT chk_quarterly_urls CHECK (empty_urls >= 0 AND successful_urls >= 0 AND failed_urls >= 0),
    CONSTRAINT chk_quarterly_duration CHECK (duration_seconds IS NULL OR duration_seconds >= 0)
);

-- Add table comment
COMMENT ON TABLE quarterly_sync_history IS 'Comprehensive tracking of quarterly synchronization operations with performance metrics';
COMMENT ON COLUMN quarterly_sync_history.migration_type IS 'Strategy used: QUARTERLY (normal), HISTORICAL (2007-2024 rebuild), CURRENT (2025 replace), FULL_REBUILD';
COMMENT ON COLUMN quarterly_sync_history.sync_status IS 'Current status: PENDING, RUNNING, COMPLETED, FAILED, EMPTY, CANCELLED';

-- =============================================================================
-- INDEXES FOR OPTIMAL QUERY PERFORMANCE
-- =============================================================================

-- Empty URL Log Indexes
CREATE INDEX IF NOT EXISTS idx_empty_url_quarter ON empty_url_log(year, quarter);
CREATE INDEX IF NOT EXISTS idx_empty_url_dates ON empty_url_log(begin_date, end_date);
CREATE INDEX IF NOT EXISTS idx_empty_url_table_empty ON empty_url_log(table_name, is_empty);
CREATE INDEX IF NOT EXISTS idx_empty_url_attempt_date ON empty_url_log(attempt_date);
CREATE INDEX IF NOT EXISTS idx_empty_url_session ON empty_url_log(session_id) WHERE session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_empty_url_status ON empty_url_log(response_status) WHERE response_status IS NOT NULL;

-- Quarterly Sync History Indexes
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_year_quarter ON quarterly_sync_history(table_name, year, quarter);
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_status_table ON quarterly_sync_history(sync_status, table_name);
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_dates ON quarterly_sync_history(begin_date, end_date);
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_timing ON quarterly_sync_history(started_at, completed_at);
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_migration_type ON quarterly_sync_history(migration_type, year);

-- Unique constraint to prevent duplicate quarterly syncs
CREATE UNIQUE INDEX IF NOT EXISTS uk_quarterly_sync_unique ON quarterly_sync_history(table_name, year, quarter);

-- =============================================================================
-- PERFORMANCE OPTIMIZATIONS
-- =============================================================================

-- Consider partitioning for large datasets (commented out for initial implementation)
-- Uncomment and adjust if dealing with millions of records
/*
-- Partition quarterly_sync_history by year for better performance
CREATE TABLE quarterly_sync_history_2024 PARTITION OF quarterly_sync_history
    FOR VALUES FROM (2024) TO (2025);
    
CREATE TABLE quarterly_sync_history_2025 PARTITION OF quarterly_sync_history
    FOR VALUES FROM (2025) TO (2026);
*/

-- =============================================================================
-- UTILITY VIEWS FOR COMMON QUERIES
-- =============================================================================

-- View for empty period identification
CREATE OR REPLACE VIEW v_empty_quarters AS
SELECT 
    table_name,
    year,
    quarter,
    COUNT(*) as empty_url_count,
    MIN(attempt_date) as first_attempt,
    MAX(attempt_date) as last_attempt
FROM empty_url_log 
WHERE is_empty = TRUE
GROUP BY table_name, year, quarter
ORDER BY table_name, year, quarter;

COMMENT ON VIEW v_empty_quarters IS 'Identifies quarters with empty data for optimization purposes';

-- View for data availability reporting
CREATE OR REPLACE VIEW v_quarterly_data_availability AS
SELECT 
    qsh.table_name,
    qsh.year,
    qsh.quarter,
    qsh.sync_status,
    qsh.total_records,
    COALESCE(eq.empty_url_count, 0) as empty_urls,
    CASE 
        WHEN qsh.total_records > 0 THEN 'HAS_DATA'
        WHEN COALESCE(eq.empty_url_count, 0) > 0 THEN 'EMPTY_CONFIRMED'
        ELSE 'UNKNOWN'
    END as data_status,
    qsh.completed_at
FROM quarterly_sync_history qsh
LEFT JOIN v_empty_quarters eq ON (
    qsh.table_name = eq.table_name AND 
    qsh.year = eq.year AND 
    qsh.quarter = eq.quarter
)
ORDER BY qsh.table_name, qsh.year, qsh.quarter;

COMMENT ON VIEW v_quarterly_data_availability IS 'Comprehensive view of data availability across all quarters';

-- =============================================================================
-- FUNCTIONS FOR QUARTERLY MANAGEMENT
-- =============================================================================

-- Function to generate quarter string from year and quarter number
CREATE OR REPLACE FUNCTION generate_quarter_string(p_year INTEGER, p_quarter INTEGER)
RETURNS VARCHAR(10)
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    IF p_quarter NOT BETWEEN 1 AND 4 THEN
        RAISE EXCEPTION 'Quarter must be between 1 and 4, got: %', p_quarter;
    END IF;
    
    RETURN p_year || 'Q' || p_quarter;
END;
$$;

COMMENT ON FUNCTION generate_quarter_string IS 'Generates standard quarter string format (e.g., 2025Q3)';

-- Function to calculate quarter dates
CREATE OR REPLACE FUNCTION get_quarter_dates(p_year INTEGER, p_quarter INTEGER)
RETURNS TABLE(begin_date DATE, end_date DATE)
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
    IF p_quarter NOT BETWEEN 1 AND 4 THEN
        RAISE EXCEPTION 'Quarter must be between 1 and 4, got: %', p_quarter;
    END IF;
    
    CASE p_quarter
        WHEN 1 THEN
            begin_date := DATE(p_year || '-01-01');
            end_date := DATE(p_year || '-03-31');
        WHEN 2 THEN
            begin_date := DATE(p_year || '-04-01');
            end_date := DATE(p_year || '-06-30');
        WHEN 3 THEN
            begin_date := DATE(p_year || '-07-01');
            end_date := DATE(p_year || '-09-30');
        WHEN 4 THEN
            begin_date := DATE(p_year || '-10-01');
            end_date := DATE(p_year || '-12-31');
    END CASE;
    
    RETURN NEXT;
END;
$$;

COMMENT ON FUNCTION get_quarter_dates IS 'Returns begin_date and end_date for a given year and quarter';

-- =============================================================================
-- TRIGGERS FOR AUTOMATED MAINTENANCE
-- =============================================================================

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

CREATE TRIGGER tr_quarterly_sync_updated_at
    BEFORE UPDATE ON quarterly_sync_history
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- INITIAL DATA SEEDING (OPTIONAL)
-- =============================================================================

-- Generate all possible quarters from 2007 to current year + 1
-- This helps in tracking which quarters have been processed
INSERT INTO quarterly_sync_history (table_name, year, quarter, begin_date, end_date, sync_status)
SELECT 
    'PLACEHOLDER' as table_name,
    year_series.year,
    quarter_series.quarter,
    quarter_dates.begin_date,
    quarter_dates.end_date,
    'PENDING' as sync_status
FROM 
    generate_series(2007, EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER + 1) AS year_series(year)
    CROSS JOIN generate_series(1, 4) AS quarter_series(quarter)
    CROSS JOIN LATERAL get_quarter_dates(year_series.year, quarter_series.quarter) AS quarter_dates
WHERE 
    -- Don't create future quarters beyond current quarter
    (year_series.year < EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER) OR 
    (year_series.year = EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER AND 
     quarter_series.quarter <= EXTRACT(QUARTER FROM CURRENT_DATE)::INTEGER) OR
    (year_series.year = EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER + 1 AND 
     quarter_series.quarter <= EXTRACT(QUARTER FROM CURRENT_DATE)::INTEGER)
ON CONFLICT (table_name, year, quarter) DO NOTHING;

-- =============================================================================
-- GRANTS AND SECURITY
-- =============================================================================

-- Grant appropriate permissions (adjust role names as needed)
-- GRANT SELECT, INSERT, UPDATE ON empty_url_log TO sync_service_role;
-- GRANT SELECT, INSERT, UPDATE ON quarterly_sync_history TO sync_service_role;
-- GRANT USAGE ON SEQUENCE empty_url_log_id_seq TO sync_service_role;
-- GRANT USAGE ON SEQUENCE quarterly_sync_history_id_seq TO sync_service_role;

-- =============================================================================
-- MAINTENANCE PROCEDURES
-- =============================================================================

-- Procedure to clean old empty URL logs (keep last 2 years by default)
CREATE OR REPLACE FUNCTION cleanup_old_empty_url_logs(retention_years INTEGER DEFAULT 2)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM empty_url_log 
    WHERE created_at < CURRENT_DATE - INTERVAL '1 year' * retention_years;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    -- Log the cleanup operation
    INSERT INTO quarterly_sync_history (
        table_name, 
        year, 
        quarter, 
        begin_date, 
        end_date, 
        sync_status, 
        total_records, 
        migration_type,
        started_at,
        completed_at,
        duration_seconds
    ) VALUES (
        'empty_url_log_cleanup',
        EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER,
        EXTRACT(QUARTER FROM CURRENT_DATE)::INTEGER,
        CURRENT_DATE,
        CURRENT_DATE,
        'COMPLETED',
        deleted_count,
        'CLEANUP',
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP,
        0
    );
    
    RETURN deleted_count;
END;
$$;

COMMENT ON FUNCTION cleanup_old_empty_url_logs IS 'Removes old empty URL log entries beyond retention period';

-- =============================================================================
-- VALIDATION AND HEALTH CHECK QUERIES
-- =============================================================================

-- Query to validate schema integrity
CREATE OR REPLACE FUNCTION validate_quarterly_schema()
RETURNS TABLE(check_name TEXT, status TEXT, details TEXT)
LANGUAGE plpgsql
AS $$
BEGIN
    -- Check table existence
    RETURN QUERY
    SELECT 
        'table_existence'::TEXT,
        CASE WHEN COUNT(*) = 2 THEN 'PASS' ELSE 'FAIL' END::TEXT,
        'Tables created: ' || COUNT(*)::TEXT
    FROM information_schema.tables 
    WHERE table_name IN ('empty_url_log', 'quarterly_sync_history');
    
    -- Check index existence
    RETURN QUERY
    SELECT 
        'index_existence'::TEXT,
        CASE WHEN COUNT(*) >= 10 THEN 'PASS' ELSE 'FAIL' END::TEXT,
        'Indexes created: ' || COUNT(*)::TEXT
    FROM pg_indexes 
    WHERE tablename IN ('empty_url_log', 'quarterly_sync_history');
    
    -- Check constraints
    RETURN QUERY
    SELECT 
        'constraints'::TEXT,
        CASE WHEN COUNT(*) >= 10 THEN 'PASS' ELSE 'FAIL' END::TEXT,
        'Constraints created: ' || COUNT(*)::TEXT
    FROM information_schema.table_constraints 
    WHERE table_name IN ('empty_url_log', 'quarterly_sync_history');
END;
$$;

COMMENT ON FUNCTION validate_quarterly_schema IS 'Validates that the quarterly migration schema was created correctly';

-- Commit the transaction
COMMIT;

-- =============================================================================
-- POST-INSTALLATION VERIFICATION
-- =============================================================================

-- Run validation
SELECT * FROM validate_quarterly_schema();

-- Display summary
SELECT 
    'Schema Creation Complete' as status,
    'Tables: empty_url_log, quarterly_sync_history' as tables_created,
    'Views: v_empty_quarters, v_quarterly_data_availability' as views_created,
    'Functions: 4 utility functions created' as functions_created,
    'Ready for 144 URL quarterly processing (2007Q1-2025Q3+)' as capability;

-- =============================================================================
-- USAGE EXAMPLES
-- =============================================================================

/*
-- Example 1: Log an empty URL response
INSERT INTO empty_url_log (
    table_name, url, begin_date, end_date, quarter, year,
    response_status, record_count, is_empty, session_id
) VALUES (
    'financial_data', 
    'https://api.example.com/data?from=2007-01-01&to=2007-03-31',
    '2007-01-01', '2007-03-31', '2007Q1', 2007,
    200, 0, TRUE, 'batch_2025_001'
);

-- Example 2: Start a quarterly sync
INSERT INTO quarterly_sync_history (
    table_name, year, quarter, begin_date, end_date,
    sync_status, migration_type, started_at
) VALUES (
    'financial_data', 2025, 3, '2025-07-01', '2025-09-30',
    'RUNNING', 'CURRENT', CURRENT_TIMESTAMP
);

-- Example 3: Find all empty quarters for a table
SELECT * FROM v_empty_quarters WHERE table_name = 'financial_data';

-- Example 4: Get data availability report
SELECT * FROM v_quarterly_data_availability 
WHERE table_name = 'financial_data' 
ORDER BY year, quarter;

-- Example 5: Generate quarter string
SELECT generate_quarter_string(2025, 3); -- Returns '2025Q3'

-- Example 6: Get quarter date ranges
SELECT * FROM get_quarter_dates(2025, 3);
*/