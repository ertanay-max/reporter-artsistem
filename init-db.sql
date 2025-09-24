-- PostgreSQL Database Initialization Script
-- Turkish ERP Reporter Artsistem - Production Authentication Setup
-- Created: 2025-09-23

\echo 'Starting PostgreSQL database initialization for Turkish ERP Reporter Artsistem...'

-- Create application users with proper roles and passwords
\echo 'Creating application users...'

-- Primary application user (read/write operations)
CREATE USER artsistem_app WITH 
    PASSWORD 'artsistem_secure_2024'
    NOSUPERUSER 
    NOCREATEDB 
    NOCREATEROLE
    CONNECTION LIMIT 20;

-- Read-only user for reports and analytics
CREATE USER artsistem_readonly WITH 
    PASSWORD 'readonly_secure_2024'
    NOSUPERUSER 
    NOCREATEDB 
    NOCREATEROLE
    CONNECTION LIMIT 10;

-- Administrative user for database operations
CREATE USER artsistem_admin WITH 
    PASSWORD 'admin_secure_2024'
    NOSUPERUSER 
    CREATEDB 
    CREATEROLE
    CONNECTION LIMIT 5;

-- Monitoring user for health checks
CREATE USER artsistem_monitor WITH 
    PASSWORD 'monitor_secure_2024'
    NOSUPERUSER 
    NOCREATEDB 
    NOCREATEROLE
    CONNECTION LIMIT 3;

\echo 'Users created successfully.'

-- Grant database connection privileges
\echo 'Granting database privileges...'

GRANT CONNECT ON DATABASE artsistem TO artsistem_app;
GRANT CONNECT ON DATABASE artsistem TO artsistem_readonly;
GRANT CONNECT ON DATABASE artsistem TO artsistem_admin;
GRANT CONNECT ON DATABASE artsistem TO artsistem_monitor;

-- Grant schema usage privileges
GRANT USAGE ON SCHEMA public TO artsistem_app;
GRANT USAGE ON SCHEMA public TO artsistem_readonly;
GRANT ALL ON SCHEMA public TO artsistem_admin;
GRANT USAGE ON SCHEMA public TO artsistem_monitor;

\echo 'Database privileges granted.'

-- Create business data tables for Turkish ERP system
\echo 'Creating business data tables...'

-- Customer Master Table (Cari Kartları)
CREATE TABLE IF NOT EXISTS raw_cariler (
    id SERIAL PRIMARY KEY,
    cari_kod VARCHAR(50) UNIQUE NOT NULL,
    cari_unvan VARCHAR(255) NOT NULL,
    cari_vdaire_no VARCHAR(50),
    cari_temsilci_kodu VARCHAR(50),
    adr_il VARCHAR(100),
    cari_doviz_cinsi VARCHAR(10) DEFAULT 'USD',
    sync_status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Stock Master Table (Stok Kartları)
CREATE TABLE IF NOT EXISTS raw_stoklar (
    id SERIAL PRIMARY KEY,
    sto_kod VARCHAR(50) UNIQUE NOT NULL,
    sto_isim VARCHAR(255) NOT NULL,
    sto_uretici_kodu VARCHAR(100),
    bar_kodu VARCHAR(100),
    sto_marka VARCHAR(100),
    sto_doviz_cinsi VARCHAR(10) DEFAULT 'USD',
    sto_kat1_adi VARCHAR(100),
    sto_kat2_adi VARCHAR(100),
    sto_kat3_adi VARCHAR(100),
    sto_urun_sorkod VARCHAR(50),
    last_sync TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Inventory Table (Envanter)
CREATE TABLE IF NOT EXISTS raw_envanter (
    id SERIAL PRIMARY KEY,
    stok_kodu VARCHAR(50) NOT NULL,
    stok_adi VARCHAR(255),
    kat1 VARCHAR(100),
    kat2 VARCHAR(100),
    kat3 VARCHAR(100),
    kat4 VARCHAR(100),
    kat5 VARCHAR(100),
    marka VARCHAR(100),
    urun_sorumlusu VARCHAR(100),
    eldeki_miktar DECIMAL(15,4) DEFAULT 0,
    usd_maliyet DECIMAL(15,4) DEFAULT 0,
    envanter DECIMAL(15,4) DEFAULT 0,
    envanter_360 DECIMAL(15,4) DEFAULT 0,
    envanter_240 DECIMAL(15,4) DEFAULT 0,
    envanter_120 DECIMAL(15,4) DEFAULT 0,
    envanter_90 DECIMAL(15,4) DEFAULT 0,
    envanter_60 DECIMAL(15,4) DEFAULT 0,
    envanter_45 DECIMAL(15,4) DEFAULT 0,
    envanter_30 DECIMAL(15,4) DEFAULT 0,
    son_alistan_gecen_gun INTEGER DEFAULT 0,
    son_alis_tarihi DATE,
    son_alis_fiyat DECIMAL(15,4) DEFAULT 0,
    son_alis_cari_kodu VARCHAR(50),
    son_alis_cari VARCHAR(255),
    son_alis_miktar DECIMAL(15,4) DEFAULT 0,
    son_alis_vade INTEGER DEFAULT 0,
    ciro_3_ay_once DECIMAL(15,4) DEFAULT 0,
    kar_3_ay_once DECIMAL(15,4) DEFAULT 0,
    ciro_2_ay_once DECIMAL(15,4) DEFAULT 0,
    kar_2_ay_once DECIMAL(15,4) DEFAULT 0,
    ciro_1_ay_once DECIMAL(15,4) DEFAULT 0,
    kar_1_ay_once DECIMAL(15,4) DEFAULT 0,
    ciro_mevcut_ay DECIMAL(15,4) DEFAULT 0,
    kar_mevcut_ay DECIMAL(15,4) DEFAULT 0,
    sat_adet_3_ay_once DECIMAL(15,4) DEFAULT 0,
    sat_adet_2_ay_once DECIMAL(15,4) DEFAULT 0,
    sat_adet_1_ay_once DECIMAL(15,4) DEFAULT 0,
    sat_adet_mevcut_ay DECIMAL(15,4) DEFAULT 0,
    ith_ics VARCHAR(50),
    siparis DECIMAL(15,4) DEFAULT 0,
    siparis_istanbul DECIMAL(15,4) DEFAULT 0,
    siparis_ankara DECIMAL(15,4) DEFAULT 0,
    siparis_gaziantep DECIMAL(15,4) DEFAULT 0,
    siparis_toplam DECIMAL(15,4) DEFAULT 0,
    stok_istanbul DECIMAL(15,4) DEFAULT 0,
    stok_ankara DECIMAL(15,4) DEFAULT 0,
    stok_gaziantep DECIMAL(15,4) DEFAULT 0,
    stok_toplam DECIMAL(15,4) DEFAULT 0,
    last_sync TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Purchase Transactions Table (Alış Hareketleri)
CREATE TABLE IF NOT EXISTS raw_alislar (
    id SERIAL PRIMARY KEY,
    db VARCHAR(20),
    donem INTEGER,
    yil INTEGER,
    ay INTEGER,
    tarih DATE,
    seri VARCHAR(10),
    sira INTEGER,
    ft_seri VARCHAR(10),
    ft_sira INTEGER,
    ef_no VARCHAR(50),
    cari_kod VARCHAR(50),
    cari_adi VARCHAR(255),
    stok_kod VARCHAR(50),
    stok_adi VARCHAR(255),
    temel_kategori VARCHAR(100),
    kat1 VARCHAR(100),
    kat2 VARCHAR(100),
    kat3 VARCHAR(100),
    kat4 VARCHAR(100),
    kat5 VARCHAR(100),
    marka VARCHAR(100),
    miktar DECIMAL(15,4) DEFAULT 0,
    alis DECIMAL(15,4) DEFAULT 0,
    al_tutar DECIMAL(15,4) DEFAULT 0,
    al_doviz VARCHAR(10),
    orj DECIMAL(15,4) DEFAULT 0,
    stok_doviz VARCHAR(10),
    orjinal_toplam DECIMAL(15,4) DEFAULT 0,
    usd_toplam DECIMAL(15,4) DEFAULT 0,
    vade INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sales Transactions Table (Satış Hareketleri)
CREATE TABLE IF NOT EXISTS raw_satislar (
    id SERIAL PRIMARY KEY,
    seri VARCHAR(10),
    fat_no VARCHAR(50),
    tarih DATE,
    yil INTEGER,
    ay INTEGER,
    gun INTEGER,
    vade INTEGER DEFAULT 0,
    cari_kodu VARCHAR(50),
    cari_unvani VARCHAR(255),
    vkn VARCHAR(50),
    sevk_ilce VARCHAR(100),
    sevk_il VARCHAR(100),
    sevk_ulke VARCHAR(100),
    cari_ilce VARCHAR(100),
    cari_il VARCHAR(100),
    cari_ulke VARCHAR(100),
    satici VARCHAR(100),
    temsilci VARCHAR(100),
    stok_kodu VARCHAR(50),
    stok_adi VARCHAR(255),
    marka VARCHAR(100),
    temel_kat VARCHAR(100),
    kat1 VARCHAR(100),
    kat2 VARCHAR(100),
    kat3 VARCHAR(100),
    kat4 VARCHAR(100),
    kat5 VARCHAR(100),
    miktar DECIMAL(15,4) DEFAULT 0,
    doviz VARCHAR(10),
    alis DECIMAL(15,4) DEFAULT 0,
    satis DECIMAL(15,4) DEFAULT 0,
    usd_alis DECIMAL(15,4) DEFAULT 0,
    usd_satis DECIMAL(15,4) DEFAULT 0,
    satis_tutar DECIMAL(15,4) DEFAULT 0,
    b_kar DECIMAL(15,4) DEFAULT 0,
    toplam_kar DECIMAL(15,4) DEFAULT 0,
    kaynak VARCHAR(50),
    depo_no VARCHAR(50),
    sth_adr_no VARCHAR(50),
    teslim_turu VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

\echo 'Business data tables created.'

-- Create indexes for performance
\echo 'Creating performance indexes...'

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cariler_kod ON raw_cariler(cari_kod);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cariler_unvan ON raw_cariler(cari_unvan);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kod ON raw_stoklar(sto_kod);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_isim ON raw_stoklar(sto_isim);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_envanter_stok_kodu ON raw_envanter(stok_kodu);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_tarih ON raw_alislar(tarih);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_alislar_cari_kod ON raw_alislar(cari_kod);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_tarih ON raw_satislar(tarih);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_cari_kodu ON raw_satislar(cari_kodu);

\echo 'Performance indexes created.'

-- Grant table privileges to application users
\echo 'Granting table privileges...'

-- Application user (read/write)
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO artsistem_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO artsistem_app;

-- Read-only user (reports)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO artsistem_readonly;

-- Admin user (full access)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO artsistem_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO artsistem_admin;

-- Monitor user (health checks)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO artsistem_monitor;

\echo 'Table privileges granted.'

-- Set default privileges for future tables
\echo 'Setting default privileges...'

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO artsistem_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO artsistem_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO artsistem_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO artsistem_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO artsistem_admin;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO artsistem_monitor;

\echo 'Default privileges set.'

-- Create audit log for Turkish compliance
\echo 'Creating audit infrastructure...'

CREATE TABLE IF NOT EXISTS audit_log (
    id SERIAL PRIMARY KEY,
    table_name VARCHAR(100) NOT NULL,
    operation VARCHAR(10) NOT NULL,
    user_name VARCHAR(100) NOT NULL,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    old_values JSONB,
    new_values JSONB,
    ip_address INET
);

GRANT INSERT, SELECT ON audit_log TO artsistem_app;
GRANT SELECT ON audit_log TO artsistem_readonly;
GRANT ALL ON audit_log TO artsistem_admin;

\echo 'Audit infrastructure created.'

-- Display final status
\echo 'Database initialization completed successfully!'
\echo 'Users created: artsistem_app, artsistem_readonly, artsistem_admin, artsistem_monitor'
\echo 'Tables created: raw_cariler, raw_stoklar, raw_envanter, raw_alislar, raw_satislar'
\echo 'Turkish ERP Reporter Artsistem database is ready for business operations.'

-- Show database statistics
SELECT 
    'Database Setup Complete' as status,
    COUNT(*) as table_count
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE 'raw_%';