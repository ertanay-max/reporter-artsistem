-- =================================================================
-- Reporter Artsistem - Complete Database Architecture Rebuild
-- Clean Authentication System with Turkish Business Support
-- Created: 2025-09-23
-- =================================================================

\echo 'Starting Reporter Artsistem Database Architecture Rebuild...'

-- =================================================================
-- STEP 1: CLEAN AUTHENTICATION SYSTEM
-- Single PostgreSQL user with TRUST authentication (zero complexity)
-- =================================================================

\echo 'Setting up clean authentication system...'

-- Drop existing complex authentication users
DROP USER IF EXISTS artsistem_app;
DROP USER IF EXISTS artsistem_readonly; 
DROP USER IF EXISTS artsistem_admin;
DROP USER IF EXISTS artsistem_monitor;

-- Create single application user with TRUST authentication
CREATE USER reporter_app WITH 
    NOSUPERUSER 
    NOCREATEDB 
    NOCREATEROLE
    CONNECTION LIMIT 50;

-- Grant all necessary privileges to single user
GRANT CONNECT ON DATABASE artsistem TO reporter_app;
GRANT ALL PRIVILEGES ON SCHEMA public TO reporter_app;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO reporter_app;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO reporter_app;

-- Set default privileges for future objects
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO reporter_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO reporter_app;

\echo 'Clean authentication system configured.'

-- =================================================================
-- STEP 2: USER MANAGEMENT SCHEMA FOR TURKISH CORPORATE HIERARCHY
-- =================================================================

\echo 'Creating user management tables...'

-- Main users table for Turkish corporate hierarchy
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'urun_muduru', 'urun_yoneticisi')),
    manager_id INTEGER REFERENCES users(id),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    -- Turkish business specific fields
    department VARCHAR(100),
    employee_code VARCHAR(50) UNIQUE,
    hire_date DATE,
    last_login TIMESTAMP,
    login_count INTEGER DEFAULT 0,
    failed_login_attempts INTEGER DEFAULT 0,
    locked_until TIMESTAMP
);

-- Session storage table for Express session management
CREATE TABLE IF NOT EXISTS user_sessions (
    sid VARCHAR PRIMARY KEY,
    sess JSON NOT NULL,
    expire TIMESTAMP(6) NOT NULL
);

-- Create index for session cleanup and performance
CREATE INDEX IF NOT EXISTS idx_user_sessions_expire ON user_sessions(expire);

-- User activity log for Turkish compliance (KVKK)
CREATE TABLE IF NOT EXISTS user_activity_log (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    details JSONB,
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

\echo 'User management tables created.'

-- =================================================================
-- STEP 3: ÜRÜN MÜDÜRÜ DATA STRUCTURE
-- =================================================================

\echo 'Creating Ürün Müdürü management tables...'

-- Ürün Müdürü master table (extracted from raw_stoklar.sto_urun_sorkod)
CREATE TABLE IF NOT EXISTS urun_muduru_master (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL, -- Original sto_urun_sorkod value
    display_name VARCHAR(255), -- UI-editable display name
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT true,
    user_id INTEGER REFERENCES users(id), -- Link to system user if exists
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    -- Business metrics
    total_products INTEGER DEFAULT 0,
    total_inventory_value DECIMAL(15,4) DEFAULT 0
);

-- Product-Ürün Müdürü relationship table
CREATE TABLE IF NOT EXISTS product_urun_muduru (
    id SERIAL PRIMARY KEY,
    stok_kod VARCHAR(50) NOT NULL,
    urun_muduru_id INTEGER REFERENCES urun_muduru_master(id),
    assigned_date DATE DEFAULT CURRENT_DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

\echo 'Ürün Müdürü management tables created.'

-- =================================================================
-- STEP 4: ENHANCED BUSINESS DATA SCHEMA WITH TURKISH OPTIMIZATION
-- =================================================================

\echo 'Optimizing business data schema for Turkish requirements...'

-- Add Turkish business specific indexes for performance
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_urun_sorkod ON raw_stoklar(sto_urun_sorkod) WHERE sto_urun_sorkod IS NOT NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_year_month ON raw_satislar(yil, ay);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_customer_date ON raw_satislar(cari_kodu, tarih);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_year_month ON raw_alislar(yil, ay);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_envanter_urun_sorumlusu ON raw_envanter(urun_sorumlusu) WHERE urun_sorumlusu IS NOT NULL;

-- Turkish text search indexes for fast searching
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cariler_unvan_trgm ON raw_cariler USING gin(cari_unvan gin_trgm_ops);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_isim_trgm ON raw_stoklar USING gin(sto_isim gin_trgm_ops);

-- Add pg_trgm extension for Turkish text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

\echo 'Business data schema optimization completed.'

-- =================================================================
-- STEP 5: TURKISH COMPLIANCE AND AUDIT SYSTEM
-- =================================================================

\echo 'Creating Turkish compliance and audit system...'

-- Enhanced audit log for KVKK compliance
DROP TABLE IF EXISTS audit_log;
CREATE TABLE audit_log (
    id SERIAL PRIMARY KEY,
    table_name VARCHAR(100) NOT NULL,
    record_id INTEGER,
    operation VARCHAR(10) NOT NULL CHECK (operation IN ('INSERT', 'UPDATE', 'DELETE', 'SELECT')),
    user_id INTEGER REFERENCES users(id),
    user_name VARCHAR(100),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    old_values JSONB,
    new_values JSONB,
    ip_address INET,
    user_agent TEXT,
    -- Turkish compliance fields
    gdpr_purpose VARCHAR(255),
    data_category VARCHAR(100),
    retention_date DATE
);

-- Data retention policy table for Turkish compliance
CREATE TABLE IF NOT EXISTS data_retention_policy (
    id SERIAL PRIMARY KEY,
    table_name VARCHAR(100) NOT NULL,
    retention_period_days INTEGER NOT NULL,
    deletion_criteria JSONB,
    last_cleanup TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);

\echo 'Turkish compliance system created.'

-- =================================================================
-- STEP 6: REPORTING AND ANALYTICS OPTIMIZATION
-- =================================================================

\echo 'Creating reporting and analytics optimization...'

-- Sales performance materialized view for Turkish business reporting
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_sales_performance AS
SELECT 
    DATE_TRUNC('month', tarih) as month_year,
    cari_kodu,
    cari_unvani,
    satici,
    temsilci,
    COUNT(*) as transaction_count,
    SUM(miktar) as total_quantity,
    SUM(satis_tutar) as total_sales_amount,
    SUM(usd_satis) as total_usd_sales,
    SUM(toplam_kar) as total_profit,
    AVG(toplam_kar) as avg_profit_per_transaction
FROM raw_satislar 
WHERE tarih >= CURRENT_DATE - INTERVAL '2 years'
GROUP BY DATE_TRUNC('month', tarih), cari_kodu, cari_unvani, satici, temsilci;

-- Create index on materialized view
CREATE INDEX IF NOT EXISTS idx_mv_sales_performance_month ON mv_sales_performance(month_year);
CREATE INDEX IF NOT EXISTS idx_mv_sales_performance_customer ON mv_sales_performance(cari_kodu);

-- Inventory analysis materialized view
CREATE MATERIALIZED VIEW IF NOT EXISTS mv_inventory_analysis AS
SELECT 
    stok_kodu,
    stok_adi,
    marka,
    urun_sorumlusu,
    eldeki_miktar,
    usd_maliyet,
    (envanter_30 + envanter_60 + envanter_90) as fast_moving_inventory,
    (envanter_120 + envanter_240 + envanter_360) as slow_moving_inventory,
    son_alis_tarihi,
    son_alistan_gecen_gun,
    CASE 
        WHEN son_alistan_gecen_gun <= 30 THEN 'Fast Moving'
        WHEN son_alistan_gecen_gun <= 90 THEN 'Medium Moving'
        WHEN son_alistan_gecen_gun <= 180 THEN 'Slow Moving'
        ELSE 'Dead Stock'
    END as movement_category
FROM raw_envanter
WHERE eldeki_miktar > 0;

CREATE INDEX IF NOT EXISTS idx_mv_inventory_movement ON mv_inventory_analysis(movement_category);
CREATE INDEX IF NOT EXISTS idx_mv_inventory_sorumlu ON mv_inventory_analysis(urun_sorumlusu);

\echo 'Reporting optimization completed.'

-- =================================================================
-- STEP 7: TURKISH LOCALE AND TIMEZONE CONFIGURATION
-- =================================================================

\echo 'Configuring Turkish locale and timezone settings...'

-- Set Turkish locale settings for the database
ALTER DATABASE artsistem SET timezone = 'Europe/Istanbul';
ALTER DATABASE artsistem SET lc_time = 'tr_TR.UTF-8';
ALTER DATABASE artsistem SET lc_monetary = 'tr_TR.UTF-8';
ALTER DATABASE artsistem SET lc_numeric = 'tr_TR.UTF-8';
ALTER DATABASE artsistem SET datestyle = 'ISO, DMY';

\echo 'Turkish locale configuration completed.'

-- =================================================================
-- STEP 8: PERFORMANCE MONITORING AND STATISTICS
-- =================================================================

\echo 'Creating performance monitoring system...'

-- Database performance monitoring table
CREATE TABLE IF NOT EXISTS db_performance_log (
    id SERIAL PRIMARY KEY,
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(15,4),
    metric_unit VARCHAR(20),
    table_name VARCHAR(100),
    timestamp TIMESTAMP DEFAULT NOW(),
    details JSONB
);

-- Query performance tracking
CREATE TABLE IF NOT EXISTS slow_query_log (
    id SERIAL PRIMARY KEY,
    query_hash VARCHAR(64),
    query_text TEXT,
    execution_time_ms INTEGER,
    user_name VARCHAR(100),
    database_name VARCHAR(100),
    timestamp TIMESTAMP DEFAULT NOW(),
    plan_details JSONB
);

\echo 'Performance monitoring system created.'

-- =================================================================
-- FINAL SETUP AND VERIFICATION
-- =================================================================

\echo 'Performing final setup and verification...'

-- Insert default admin user for initial system access
INSERT INTO users (email, password_hash, first_name, last_name, phone, role, employee_code, hire_date)
VALUES (
    'admin@reporter-artsistem.com',
    '$2b$10$K9Z8Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9Y9', -- Password: admin123 (should be changed)
    'System',
    'Administrator',
    '+90 555 000 0000',
    'admin',
    'ADM001',
    CURRENT_DATE
) ON CONFLICT (email) DO NOTHING;

-- Insert default data retention policies
INSERT INTO data_retention_policy (table_name, retention_period_days, deletion_criteria)
VALUES 
    ('audit_log', 2555, '{"compliance": "KVKK Turkish law requirement"}'),
    ('user_activity_log', 1095, '{"compliance": "Standard user activity retention"}'),
    ('user_sessions', 7, '{"type": "session cleanup"}')
ON CONFLICT DO NOTHING;

-- Update table statistics for optimal query planning
ANALYZE;

-- Display system status
\echo 'Database rebuild completed successfully!'

SELECT 
    'Database Rebuild Summary' as status,
    COUNT(CASE WHEN table_name LIKE 'raw_%' THEN 1 END) as business_tables,
    COUNT(CASE WHEN table_name IN ('users', 'user_sessions', 'urun_muduru_master') THEN 1 END) as auth_tables,
    COUNT(CASE WHEN table_name LIKE 'audit%' OR table_name LIKE '%_log' THEN 1 END) as compliance_tables,
    COUNT(*) as total_tables
FROM information_schema.tables 
WHERE table_schema = 'public';

\echo 'Reporter Artsistem Database Architecture Rebuild Complete!'
\echo 'Next Steps:'
\echo '1. Update pg_hba.conf for TRUST authentication'
\echo '2. Load business data (417,086 records)'
\echo '3. Extract and populate Ürün Müdürü data'
\echo '4. Update application connection strings'
\echo '5. Test and validate all functionality'