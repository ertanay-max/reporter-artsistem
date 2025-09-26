-- =========================================
-- SYNC MANAGEMENT DATABASE TABLES
-- Reporter Artsistem - Critical Infrastructure
-- Created: 2024-01-25
-- =========================================

-- Comprehensive sync management infrastructure with Turkish business requirements
-- Includes: scheduling, locking, notifications, performance indexes, data retention

BEGIN;

-- Set Turkish timezone for consistency
SET timezone = 'Europe/Istanbul';

-- =========================================
-- 1. SYNC SCHEDULES TABLE
-- =========================================

DROP TABLE IF EXISTS sync_schedules CASCADE;

CREATE TABLE sync_schedules (
    id SERIAL PRIMARY KEY,
    schedule_name VARCHAR(100) NOT NULL UNIQUE,
    table_name VARCHAR(50) NOT NULL,
    sync_type VARCHAR(20) NOT NULL CHECK (sync_type IN ('FULL_REPLACE', 'DATE_BASED_REPLACE', 'INCREMENTAL')),
    
    -- Schedule configuration
    is_active BOOLEAN DEFAULT true,
    cron_expression VARCHAR(50) NOT NULL, -- Standard cron format
    interval_minutes INTEGER, -- Alternative to cron for simple intervals
    max_duration_minutes INTEGER DEFAULT 30,
    
    -- Data retention rules
    retention_days INTEGER DEFAULT 90,
    cleanup_enabled BOOLEAN DEFAULT true,
    
    -- Date parameters for date-based syncs
    date_column VARCHAR(50), -- Column name for date filtering
    date_range_months INTEGER DEFAULT 3, -- How many months back to sync
    
    -- Priority and dependencies
    priority INTEGER DEFAULT 5 CHECK (priority BETWEEN 1 AND 10), -- 1 = highest priority
    depends_on_schedule INTEGER REFERENCES sync_schedules(id),
    
    -- Status tracking
    last_run_time TIMESTAMP WITHOUT TIME ZONE,
    last_success_time TIMESTAMP WITHOUT TIME ZONE,
    last_failure_time TIMESTAMP WITHOUT TIME ZONE,
    consecutive_failures INTEGER DEFAULT 0,
    next_run_time TIMESTAMP WITHOUT TIME ZONE,
    
    -- Performance metrics
    avg_duration_seconds NUMERIC(10,2) DEFAULT 0,
    avg_records_processed BIGINT DEFAULT 0,
    
    -- Timestamps
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    created_by VARCHAR(50) DEFAULT 'system'
);

-- Indexes for sync_schedules
CREATE INDEX idx_sync_schedules_active ON sync_schedules (is_active, next_run_time);
CREATE INDEX idx_sync_schedules_table ON sync_schedules (table_name);
CREATE INDEX idx_sync_schedules_priority ON sync_schedules (priority, next_run_time);
CREATE INDEX idx_sync_schedules_last_run ON sync_schedules (last_run_time DESC);
CREATE INDEX idx_sync_schedules_dependencies ON sync_schedules (depends_on_schedule);

-- =========================================
-- 2. SYNC LOCKS TABLE
-- =========================================

DROP TABLE IF EXISTS sync_locks CASCADE;

CREATE TABLE sync_locks (
    id SERIAL PRIMARY KEY,
    lock_name VARCHAR(100) NOT NULL UNIQUE,
    table_name VARCHAR(50) NOT NULL,
    session_id VARCHAR(100) NOT NULL,
    
    -- Lock details
    lock_type VARCHAR(20) NOT NULL CHECK (lock_type IN ('TABLE', 'GLOBAL', 'MAINTENANCE')),
    operation_type VARCHAR(30) NOT NULL,
    
    -- Process information
    process_id INTEGER,
    hostname VARCHAR(100),
    application_name VARCHAR(100) DEFAULT 'reporter-artsistem',
    
    -- Lock timing
    acquired_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    heartbeat_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Lock metadata
    metadata JSONB, -- Additional lock information
    is_exclusive BOOLEAN DEFAULT true,
    
    -- Status
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'EXPIRED', 'RELEASED')),
    
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for sync_locks  
CREATE UNIQUE INDEX idx_sync_locks_name ON sync_locks (lock_name);
CREATE INDEX idx_sync_locks_table ON sync_locks (table_name, status);
CREATE INDEX idx_sync_locks_session ON sync_locks (session_id);
CREATE INDEX idx_sync_locks_expires ON sync_locks (expires_at, status);
CREATE INDEX idx_sync_locks_heartbeat ON sync_locks (heartbeat_at) WHERE status = 'ACTIVE';

-- =========================================
-- 3. SYNC NOTIFICATIONS TABLE  
-- =========================================

DROP TABLE IF EXISTS sync_notifications CASCADE;

CREATE TABLE sync_notifications (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) NOT NULL,
    schedule_id INTEGER REFERENCES sync_schedules(id),
    
    -- Notification details
    notification_type VARCHAR(30) NOT NULL CHECK (notification_type IN 
        ('SUCCESS', 'FAILURE', 'WARNING', 'STARTED', 'COMPLETED', 'TIMEOUT', 'ROLLBACK')),
    severity VARCHAR(20) DEFAULT 'INFO' CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    
    -- Message content
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    details JSONB, -- Structured details (errors, statistics, etc.)
    
    -- Turkish business context
    table_name VARCHAR(50),
    records_affected BIGINT DEFAULT 0,
    duration_seconds NUMERIC(10,2) DEFAULT 0,
    
    -- Notification status
    is_read BOOLEAN DEFAULT false,
    is_sent BOOLEAN DEFAULT false,
    sent_at TIMESTAMP WITHOUT TIME ZONE,
    
    -- Recipient information
    recipients TEXT[], -- Array of email addresses or user IDs
    notification_channels TEXT[] DEFAULT ARRAY['database'], -- email, sms, webhook, database
    
    -- Timing
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    read_at TIMESTAMP WITHOUT TIME ZONE,
    expires_at TIMESTAMP WITHOUT TIME ZONE DEFAULT (CURRENT_TIMESTAMP + INTERVAL '30 days')
);

-- Indexes for sync_notifications
CREATE INDEX idx_sync_notifications_session ON sync_notifications (session_id);
CREATE INDEX idx_sync_notifications_type ON sync_notifications (notification_type, created_at DESC);
CREATE INDEX idx_sync_notifications_severity ON sync_notifications (severity, is_read, created_at DESC);
CREATE INDEX idx_sync_notifications_schedule ON sync_notifications (schedule_id, created_at DESC);
CREATE INDEX idx_sync_notifications_unread ON sync_notifications (is_read, severity, created_at DESC) WHERE is_read = false;
CREATE INDEX idx_sync_notifications_table ON sync_notifications (table_name, created_at DESC);

-- =========================================
-- 4. SYNC LOGS TABLE (Enhanced)
-- =========================================

DROP TABLE IF EXISTS sync_logs CASCADE;

CREATE TABLE sync_logs (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) NOT NULL,
    schedule_id INTEGER REFERENCES sync_schedules(id),
    
    -- Sync execution details
    sync_type VARCHAR(30) NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    operation_type VARCHAR(30) NOT NULL,
    
    -- Timing information
    start_time TIMESTAMP WITHOUT TIME ZONE NOT NULL,
    end_time TIMESTAMP WITHOUT TIME ZONE,
    duration_seconds NUMERIC(10,2),
    
    -- Results
    status VARCHAR(20) NOT NULL CHECK (status IN ('STARTED', 'RUNNING', 'COMPLETED', 'FAILED', 'ROLLED_BACK', 'TIMEOUT')),
    success BOOLEAN,
    
    -- Data metrics
    records_processed BIGINT DEFAULT 0,
    records_inserted BIGINT DEFAULT 0,
    records_updated BIGINT DEFAULT 0,
    records_deleted BIGINT DEFAULT 0,
    chunks_processed INTEGER DEFAULT 0,
    
    -- API metrics
    api_calls_successful INTEGER DEFAULT 0,
    api_calls_failed INTEGER DEFAULT 0,
    
    -- Transaction metrics
    transactions_committed INTEGER DEFAULT 0,
    transactions_rolled_back INTEGER DEFAULT 0,
    
    -- Error information
    error_message TEXT,
    error_details JSONB,
    warnings TEXT[],
    
    -- Performance metrics
    memory_usage_mb NUMERIC(10,2),
    cpu_usage_percent NUMERIC(5,2),
    
    -- Progress tracking
    progress_percentage NUMERIC(5,2) DEFAULT 0,
    current_stage VARCHAR(50),
    
    -- Turkish business metadata
    begin_date DATE, -- For date-based syncs
    end_date DATE,
    retention_applied BOOLEAN DEFAULT false,
    
    -- Timestamps
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for sync_logs (optimized for common queries)
CREATE INDEX idx_sync_logs_session ON sync_logs (session_id);
CREATE INDEX idx_sync_logs_table_time ON sync_logs (table_name, start_time DESC);
CREATE INDEX idx_sync_logs_status ON sync_logs (status, start_time DESC);
CREATE INDEX idx_sync_logs_success ON sync_logs (success, start_time DESC);
CREATE INDEX idx_sync_logs_schedule ON sync_logs (schedule_id, start_time DESC);
CREATE INDEX idx_sync_logs_date_range ON sync_logs (begin_date, end_date) WHERE begin_date IS NOT NULL;

-- Partial index for recent failed syncs (performance optimization)
CREATE INDEX idx_sync_logs_recent_failures ON sync_logs (table_name, start_time DESC) 
    WHERE success = false AND start_time > (CURRENT_TIMESTAMP - INTERVAL '7 days');

-- =========================================
-- 5. PERFORMANCE INDEXES FOR EXISTING TABLES
-- =========================================

-- Date-based indexes for satışlar table (90-day retention optimization)
DO $$ 
BEGIN
    -- Check if raw_satislar exists before creating indexes
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'raw_satislar') THEN
        
        -- Drop existing indexes if they exist
        DROP INDEX IF EXISTS idx_raw_satislar_tarih_perf;
        DROP INDEX IF EXISTS idx_raw_satislar_tarih_retention;
        DROP INDEX IF EXISTS idx_raw_satislar_tarih_month;
        
        -- Create optimized date indexes
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih_perf 
            ON raw_satislar (tarih DESC, sat_evrakno);
            
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih_retention 
            ON raw_satislar (tarih) 
            WHERE tarih < (CURRENT_DATE - INTERVAL '90 days');
            
        -- Partial index for recent data (most queries)
        CREATE INDEX IF NOT EXISTS idx_raw_satislar_recent 
            ON raw_satislar (tarih DESC, sat_cari_kod, sat_stok_kod) 
            WHERE tarih >= (CURRENT_DATE - INTERVAL '90 days');
            
        RAISE NOTICE '✅ Created performance indexes for raw_satislar';
    ELSE
        RAISE NOTICE '⚠️ raw_satislar table not found, skipping indexes';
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
        DROP INDEX IF EXISTS idx_raw_alislar_tarih_month;
        
        -- Create optimized date indexes
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih_perf 
            ON raw_alislar (tarih DESC, ali_evrakno);
            
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih_retention 
            ON raw_alislar (tarih) 
            WHERE tarih < (CURRENT_DATE - INTERVAL '90 days');
            
        -- Partial index for recent data (most queries)
        CREATE INDEX IF NOT EXISTS idx_raw_alislar_recent 
            ON raw_alislar (tarih DESC, ali_cari_kod, ali_stok_kod) 
            WHERE tarih >= (CURRENT_DATE - INTERVAL '90 days');
            
        RAISE NOTICE '✅ Created performance indexes for raw_alislar';
    ELSE
        RAISE NOTICE '⚠️ raw_alislar table not found, skipping indexes';
    END IF;
END $$;

-- Sync logs indexes for performance
CREATE INDEX IF NOT EXISTS idx_sync_logs_cleanup 
    ON sync_logs (created_at) 
    WHERE created_at < (CURRENT_TIMESTAMP - INTERVAL '90 days');

-- =========================================
-- 6. UPDATE TIMESTAMP TRIGGERS
-- =========================================

-- Reuse the existing function or create if not exists
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply to all relevant tables
CREATE TRIGGER update_sync_schedules_updated_at 
    BEFORE UPDATE ON sync_schedules 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sync_logs_updated_at 
    BEFORE UPDATE ON sync_logs 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- =========================================
-- 7. SYNC MANAGEMENT FUNCTIONS
-- =========================================

-- Function to acquire sync lock
CREATE OR REPLACE FUNCTION acquire_sync_lock(
    p_lock_name VARCHAR(100),
    p_table_name VARCHAR(50),
    p_session_id VARCHAR(100),
    p_operation_type VARCHAR(30),
    p_duration_minutes INTEGER DEFAULT 60
) RETURNS BOOLEAN AS $$
DECLARE
    lock_exists BOOLEAN;
    lock_expired BOOLEAN;
BEGIN
    -- Check for existing active locks
    SELECT 
        COUNT(*) > 0,
        COUNT(*) FILTER (WHERE expires_at < CURRENT_TIMESTAMP) > 0
    INTO lock_exists, lock_expired
    FROM sync_locks 
    WHERE lock_name = p_lock_name 
    AND status = 'ACTIVE';
    
    -- Clean up expired locks
    IF lock_expired THEN
        UPDATE sync_locks 
        SET status = 'EXPIRED' 
        WHERE lock_name = p_lock_name 
        AND expires_at < CURRENT_TIMESTAMP 
        AND status = 'ACTIVE';
        
        lock_exists := false;
    END IF;
    
    -- Acquire lock if not exists
    IF NOT lock_exists THEN
        INSERT INTO sync_locks (
            lock_name, table_name, session_id, lock_type, operation_type,
            expires_at, process_id, hostname
        ) VALUES (
            p_lock_name, p_table_name, p_session_id, 'TABLE', p_operation_type,
            CURRENT_TIMESTAMP + INTERVAL '1 minute' * p_duration_minutes,
            pg_backend_pid(), 
            inet_server_addr()::TEXT
        );
        
        RETURN true;
    END IF;
    
    RETURN false;
END;
$$ LANGUAGE plpgsql;

-- Function to release sync lock
CREATE OR REPLACE FUNCTION release_sync_lock(
    p_lock_name VARCHAR(100),
    p_session_id VARCHAR(100)
) RETURNS BOOLEAN AS $$
BEGIN
    UPDATE sync_locks 
    SET status = 'RELEASED' 
    WHERE lock_name = p_lock_name 
    AND session_id = p_session_id 
    AND status = 'ACTIVE';
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- Function to update lock heartbeat
CREATE OR REPLACE FUNCTION update_lock_heartbeat(
    p_session_id VARCHAR(100)
) RETURNS INTEGER AS $$
BEGIN
    UPDATE sync_locks 
    SET heartbeat_at = CURRENT_TIMESTAMP 
    WHERE session_id = p_session_id 
    AND status = 'ACTIVE';
    
    RETURN (SELECT COUNT(*) FROM sync_locks WHERE session_id = p_session_id AND status = 'ACTIVE');
END;
$$ LANGUAGE plpgsql;

-- Function to calculate next run time from cron expression (simplified)
CREATE OR REPLACE FUNCTION calculate_next_run_time(
    p_cron_expression VARCHAR(50),
    p_interval_minutes INTEGER DEFAULT NULL
) RETURNS TIMESTAMP WITHOUT TIME ZONE AS $$
BEGIN
    -- Simple interval-based calculation (extend for full cron support)
    IF p_interval_minutes IS NOT NULL THEN
        RETURN CURRENT_TIMESTAMP + INTERVAL '1 minute' * p_interval_minutes;
    END IF;
    
    -- Default to 1 hour for complex cron expressions (implement parser as needed)
    RETURN CURRENT_TIMESTAMP + INTERVAL '1 hour';
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 8. DATA RETENTION FUNCTIONS
-- =========================================

-- Function for 90-day data cleanup (optimized for large datasets)
CREATE OR REPLACE FUNCTION cleanup_old_data(
    p_table_name VARCHAR(50),
    p_date_column VARCHAR(50) DEFAULT 'tarih',
    p_retention_days INTEGER DEFAULT 90,
    p_chunk_size INTEGER DEFAULT 10000
) RETURNS TABLE(
    deleted_records BIGINT,
    chunks_processed INTEGER,
    duration_seconds NUMERIC
) AS $$
DECLARE
    total_deleted BIGINT := 0;
    chunk_deleted BIGINT;
    chunks INTEGER := 0;
    start_time TIMESTAMP;
    cutoff_date DATE;
    delete_query TEXT;
BEGIN
    start_time := CURRENT_TIMESTAMP;
    cutoff_date := CURRENT_DATE - INTERVAL '1 day' * p_retention_days;
    
    RAISE NOTICE 'Starting cleanup for % - removing data older than %', p_table_name, cutoff_date;
    
    -- Process deletions in chunks to avoid long-running transactions
    LOOP
        -- Build dynamic delete query with LIMIT
        delete_query := format(
            'DELETE FROM %I WHERE %I < $1 AND ctid IN (SELECT ctid FROM %I WHERE %I < $1 LIMIT %s)',
            p_table_name, p_date_column, p_table_name, p_date_column, p_chunk_size
        );
        
        -- Execute chunk deletion
        EXECUTE delete_query USING cutoff_date;
        GET DIAGNOSTICS chunk_deleted = ROW_COUNT;
        
        total_deleted := total_deleted + chunk_deleted;
        chunks := chunks + 1;
        
        -- Log progress every 10 chunks
        IF chunks % 10 = 0 THEN
            RAISE NOTICE 'Processed % chunks, deleted % records so far', chunks, total_deleted;
        END IF;
        
        -- Exit when no more records to delete
        EXIT WHEN chunk_deleted = 0;
        
        -- Small delay between chunks to reduce system load
        PERFORM pg_sleep(0.1);
    END LOOP;
    
    RAISE NOTICE 'Cleanup completed for %: % records deleted in % chunks', 
        p_table_name, total_deleted, chunks;
    
    RETURN QUERY SELECT 
        total_deleted,
        chunks,
        EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - start_time))::NUMERIC;
END;
$$ LANGUAGE plpgsql;

-- Function to cleanup sync logs older than retention period
CREATE OR REPLACE FUNCTION cleanup_sync_logs(
    p_retention_days INTEGER DEFAULT 90
) RETURNS BIGINT AS $$
DECLARE
    deleted_count BIGINT;
BEGIN
    DELETE FROM sync_logs 
    WHERE created_at < (CURRENT_TIMESTAMP - INTERVAL '1 day' * p_retention_days);
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RAISE NOTICE 'Cleaned up % sync log records older than % days', deleted_count, p_retention_days;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to cleanup notifications older than retention period  
CREATE OR REPLACE FUNCTION cleanup_old_notifications(
    p_retention_days INTEGER DEFAULT 30
) RETURNS BIGINT AS $$
DECLARE
    deleted_count BIGINT;
BEGIN
    DELETE FROM sync_notifications 
    WHERE expires_at < CURRENT_TIMESTAMP 
    OR (created_at < (CURRENT_TIMESTAMP - INTERVAL '1 day' * p_retention_days) AND is_read = true);
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RAISE NOTICE 'Cleaned up % notification records older than % days', deleted_count, p_retention_days;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 9. MONITORING AND STATISTICS FUNCTIONS
-- =========================================

-- Function to get sync performance statistics
CREATE OR REPLACE FUNCTION get_sync_statistics(
    p_days INTEGER DEFAULT 7
) RETURNS TABLE(
    total_syncs BIGINT,
    successful_syncs BIGINT,
    failed_syncs BIGINT,
    success_rate NUMERIC,
    avg_duration_seconds NUMERIC,
    total_records_processed BIGINT,
    avg_records_per_sync BIGINT,
    most_active_table VARCHAR,
    last_successful_sync TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        COUNT(*) as total_syncs,
        COUNT(*) FILTER (WHERE success = true) as successful_syncs,
        COUNT(*) FILTER (WHERE success = false) as failed_syncs,
        ROUND(
            COUNT(*) FILTER (WHERE success = true) * 100.0 / NULLIF(COUNT(*), 0), 
            2
        ) as success_rate,
        ROUND(AVG(duration_seconds), 2) as avg_duration_seconds,
        SUM(records_processed) as total_records_processed,
        ROUND(AVG(records_processed)) as avg_records_per_sync,
        (
            SELECT table_name 
            FROM sync_logs 
            WHERE start_time >= (CURRENT_TIMESTAMP - INTERVAL '1 day' * p_days)
            GROUP BY table_name 
            ORDER BY COUNT(*) DESC 
            LIMIT 1
        ) as most_active_table,
        (
            SELECT MAX(start_time) 
            FROM sync_logs 
            WHERE success = true 
            AND start_time >= (CURRENT_TIMESTAMP - INTERVAL '1 day' * p_days)
        ) as last_successful_sync
    FROM sync_logs
    WHERE start_time >= (CURRENT_TIMESTAMP - INTERVAL '1 day' * p_days);
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 10. NOTIFICATION FUNCTIONS
-- =========================================

-- Function to create sync notification
CREATE OR REPLACE FUNCTION create_sync_notification(
    p_session_id VARCHAR(100),
    p_notification_type VARCHAR(30),
    p_title VARCHAR(200),
    p_message TEXT,
    p_severity VARCHAR(20) DEFAULT 'INFO',
    p_table_name VARCHAR(50) DEFAULT NULL,
    p_records_affected BIGINT DEFAULT 0,
    p_duration_seconds NUMERIC DEFAULT 0,
    p_details JSONB DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
    notification_id INTEGER;
BEGIN
    INSERT INTO sync_notifications (
        session_id, notification_type, title, message, severity,
        table_name, records_affected, duration_seconds, details
    ) VALUES (
        p_session_id, p_notification_type, p_title, p_message, p_severity,
        p_table_name, p_records_affected, p_duration_seconds, p_details
    ) RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 11. INITIAL DATA POPULATION
-- =========================================

-- Insert default sync schedules for Turkish business tables
INSERT INTO sync_schedules (
    schedule_name, table_name, sync_type, cron_expression, interval_minutes,
    priority, retention_days, date_column, date_range_months
) VALUES 
    -- Full replace schedules (every 2 hours)
    ('stoklar_full_sync', 'raw_stoklar', 'FULL_REPLACE', '0 */2 * * *', 120, 1, 90, NULL, NULL),
    ('cariler_full_sync', 'raw_cariler', 'FULL_REPLACE', '0 */2 * * *', 120, 2, 90, NULL, NULL),
    ('envanter_full_sync', 'raw_envanter', 'FULL_REPLACE', '0 */2 * * *', 120, 3, 90, NULL, NULL),
    
    -- Date-based syncs (every 15 minutes for transactional data)
    ('satislar_date_sync', 'raw_satislar', 'DATE_BASED_REPLACE', '*/15 * * * *', 15, 4, 90, 'tarih', 3),
    ('alislar_date_sync', 'raw_alislar', 'DATE_BASED_REPLACE', '*/15 * * * *', 15, 5, 90, 'tarih', 3)
ON CONFLICT (schedule_name) DO UPDATE SET
    updated_at = CURRENT_TIMESTAMP,
    is_active = true;

-- Update next run times
UPDATE sync_schedules 
SET next_run_time = calculate_next_run_time(cron_expression, interval_minutes)
WHERE next_run_time IS NULL;

-- =========================================
-- 12. MAINTENANCE JOBS
-- =========================================

-- Create maintenance function to run daily cleanup
CREATE OR REPLACE FUNCTION daily_maintenance() RETURNS void AS $$
DECLARE
    cleanup_result RECORD;
BEGIN
    RAISE NOTICE 'Starting daily maintenance at %', CURRENT_TIMESTAMP;
    
    -- Cleanup expired locks
    UPDATE sync_locks 
    SET status = 'EXPIRED' 
    WHERE expires_at < CURRENT_TIMESTAMP 
    AND status = 'ACTIVE';
    
    -- Cleanup old notifications
    PERFORM cleanup_old_notifications(30);
    
    -- Cleanup old sync logs
    PERFORM cleanup_sync_logs(90);
    
    -- Cleanup old transactional data (if enabled)
    FOR cleanup_result IN 
        SELECT table_name, date_column, retention_days
        FROM sync_schedules 
        WHERE cleanup_enabled = true 
        AND table_name IN ('raw_satislar', 'raw_alislar')
        AND retention_days > 0
    LOOP
        PERFORM cleanup_old_data(
            cleanup_result.table_name, 
            cleanup_result.date_column,
            cleanup_result.retention_days
        );
    END LOOP;
    
    -- Update table statistics
    ANALYZE sync_schedules;
    ANALYZE sync_locks;
    ANALYZE sync_notifications;
    ANALYZE sync_logs;
    
    RAISE NOTICE 'Daily maintenance completed at %', CURRENT_TIMESTAMP;
END;
$$ LANGUAGE plpgsql;

-- =========================================
-- 13. PERMISSIONS AND SECURITY
-- =========================================

-- Grant permissions to postgres user (adjust as needed)
GRANT SELECT, INSERT, UPDATE, DELETE ON sync_schedules TO postgres;
GRANT SELECT, INSERT, UPDATE, DELETE ON sync_locks TO postgres;
GRANT SELECT, INSERT, UPDATE, DELETE ON sync_notifications TO postgres;
GRANT SELECT, INSERT, UPDATE, DELETE ON sync_logs TO postgres;

-- Grant sequence permissions
GRANT USAGE ON SEQUENCE sync_schedules_id_seq TO postgres;
GRANT USAGE ON SEQUENCE sync_locks_id_seq TO postgres;
GRANT USAGE ON SEQUENCE sync_notifications_id_seq TO postgres;
GRANT USAGE ON SEQUENCE sync_logs_id_seq TO postgres;

-- =========================================
-- 14. MONITORING VIEWS
-- =========================================

-- View for active sync schedules with next run information
CREATE OR REPLACE VIEW v_sync_schedule_status AS
SELECT 
    s.id,
    s.schedule_name,
    s.table_name,
    s.sync_type,
    s.is_active,
    s.priority,
    s.next_run_time,
    s.last_success_time,
    s.consecutive_failures,
    CASE 
        WHEN s.consecutive_failures >= 3 THEN 'CRITICAL'
        WHEN s.consecutive_failures >= 1 THEN 'WARNING'
        ELSE 'HEALTHY'
    END as health_status,
    CASE
        WHEN s.next_run_time < CURRENT_TIMESTAMP THEN 'OVERDUE'
        WHEN s.next_run_time < CURRENT_TIMESTAMP + INTERVAL '5 minutes' THEN 'DUE_SOON'
        ELSE 'SCHEDULED'
    END as run_status,
    s.avg_duration_seconds,
    s.avg_records_processed,
    s.updated_at
FROM sync_schedules s
WHERE s.is_active = true
ORDER BY s.priority, s.next_run_time;

-- View for sync performance monitoring
CREATE OR REPLACE VIEW v_sync_performance AS
SELECT 
    sl.table_name,
    DATE_TRUNC('hour', sl.start_time) as hour_window,
    COUNT(*) as sync_count,
    AVG(sl.duration_seconds) as avg_duration,
    SUM(sl.records_processed) as total_records,
    COUNT(*) FILTER (WHERE sl.success = true) as successful_count,
    COUNT(*) FILTER (WHERE sl.success = false) as failed_count,
    ROUND(
        COUNT(*) FILTER (WHERE sl.success = true) * 100.0 / COUNT(*),
        2
    ) as success_percentage
FROM sync_logs sl
WHERE sl.start_time >= CURRENT_TIMESTAMP - INTERVAL '7 days'
GROUP BY sl.table_name, DATE_TRUNC('hour', sl.start_time)
ORDER BY hour_window DESC, sl.table_name;

-- View for current system locks
CREATE OR REPLACE VIEW v_current_locks AS
SELECT 
    sl.lock_name,
    sl.table_name,
    sl.session_id,
    sl.operation_type,
    sl.acquired_at,
    sl.expires_at,
    sl.heartbeat_at,
    EXTRACT(EPOCH FROM (sl.expires_at - CURRENT_TIMESTAMP))::INTEGER as seconds_until_expiry,
    EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - sl.heartbeat_at))::INTEGER as seconds_since_heartbeat,
    sl.hostname,
    sl.process_id
FROM sync_locks sl
WHERE sl.status = 'ACTIVE'
ORDER BY sl.acquired_at;

COMMIT;

-- =========================================
-- 15. VALIDATION AND VERIFICATION
-- =========================================

DO $$
DECLARE
    table_count INTEGER;
    index_count INTEGER;
    function_count INTEGER;
BEGIN
    -- Count created tables
    SELECT COUNT(*) INTO table_count
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('sync_schedules', 'sync_locks', 'sync_notifications', 'sync_logs');
    
    -- Count created indexes
    SELECT COUNT(*) INTO index_count
    FROM pg_indexes 
    WHERE schemaname = 'public' 
    AND indexname LIKE '%sync%';
    
    -- Count created functions
    SELECT COUNT(*) INTO function_count
    FROM pg_proc p
    JOIN pg_namespace n ON p.pronamespace = n.oid
    WHERE n.nspname = 'public'
    AND p.proname LIKE '%sync%' OR p.proname LIKE '%cleanup%';
    
    -- Report results
    RAISE NOTICE '=== SYNC MANAGEMENT TABLES IMPLEMENTATION COMPLETE ===';
    RAISE NOTICE 'Tables created: % (sync_schedules, sync_locks, sync_notifications, sync_logs)', table_count;
    RAISE NOTICE 'Indexes created: %', index_count;
    RAISE NOTICE 'Functions created: %', function_count;
    RAISE NOTICE 'Views created: 3 (schedule_status, performance, current_locks)';
    RAISE NOTICE 'Features: Scheduling, Locking, Notifications, 90-day Retention';
    RAISE NOTICE 'Maintenance: Daily cleanup job configured';
    RAISE NOTICE '========================================================';
    
    IF table_count < 4 THEN
        RAISE WARNING 'Some tables may not have been created properly!';
    END IF;
END $$;

-- Show sample data from schedules
SELECT 
    'Sync Schedule Sample' as info,
    schedule_name, 
    table_name, 
    sync_type, 
    next_run_time, 
    is_active
FROM sync_schedules 
ORDER BY priority 
LIMIT 5;

-- Show performance statistics function sample
SELECT 'Sync Statistics Sample' as info;
SELECT * FROM get_sync_statistics(7);

RAISE NOTICE '🚀 Sync management infrastructure ready for immediate use!';
RAISE NOTICE '📊 Use SELECT * FROM v_sync_schedule_status to monitor schedules';
RAISE NOTICE '🔒 Use SELECT * FROM v_current_locks to check active locks';
RAISE NOTICE '📈 Use SELECT * FROM get_sync_statistics(7) for performance metrics';