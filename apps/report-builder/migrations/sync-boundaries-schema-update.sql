-- Sync Boundaries Database Schema Updates
-- Adds permanent data tracking and boundary configuration support
-- Version: 1.0.0
-- Date: 2025-01-27

-- ============================================================================
-- TABLE: sync_boundaries_config
-- Stores sync boundary configuration for different data types
-- ============================================================================

CREATE TABLE IF NOT EXISTS sync_boundaries_config (
    id SERIAL PRIMARY KEY,
    config_name VARCHAR(100) NOT NULL UNIQUE,
    permanent_data_cutoff_date DATE NOT NULL,
    ongoing_sync_start_date DATE NOT NULL,
    permanent_tables TEXT[] NOT NULL DEFAULT '{}',
    regular_tables TEXT[] NOT NULL DEFAULT '{}',
    permanent_end_year INTEGER NOT NULL,
    permanent_end_quarter INTEGER NOT NULL CHECK (permanent_end_quarter BETWEEN 1 AND 4),
    ongoing_start_year INTEGER NOT NULL,
    ongoing_start_quarter INTEGER NOT NULL CHECK (ongoing_start_quarter BETWEEN 1 AND 4),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    description TEXT
);

-- Insert default configuration
INSERT INTO sync_boundaries_config (
    config_name,
    permanent_data_cutoff_date,
    ongoing_sync_start_date,
    permanent_tables,
    regular_tables,
    permanent_end_year,
    permanent_end_quarter,
    ongoing_start_year,
    ongoing_start_quarter,
    description
) VALUES (
    'default',
    '2025-03-31',
    '2025-04-01',
    ARRAY['satislar', 'alislar'],
    ARRAY['stoklar', 'cariler', 'envanter'],
    2025,
    1,
    2025,
    2,
    'Default sync boundaries: permanent data until 2025 Q1, ongoing sync from 2025 Q2'
) ON CONFLICT (config_name) DO NOTHING;

-- ============================================================================
-- TABLE: permanent_data_status
-- Tracks permanent data download and synchronization status
-- ============================================================================

CREATE TABLE IF NOT EXISTS permanent_data_status (
    id SERIAL PRIMARY KEY,
    table_name VARCHAR(50) NOT NULL,
    year INTEGER NOT NULL,
    quarter INTEGER NOT NULL CHECK (quarter BETWEEN 1 AND 4),
    begin_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'downloading', 'completed', 'failed', 'skipped')),
    record_count INTEGER DEFAULT 0,
    download_started_at TIMESTAMP WITH TIME ZONE,
    download_completed_at TIMESTAMP WITH TIME ZONE,
    last_attempt_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    attempt_count INTEGER DEFAULT 0,
    error_message TEXT,
    file_size_bytes BIGINT,
    checksum VARCHAR(64),
    is_permanent BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    UNIQUE(table_name, year, quarter)
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_permanent_data_status_table_year_quarter 
    ON permanent_data_status(table_name, year, quarter);
CREATE INDEX IF NOT EXISTS idx_permanent_data_status_status 
    ON permanent_data_status(status);
CREATE INDEX IF NOT EXISTS idx_permanent_data_status_is_permanent 
    ON permanent_data_status(is_permanent);
CREATE INDEX IF NOT EXISTS idx_permanent_data_status_dates 
    ON permanent_data_status(begin_date, end_date);

-- ============================================================================
-- TABLE: sync_operations (Enhanced)
-- Add boundary awareness to existing sync operations tracking
-- ============================================================================

-- Add new columns to sync_operations if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'sync_operations' AND column_name = 'is_permanent_data') THEN
        ALTER TABLE sync_operations ADD COLUMN is_permanent_data BOOLEAN DEFAULT false;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'sync_operations' AND column_name = 'boundary_config_id') THEN
        ALTER TABLE sync_operations ADD COLUMN boundary_config_id INTEGER REFERENCES sync_boundaries_config(id);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'sync_operations' AND column_name = 'quarter_year') THEN
        ALTER TABLE sync_operations ADD COLUMN quarter_year INTEGER;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'sync_operations' AND column_name = 'quarter_number') THEN
        ALTER TABLE sync_operations ADD COLUMN quarter_number INTEGER CHECK (quarter_number BETWEEN 1 AND 4);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'sync_operations' AND column_name = 'sync_type') THEN
        ALTER TABLE sync_operations ADD COLUMN sync_type VARCHAR(20) DEFAULT 'ongoing' 
            CHECK (sync_type IN ('permanent', 'ongoing', 'regular'));
    END IF;
END $$;

-- Create indexes for new columns
CREATE INDEX IF NOT EXISTS idx_sync_operations_is_permanent_data 
    ON sync_operations(is_permanent_data);
CREATE INDEX IF NOT EXISTS idx_sync_operations_sync_type 
    ON sync_operations(sync_type);
CREATE INDEX IF NOT EXISTS idx_sync_operations_quarter 
    ON sync_operations(quarter_year, quarter_number);

-- ============================================================================
-- TABLE: quarterly_sync_sessions (Enhanced)
-- Track quarterly sync sessions with boundary awareness
-- ============================================================================

CREATE TABLE IF NOT EXISTS quarterly_sync_sessions (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) NOT NULL UNIQUE,
    boundary_config_id INTEGER REFERENCES sync_boundaries_config(id),
    start_year INTEGER NOT NULL,
    end_year INTEGER NOT NULL,
    tables TEXT[] NOT NULL,
    total_quarters INTEGER NOT NULL DEFAULT 0,
    completed_quarters INTEGER NOT NULL DEFAULT 0,
    empty_quarters INTEGER NOT NULL DEFAULT 0,
    failed_quarters INTEGER NOT NULL DEFAULT 0,
    skipped_quarters INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'running', 'paused', 'completed', 'failed', 'cancelled')),
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    paused_at TIMESTAMP WITH TIME ZONE,
    resumed_at TIMESTAMP WITH TIME ZONE,
    current_quarter_year INTEGER,
    current_quarter_number INTEGER CHECK (current_quarter_number BETWEEN 1 AND 4),
    current_table VARCHAR(50),
    ignore_boundaries BOOLEAN DEFAULT false,
    processing_mode VARCHAR(20) DEFAULT 'boundary-aware' 
        CHECK (processing_mode IN ('boundary-aware', 'legacy', 'emergency')),
    error_message TEXT,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for quarterly sync sessions
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_sessions_session_id 
    ON quarterly_sync_sessions(session_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_sessions_status 
    ON quarterly_sync_sessions(status);
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_sessions_processing_mode 
    ON quarterly_sync_sessions(processing_mode);
CREATE INDEX IF NOT EXISTS idx_quarterly_sync_sessions_started_at 
    ON quarterly_sync_sessions(started_at);

-- ============================================================================
-- TABLE: quarterly_operation_logs
-- Detailed logging for each quarterly operation
-- ============================================================================

CREATE TABLE IF NOT EXISTS quarterly_operation_logs (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    year INTEGER NOT NULL,
    quarter INTEGER NOT NULL CHECK (quarter BETWEEN 1 AND 4),
    begin_date DATE NOT NULL,
    end_date DATE NOT NULL,
    operation_type VARCHAR(20) NOT NULL DEFAULT 'sync' 
        CHECK (operation_type IN ('sync', 'download', 'verify', 'retry')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' 
        CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'empty', 'skipped')),
    record_count INTEGER DEFAULT 0,
    processing_time_ms INTEGER,
    api_response_size_bytes INTEGER,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    error_message TEXT,
    error_type VARCHAR(50),
    retry_count INTEGER DEFAULT 0,
    is_permanent_quarter BOOLEAN DEFAULT false,
    is_ongoing_quarter BOOLEAN DEFAULT false,
    boundary_validation JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (session_id) REFERENCES quarterly_sync_sessions(session_id) ON DELETE CASCADE
);

-- Create indexes for quarterly operation logs
CREATE INDEX IF NOT EXISTS idx_quarterly_operation_logs_session_id 
    ON quarterly_operation_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_operation_logs_table_year_quarter 
    ON quarterly_operation_logs(table_name, year, quarter);
CREATE INDEX IF NOT EXISTS idx_quarterly_operation_logs_status 
    ON quarterly_operation_logs(status);
CREATE INDEX IF NOT EXISTS idx_quarterly_operation_logs_operation_type 
    ON quarterly_operation_logs(operation_type);
CREATE INDEX IF NOT EXISTS idx_quarterly_operation_logs_is_permanent 
    ON quarterly_operation_logs(is_permanent_quarter);

-- ============================================================================
-- VIEWS: Boundary-aware reporting views
-- ============================================================================

-- View: Current permanent data status
CREATE OR REPLACE VIEW v_permanent_data_summary AS
SELECT 
    table_name,
    COUNT(*) as total_quarters,
    COUNT(*) FILTER (WHERE status = 'completed') as completed_quarters,
    COUNT(*) FILTER (WHERE status = 'failed') as failed_quarters,
    COUNT(*) FILTER (WHERE status = 'pending') as pending_quarters,
    SUM(record_count) as total_records,
    MIN(begin_date) as earliest_date,
    MAX(end_date) as latest_date,
    MAX(download_completed_at) as last_download_completion
FROM permanent_data_status
WHERE is_permanent = true
GROUP BY table_name;

-- View: Ongoing sync readiness
CREATE OR REPLACE VIEW v_ongoing_sync_readiness AS
WITH boundary_config AS (
    SELECT * FROM sync_boundaries_config WHERE is_active = true LIMIT 1
),
current_quarter AS (
    SELECT 
        EXTRACT(YEAR FROM CURRENT_DATE) as current_year,
        EXTRACT(QUARTER FROM CURRENT_DATE) as current_quarter
)
SELECT 
    bc.config_name,
    bc.ongoing_sync_start_date,
    bc.permanent_data_cutoff_date,
    CASE 
        WHEN CURRENT_DATE >= bc.ongoing_sync_start_date THEN 'ready'
        ELSE 'waiting'
    END as sync_readiness,
    CASE 
        WHEN cq.current_year > bc.ongoing_start_year 
             OR (cq.current_year = bc.ongoing_start_year AND cq.current_quarter >= bc.ongoing_start_quarter) 
        THEN 'active'
        ELSE 'future'
    END as quarter_status,
    cq.current_year,
    cq.current_quarter
FROM boundary_config bc
CROSS JOIN current_quarter cq;

-- View: Boundary compliance check
CREATE OR REPLACE VIEW v_boundary_compliance AS
SELECT 
    qol.table_name,
    qol.year,
    qol.quarter,
    qol.status,
    qol.is_permanent_quarter,
    qol.is_ongoing_quarter,
    bc.ongoing_start_year,
    bc.ongoing_start_quarter,
    CASE 
        WHEN qol.is_permanent_quarter = true AND qol.year < bc.ongoing_start_year THEN 'compliant'
        WHEN qol.is_permanent_quarter = true AND qol.year = bc.ongoing_start_year AND qol.quarter < bc.ongoing_start_quarter THEN 'compliant'
        WHEN qol.is_ongoing_quarter = true AND qol.year > bc.ongoing_start_year THEN 'compliant'
        WHEN qol.is_ongoing_quarter = true AND qol.year = bc.ongoing_start_year AND qol.quarter >= bc.ongoing_start_quarter THEN 'compliant'
        ELSE 'non-compliant'
    END as boundary_compliance
FROM quarterly_operation_logs qol
CROSS JOIN (SELECT * FROM sync_boundaries_config WHERE is_active = true LIMIT 1) bc
ORDER BY qol.year, qol.quarter, qol.table_name;

-- ============================================================================
-- FUNCTIONS: Boundary management functions
-- ============================================================================

-- Function: Check if a quarter is permanent
CREATE OR REPLACE FUNCTION is_permanent_quarter(p_year INTEGER, p_quarter INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
    boundary_config RECORD;
BEGIN
    SELECT * INTO boundary_config 
    FROM sync_boundaries_config 
    WHERE is_active = true 
    LIMIT 1;
    
    IF NOT FOUND THEN
        RETURN false;
    END IF;
    
    RETURN (p_year < boundary_config.permanent_end_year) OR 
           (p_year = boundary_config.permanent_end_year AND p_quarter <= boundary_config.permanent_end_quarter);
END;
$$ LANGUAGE plpgsql;

-- Function: Check if a quarter is ongoing
CREATE OR REPLACE FUNCTION is_ongoing_quarter(p_year INTEGER, p_quarter INTEGER)
RETURNS BOOLEAN AS $$
DECLARE
    boundary_config RECORD;
BEGIN
    SELECT * INTO boundary_config 
    FROM sync_boundaries_config 
    WHERE is_active = true 
    LIMIT 1;
    
    IF NOT FOUND THEN
        RETURN true; -- Default to ongoing if no config
    END IF;
    
    RETURN (p_year > boundary_config.ongoing_start_year) OR 
           (p_year = boundary_config.ongoing_start_year AND p_quarter >= boundary_config.ongoing_start_quarter);
END;
$$ LANGUAGE plpgsql;

-- Function: Get quarters for sync (boundary-aware)
CREATE OR REPLACE FUNCTION get_quarters_for_sync(p_table_name TEXT, p_end_year INTEGER DEFAULT NULL)
RETURNS TABLE(year INTEGER, quarter INTEGER, begin_date DATE, end_date DATE, is_permanent BOOLEAN, is_ongoing BOOLEAN) AS $$
DECLARE
    boundary_config RECORD;
    end_year INTEGER;
BEGIN
    SELECT * INTO boundary_config 
    FROM sync_boundaries_config 
    WHERE is_active = true 
    LIMIT 1;
    
    end_year := COALESCE(p_end_year, EXTRACT(YEAR FROM CURRENT_DATE)::INTEGER);
    
    -- For permanent tables (satislar, alislar), only return ongoing quarters
    IF p_table_name = ANY(boundary_config.permanent_tables) THEN
        RETURN QUERY
        WITH quarters AS (
            SELECT 
                y.year_val as year,
                q.quarter_val as quarter,
                make_date(y.year_val, (q.quarter_val - 1) * 3 + 1, 1) as begin_date,
                (make_date(y.year_val, q.quarter_val * 3, 1) + interval '1 month' - interval '1 day')::date as end_date
            FROM 
                generate_series(boundary_config.ongoing_start_year, end_year) y(year_val),
                generate_series(1, 4) q(quarter_val)
            WHERE 
                (y.year_val > boundary_config.ongoing_start_year) OR 
                (y.year_val = boundary_config.ongoing_start_year AND q.quarter_val >= boundary_config.ongoing_start_quarter)
        )
        SELECT 
            q.year,
            q.quarter,
            q.begin_date,
            q.end_date,
            is_permanent_quarter(q.year, q.quarter) as is_permanent,
            is_ongoing_quarter(q.year, q.quarter) as is_ongoing
        FROM quarters q
        ORDER BY q.year, q.quarter;
    ELSE
        -- For regular tables, return empty (they use full refresh, not quarters)
        RETURN;
    END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- TRIGGERS: Auto-update timestamps
-- ============================================================================

-- Trigger function for updating timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply triggers to tables with updated_at columns
DO $$ 
BEGIN
    -- sync_boundaries_config
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_update_sync_boundaries_config_updated_at') THEN
        CREATE TRIGGER trigger_update_sync_boundaries_config_updated_at
            BEFORE UPDATE ON sync_boundaries_config
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    -- permanent_data_status
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_update_permanent_data_status_updated_at') THEN
        CREATE TRIGGER trigger_update_permanent_data_status_updated_at
            BEFORE UPDATE ON permanent_data_status
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
    
    -- quarterly_sync_sessions
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trigger_update_quarterly_sync_sessions_updated_at') THEN
        CREATE TRIGGER trigger_update_quarterly_sync_sessions_updated_at
            BEFORE UPDATE ON quarterly_sync_sessions
            FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- ============================================================================
-- SAMPLE DATA: Populate permanent data status for 2007-2025 Q1
-- ============================================================================

-- Insert permanent data tracking records for satislar and alislar (2007-2025 Q1)
INSERT INTO permanent_data_status (table_name, year, quarter, begin_date, end_date, status, is_permanent)
SELECT 
    table_name,
    year_val as year,
    quarter_val as quarter,
    make_date(year_val, (quarter_val - 1) * 3 + 1, 1) as begin_date,
    (make_date(year_val, quarter_val * 3, 1) + interval '1 month' - interval '1 day')::date as end_date,
    'pending' as status,
    true as is_permanent
FROM 
    unnest(ARRAY['satislar', 'alislar']) as table_name,
    generate_series(2007, 2025) as year_val,
    generate_series(1, 4) as quarter_val
WHERE 
    year_val < 2025 OR (year_val = 2025 AND quarter_val = 1)
ON CONFLICT (table_name, year, quarter) DO NOTHING;

-- ============================================================================
-- GRANTS: Ensure proper permissions
-- ============================================================================

-- Grant permissions to application user (replace 'app_user' with actual username)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- ============================================================================
-- COMPLETION LOG
-- ============================================================================

INSERT INTO schema_migrations (version, description, applied_at) 
VALUES (
    'sync_boundaries_v1.0.0',
    'Added sync boundaries configuration and permanent data tracking',
    CURRENT_TIMESTAMP
) ON CONFLICT (version) DO NOTHING;

-- Log completion
DO $$ 
BEGIN
    RAISE NOTICE 'Sync boundaries schema update completed successfully!';
    RAISE NOTICE 'Tables created: sync_boundaries_config, permanent_data_status, quarterly_sync_sessions, quarterly_operation_logs';
    RAISE NOTICE 'Views created: v_permanent_data_summary, v_ongoing_sync_readiness, v_boundary_compliance';
    RAISE NOTICE 'Functions created: is_permanent_quarter, is_ongoing_quarter, get_quarters_for_sync';
    RAISE NOTICE 'Default configuration loaded for 2025 Q1 boundary';
END $$;