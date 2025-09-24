-- Reporter Artsistem Sync Service Database Schema
-- PostgreSQL Database Schema for API Sync Service

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create schema for sync service
CREATE SCHEMA IF NOT EXISTS sync_service;

-- Set search path
SET search_path TO sync_service, public;

-- =====================================================
-- MAIN DATA TABLES
-- =====================================================

-- raw_stoklar (Products/Items) table - 11 fields
CREATE TABLE IF NOT EXISTS raw_stoklar (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sto_kod VARCHAR(50) UNIQUE NOT NULL,
    sto_isim VARCHAR(255) NOT NULL,
    sto_uretici_kodu VARCHAR(100),
    bar_kodu VARCHAR(50),
    sto_marka VARCHAR(100),
    sto_doviz_cinsi VARCHAR(3) DEFAULT 'TL',
    sto_kat1_adi VARCHAR(100),
    sto_kat2_adi VARCHAR(100),
    sto_kat3_adi VARCHAR(100),
    sto_urun_sorkod VARCHAR(50),
    last_sync TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for raw_stoklar
CREATE INDEX IF NOT EXISTS idx_raw_stoklar_sto_kod ON raw_stoklar(sto_kod);
CREATE INDEX IF NOT EXISTS idx_raw_stoklar_sto_marka ON raw_stoklar(sto_marka);
CREATE INDEX IF NOT EXISTS idx_raw_stoklar_sto_kat1 ON raw_stoklar(sto_kat1_adi);
CREATE INDEX IF NOT EXISTS idx_raw_stoklar_updated_at ON raw_stoklar(updated_at);

-- raw_cariler (Customers/Suppliers) table - 7 fields
CREATE TABLE IF NOT EXISTS raw_cariler (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cari_kod VARCHAR(50) UNIQUE NOT NULL,
    cari_unvan VARCHAR(255) NOT NULL,
    cari_vdaire_no VARCHAR(20),
    cari_temsilci_kodu VARCHAR(50),
    adr_il VARCHAR(50),
    cari_doviz_cinsi VARCHAR(3) DEFAULT 'TL',
    sync_status VARCHAR(20) DEFAULT 'synced',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for raw_cariler
CREATE INDEX IF NOT EXISTS idx_raw_cariler_cari_kod ON raw_cariler(cari_kod);
CREATE INDEX IF NOT EXISTS idx_raw_cariler_temsilci ON raw_cariler(cari_temsilci_kodu);
CREATE INDEX IF NOT EXISTS idx_raw_cariler_il ON raw_cariler(adr_il);
CREATE INDEX IF NOT EXISTS idx_raw_cariler_updated_at ON raw_cariler(updated_at);

-- raw_satislar (Sales) table - 42 fields
CREATE TABLE IF NOT EXISTS raw_satislar (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seri VARCHAR(50) NOT NULL,
    fat_no VARCHAR(50) NOT NULL,
    tarih DATE NOT NULL,
    yil INTEGER,
    ay INTEGER,
    gun INTEGER,
    vade INTEGER,
    cari_kodu VARCHAR(50) NOT NULL,
    cari_unvani VARCHAR(255),
    vkn VARCHAR(20),
    sevk_ilce VARCHAR(50),
    sevk_il VARCHAR(50),
    sevk_ulke VARCHAR(50),
    cari_ilce VARCHAR(50),
    cari_il VARCHAR(50),
    cari_ulke VARCHAR(50),
    satici VARCHAR(100),
    temsilci VARCHAR(100),
    stok_kodu VARCHAR(50) NOT NULL,
    stok_adi VARCHAR(255),
    marka VARCHAR(100),
    temel_kat VARCHAR(100),
    kat1 VARCHAR(100),
    kat2 VARCHAR(100),
    kat3 VARCHAR(100),
    kat4 VARCHAR(100),
    kat5 VARCHAR(100),
    miktar DECIMAL(15,4) NOT NULL,
    doviz VARCHAR(3) DEFAULT 'TL',
    alis DECIMAL(15,4),
    satis DECIMAL(15,4),
    usd_alis DECIMAL(15,4),
    usd_satis DECIMAL(15,4),
    satis_tutar DECIMAL(15,4),
    b_kar DECIMAL(15,4),
    toplam_kar DECIMAL(15,4),
    kaynak VARCHAR(50),
    depo_no VARCHAR(20),
    sth_adr_no VARCHAR(20),
    teslim_turu VARCHAR(50),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(seri, fat_no, stok_kodu, tarih)
);

-- Create indexes for raw_satislar
CREATE INDEX IF NOT EXISTS idx_raw_satislar_seri ON raw_satislar(seri);
CREATE INDEX IF NOT EXISTS idx_raw_satislar_fat_no ON raw_satislar(fat_no);
CREATE INDEX IF NOT EXISTS idx_raw_satislar_tarih ON raw_satislar(tarih);
CREATE INDEX IF NOT EXISTS idx_raw_satislar_cari_kodu ON raw_satislar(cari_kodu);
CREATE INDEX IF NOT EXISTS idx_raw_satislar_stok_kodu ON raw_satislar(stok_kodu);
CREATE INDEX IF NOT EXISTS idx_raw_satislar_marka ON raw_satislar(marka);
CREATE INDEX IF NOT EXISTS idx_raw_satislar_satis_tutar ON raw_satislar(satis_tutar);
CREATE INDEX IF NOT EXISTS idx_raw_satislar_updated_at ON raw_satislar(updated_at);

-- raw_alislar (Purchases) table - 32 fields
CREATE TABLE IF NOT EXISTS raw_alislar (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    db VARCHAR(50),
    donem VARCHAR(20),
    yil INTEGER,
    ay INTEGER,
    tarih DATE NOT NULL,
    seri VARCHAR(50) NOT NULL,
    sira VARCHAR(50) NOT NULL,
    ft_seri VARCHAR(50),
    ft_sira VARCHAR(50),
    ef_no VARCHAR(50),
    cari_kod VARCHAR(50) NOT NULL,
    cari_adi VARCHAR(255),
    stok_kod VARCHAR(50) NOT NULL,
    stok_adi VARCHAR(255),
    temel_kategori VARCHAR(100),
    kat1 VARCHAR(100),
    kat2 VARCHAR(100),
    kat3 VARCHAR(100),
    kat4 VARCHAR(100),
    kat5 VARCHAR(100),
    marka VARCHAR(100),
    miktar DECIMAL(15,4) NOT NULL,
    alis DECIMAL(15,4),
    al_tutar DECIMAL(15,4),
    al_doviz VARCHAR(3),
    orj DECIMAL(15,4),
    stok_doviz VARCHAR(3),
    orjinal_toplam DECIMAL(15,4),
    usd_toplam DECIMAL(15,4),
    vade INTEGER,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(seri, sira, stok_kod, tarih)
);

-- Create indexes for raw_alislar
CREATE INDEX IF NOT EXISTS idx_raw_alislar_seri ON raw_alislar(seri);
CREATE INDEX IF NOT EXISTS idx_raw_alislar_sira ON raw_alislar(sira);
CREATE INDEX IF NOT EXISTS idx_raw_alislar_tarih ON raw_alislar(tarih);
CREATE INDEX IF NOT EXISTS idx_raw_alislar_cari_kod ON raw_alislar(cari_kod);
CREATE INDEX IF NOT EXISTS idx_raw_alislar_stok_kod ON raw_alislar(stok_kod);
CREATE INDEX IF NOT EXISTS idx_raw_alislar_marka ON raw_alislar(marka);
CREATE INDEX IF NOT EXISTS idx_raw_alislar_usd_toplam ON raw_alislar(usd_toplam);
CREATE INDEX IF NOT EXISTS idx_raw_alislar_updated_at ON raw_alislar(updated_at);

-- raw_envanter (Inventory) table - 49 fields
CREATE TABLE IF NOT EXISTS raw_envanter (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    stok_kodu VARCHAR(50) NOT NULL,
    stok_adi VARCHAR(255),
    kat1 VARCHAR(100),
    kat2 VARCHAR(100),
    kat3 VARCHAR(100),
    kat4 VARCHAR(100),
    kat5 VARCHAR(100),
    marka VARCHAR(100),
    urun_sorumlusu VARCHAR(100),
    eldeki_miktar DECIMAL(15,4),
    usd_maliyet DECIMAL(15,4),
    envanter DECIMAL(15,4),
    envanter_360 DECIMAL(15,4),
    envanter_240 DECIMAL(15,4),
    envanter_120 DECIMAL(15,4),
    envanter_90 DECIMAL(15,4),
    envanter_60 DECIMAL(15,4),
    envanter_45 DECIMAL(15,4),
    envanter_30 DECIMAL(15,4),
    son_alistan_gecen_gun INTEGER,
    son_alis_tarihi DATE,
    son_alis_fiyat DECIMAL(15,4),
    son_alis_cari_kodu VARCHAR(50),
    son_alis_cari VARCHAR(255),
    son_alis_miktar DECIMAL(15,4),
    son_alis_vade INTEGER,
    ciro_3_ay_once DECIMAL(15,4),
    kar_3_ay_once DECIMAL(15,4),
    ciro_2_ay_once DECIMAL(15,4),
    kar_2_ay_once DECIMAL(15,4),
    ciro_1_ay_once DECIMAL(15,4),
    kar_1_ay_once DECIMAL(15,4),
    ciro_mevcut_ay DECIMAL(15,4),
    kar_mevcut_ay DECIMAL(15,4),
    sat_adet_3_ay_once INTEGER,
    sat_adet_2_ay_once INTEGER,
    sat_adet_1_ay_once INTEGER,
    sat_adet_mevcut_ay INTEGER,
    ith_ics VARCHAR(10),
    siparis INTEGER,
    siparis_istanbul INTEGER,
    siparis_ankara INTEGER,
    siparis_gaziantep INTEGER,
    siparis_toplam INTEGER,
    stok_istanbul INTEGER,
    stok_ankara INTEGER,
    stok_gaziantep INTEGER,
    stok_toplam INTEGER,
    last_sync TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for raw_envanter
CREATE INDEX IF NOT EXISTS idx_raw_envanter_stok_kodu ON raw_envanter(stok_kodu);
CREATE INDEX IF NOT EXISTS idx_raw_envanter_marka ON raw_envanter(marka);
CREATE INDEX IF NOT EXISTS idx_raw_envanter_urun_sorumlusu ON raw_envanter(urun_sorumlusu);
CREATE INDEX IF NOT EXISTS idx_raw_envanter_eldeki_miktar ON raw_envanter(eldeki_miktar);
CREATE INDEX IF NOT EXISTS idx_raw_envanter_updated_at ON raw_envanter(updated_at);

-- =====================================================
-- SYNC SERVICE TABLES
-- =====================================================

-- API Sync Log table
CREATE TABLE IF NOT EXISTS api_sync_log (
    id VARCHAR(100) PRIMARY KEY,
    data_type VARCHAR(20) CHECK (data_type IN ('raw_stoklar', 'raw_cariler', 'raw_alislar', 'raw_satislar', 'raw_envanter')) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('PENDING', 'INITIALIZING', 'IN_PROGRESS', 'PAUSED', 'COMPLETED', 'FAILED', 'CANCELLED', 'RECOVERING')) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ,
    total_records INTEGER DEFAULT 0,
    processed_records INTEGER DEFAULT 0,
    successful_records INTEGER DEFAULT 0,
    failed_records INTEGER DEFAULT 0,
    error_message TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for api_sync_log
CREATE INDEX IF NOT EXISTS idx_sync_log_data_type ON api_sync_log(data_type);
CREATE INDEX IF NOT EXISTS idx_sync_log_status ON api_sync_log(status);
CREATE INDEX IF NOT EXISTS idx_sync_log_start_time ON api_sync_log(start_time);
CREATE INDEX IF NOT EXISTS idx_sync_log_updated_at ON api_sync_log(updated_at);

-- Sync Metrics table
CREATE TABLE IF NOT EXISTS sync_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    sync_log_id VARCHAR(100) REFERENCES api_sync_log(id) ON DELETE CASCADE,
    metric_type VARCHAR(20) CHECK (metric_type IN ('PERFORMANCE', 'ERROR', 'BUSINESS')) NOT NULL,
    metric_name VARCHAR(100) NOT NULL,
    metric_value DECIMAL(15,4) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    metadata JSONB,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for sync_metrics
CREATE INDEX IF NOT EXISTS idx_sync_metrics_sync_log_id ON sync_metrics(sync_log_id);
CREATE INDEX IF NOT EXISTS idx_sync_metrics_type ON sync_metrics(metric_type);
CREATE INDEX IF NOT EXISTS idx_sync_metrics_name ON sync_metrics(metric_name);
CREATE INDEX IF NOT EXISTS idx_sync_metrics_timestamp ON sync_metrics(timestamp);

-- Sync Errors table
CREATE TABLE IF NOT EXISTS sync_errors (
    id VARCHAR(100) PRIMARY KEY,
    sync_log_id VARCHAR(100) REFERENCES api_sync_log(id) ON DELETE CASCADE,
    error_type VARCHAR(30) CHECK (error_type IN ('API_ERROR', 'DATABASE_ERROR', 'VALIDATION_ERROR', 'NETWORK_ERROR', 'BUSINESS_LOGIC_ERROR')) NOT NULL,
    error_message TEXT NOT NULL,
    stack_trace TEXT,
    context JSONB,
    retry_count INTEGER DEFAULT 0,
    resolved BOOLEAN DEFAULT false,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for sync_errors
CREATE INDEX IF NOT EXISTS idx_sync_errors_sync_log_id ON sync_errors(sync_log_id);
CREATE INDEX IF NOT EXISTS idx_sync_errors_type ON sync_errors(error_type);
CREATE INDEX IF NOT EXISTS idx_sync_errors_resolved ON sync_errors(resolved);
CREATE INDEX IF NOT EXISTS idx_sync_errors_timestamp ON sync_errors(timestamp);

-- Sync Recovery Jobs table
CREATE TABLE IF NOT EXISTS sync_recovery_jobs (
    id VARCHAR(100) PRIMARY KEY,
    sync_id VARCHAR(100) NOT NULL,
    error_type VARCHAR(30) NOT NULL,
    error_message TEXT NOT NULL,
    retry_policy JSONB NOT NULL,
    recovery_strategy VARCHAR(50) NOT NULL,
    status VARCHAR(30) CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'CANCELLED', 'MANUAL_INTERVENTION_REQUIRED')) NOT NULL,
    current_attempt INTEGER DEFAULT 0,
    next_retry_time TIMESTAMPTZ,
    last_attempt_at TIMESTAMPTZ,
    recovery_metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for sync_recovery_jobs
CREATE INDEX IF NOT EXISTS idx_recovery_jobs_sync_id ON sync_recovery_jobs(sync_id);
CREATE INDEX IF NOT EXISTS idx_recovery_jobs_status ON sync_recovery_jobs(status);
CREATE INDEX IF NOT EXISTS idx_recovery_jobs_next_retry ON sync_recovery_jobs(next_retry_time);
CREATE INDEX IF NOT EXISTS idx_recovery_jobs_created_at ON sync_recovery_jobs(created_at);

-- Sync Alerts table
CREATE TABLE IF NOT EXISTS sync_alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type VARCHAR(50) NOT NULL,
    severity VARCHAR(10) CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')) NOT NULL,
    data_type VARCHAR(20),
    message TEXT NOT NULL,
    value DECIMAL(15,4),
    threshold DECIMAL(15,4),
    metadata JSONB,
    resolved BOOLEAN DEFAULT false,
    timestamp TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for sync_alerts
CREATE INDEX IF NOT EXISTS idx_sync_alerts_type ON sync_alerts(type);
CREATE INDEX IF NOT EXISTS idx_sync_alerts_severity ON sync_alerts(severity);
CREATE INDEX IF NOT EXISTS idx_sync_alerts_data_type ON sync_alerts(data_type);
CREATE INDEX IF NOT EXISTS idx_sync_alerts_resolved ON sync_alerts(resolved);
CREATE INDEX IF NOT EXISTS idx_sync_alerts_timestamp ON sync_alerts(timestamp);

-- =====================================================
-- FUNCTIONS AND TRIGGERS
-- =====================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updating updated_at
CREATE TRIGGER update_raw_stoklar_updated_at BEFORE UPDATE ON raw_stoklar FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_raw_cariler_updated_at BEFORE UPDATE ON raw_cariler FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_raw_satislar_updated_at BEFORE UPDATE ON raw_satislar FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_raw_alislar_updated_at BEFORE UPDATE ON raw_alislar FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_raw_envanter_updated_at BEFORE UPDATE ON raw_envanter FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_api_sync_log_updated_at BEFORE UPDATE ON api_sync_log FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_sync_recovery_jobs_updated_at BEFORE UPDATE ON sync_recovery_jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to validate Turkish VKN
CREATE OR REPLACE FUNCTION validate_turkish_vkn(vkn_input TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    clean_vkn TEXT;
    digit_sum INTEGER := 0;
    i INTEGER;
    digit INTEGER;
    check_digit INTEGER;
    calculated_check INTEGER;
BEGIN
    -- Remove any non-digit characters
    clean_vkn := regexp_replace(vkn_input, '[^0-9]', '', 'g');
    
    -- Check if it's exactly 10 digits
    IF length(clean_vkn) != 10 THEN
        RETURN FALSE;
    END IF;
    
    -- VKN algorithm validation
    FOR i IN 1..9 LOOP
        digit := substring(clean_vkn, i, 1)::INTEGER;
        
        IF i % 2 = 1 THEN
            digit_sum := digit_sum + (digit * i);
        ELSE
            digit_sum := digit_sum + (digit * (10 - i + 1));
        END IF;
    END LOOP;
    
    calculated_check := digit_sum % 10;
    check_digit := substring(clean_vkn, 10, 1)::INTEGER;
    
    RETURN calculated_check = check_digit;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to validate Turkish TCKN
CREATE OR REPLACE FUNCTION validate_turkish_tckn(tckn_input TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    clean_tckn TEXT;
    odd_sum INTEGER := 0;
    even_sum INTEGER := 0;
    total_sum INTEGER := 0;
    i INTEGER;
    tenth_digit INTEGER;
    eleventh_digit INTEGER;
    calculated_tenth INTEGER;
    calculated_eleventh INTEGER;
BEGIN
    -- Remove any non-digit characters
    clean_tckn := regexp_replace(tckn_input, '[^0-9]', '', 'g');
    
    -- Check if it's exactly 11 digits and doesn't start with 0
    IF length(clean_tckn) != 11 OR substring(clean_tckn, 1, 1) = '0' THEN
        RETURN FALSE;
    END IF;
    
    -- Calculate odd and even sums
    FOR i IN 1..9 LOOP
        IF i % 2 = 1 THEN
            odd_sum := odd_sum + substring(clean_tckn, i, 1)::INTEGER;
        ELSE
            even_sum := even_sum + substring(clean_tckn, i, 1)::INTEGER;
        END IF;
    END LOOP;
    
    -- Calculate 10th digit
    calculated_tenth := ((odd_sum * 7) - even_sum) % 10;
    tenth_digit := substring(clean_tckn, 10, 1)::INTEGER;
    
    IF calculated_tenth != tenth_digit THEN
        RETURN FALSE;
    END IF;
    
    -- Calculate 11th digit
    FOR i IN 1..10 LOOP
        total_sum := total_sum + substring(clean_tckn, i, 1)::INTEGER;
    END LOOP;
    
    calculated_eleventh := total_sum % 10;
    eleventh_digit := substring(clean_tckn, 11, 1)::INTEGER;
    
    RETURN calculated_eleventh = eleventh_digit;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to calculate KDV amount
CREATE OR REPLACE FUNCTION calculate_kdv_amount(net_amount DECIMAL, kdv_rate DECIMAL)
RETURNS DECIMAL AS $$
BEGIN
    RETURN ROUND((net_amount * kdv_rate / 100), 4);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- =====================================================
-- VIEWS FOR REPORTING
-- =====================================================

-- View for sync status summary - updated for raw tables
CREATE OR REPLACE VIEW sync_status_summary AS
SELECT 
    data_type,
    status,
    COUNT(*) as count,
    MAX(start_time) as last_sync_time,
    AVG(EXTRACT(EPOCH FROM (end_time - start_time))) as avg_duration_seconds,
    AVG(processed_records) as avg_processed_records,
    SUM(CASE WHEN status = 'COMPLETED' THEN successful_records ELSE 0 END) as total_successful_records,
    SUM(CASE WHEN status IN ('FAILED', 'CANCELLED') THEN failed_records ELSE 0 END) as total_failed_records
FROM api_sync_log
WHERE start_time > CURRENT_DATE - INTERVAL '30 days'
GROUP BY data_type, status
ORDER BY data_type, status;

-- View for recent sync errors
CREATE OR REPLACE VIEW recent_sync_errors AS
SELECT 
    se.id,
    se.sync_log_id,
    asl.data_type,
    se.error_type,
    se.error_message,
    se.resolved,
    se.timestamp,
    asl.start_time as sync_start_time,
    asl.status as sync_status
FROM sync_errors se
JOIN api_sync_log asl ON se.sync_log_id = asl.id
WHERE se.timestamp > CURRENT_DATE - INTERVAL '7 days'
ORDER BY se.timestamp DESC;

-- View for performance metrics - updated for raw tables
CREATE OR REPLACE VIEW sync_performance_metrics AS
SELECT 
    asl.data_type,
    DATE(asl.start_time) as sync_date,
    COUNT(*) as total_syncs,
    AVG(asl.processed_records) as avg_records_processed,
    AVG(EXTRACT(EPOCH FROM (asl.end_time - asl.start_time))) as avg_duration_seconds,
    AVG(sm.metric_value) FILTER (WHERE sm.metric_name = 'records_per_second') as avg_throughput,
    SUM(asl.successful_records) as total_successful_records,
    SUM(asl.failed_records) as total_failed_records
FROM api_sync_log asl
LEFT JOIN sync_metrics sm ON asl.id = sm.sync_log_id AND sm.metric_type = 'PERFORMANCE'
WHERE asl.start_time > CURRENT_DATE - INTERVAL '30 days'
GROUP BY asl.data_type, DATE(asl.start_time)
ORDER BY asl.data_type, sync_date DESC;

-- =====================================================
-- BUSINESS INTELLIGENCE VIEWS FOR RAW TABLES
-- =====================================================

-- Sales Summary View
CREATE OR REPLACE VIEW sales_summary AS
SELECT 
    DATE(tarih) as sales_date,
    COUNT(*) as transaction_count,
    COUNT(DISTINCT cari_kodu) as unique_customers,
    COUNT(DISTINCT stok_kodu) as unique_products,
    COUNT(DISTINCT marka) as unique_brands,
    SUM(miktar) as total_quantity,
    SUM(satis_tutar) as total_sales_amount,
    SUM(toplam_kar) as total_profit,
    AVG(satis_tutar) as avg_transaction_amount,
    SUM(CASE WHEN doviz = 'USD' THEN satis_tutar ELSE 0 END) as usd_sales,
    SUM(CASE WHEN doviz = 'TL' THEN satis_tutar ELSE 0 END) as tl_sales
FROM raw_satislar
WHERE is_active = true
GROUP BY DATE(tarih)
ORDER BY sales_date DESC;

-- Purchase Summary View
CREATE OR REPLACE VIEW purchase_summary AS
SELECT 
    DATE(tarih) as purchase_date,
    COUNT(*) as transaction_count,
    COUNT(DISTINCT cari_kod) as unique_suppliers,
    COUNT(DISTINCT stok_kod) as unique_products,
    COUNT(DISTINCT marka) as unique_brands,
    SUM(miktar) as total_quantity,
    SUM(usd_toplam) as total_usd_amount,
    SUM(orjinal_toplam) as total_original_amount,
    AVG(usd_toplam) as avg_transaction_amount,
    AVG(vade) as avg_payment_terms
FROM raw_alislar
GROUP BY DATE(tarih)
ORDER BY purchase_date DESC;

-- Inventory Summary View
CREATE OR REPLACE VIEW inventory_summary AS
SELECT 
    COUNT(*) as total_items,
    COUNT(DISTINCT marka) as unique_brands,
    COUNT(DISTINCT kat1) as categories_level1,
    COUNT(DISTINCT urun_sorumlusu) as product_managers,
    SUM(eldeki_miktar) as total_stock_quantity,
    SUM(usd_maliyet * eldeki_miktar) as total_stock_value_usd,
    AVG(eldeki_miktar) as avg_stock_quantity,
    COUNT(*) FILTER (WHERE eldeki_miktar > 0) as items_in_stock,
    COUNT(*) FILTER (WHERE eldeki_miktar = 0) as out_of_stock_items,
    SUM(siparis_toplam) as total_orders,
    SUM(stok_toplam) as total_stock_all_locations
FROM raw_envanter;

-- Product Performance View
CREATE OR REPLACE VIEW product_performance AS
SELECT 
    s.stok_kodu,
    s.stok_adi,
    s.marka,
    s.kat1,
    COUNT(*) as sales_transactions,
    SUM(s.miktar) as total_sold_quantity,
    SUM(s.satis_tutar) as total_sales_amount,
    SUM(s.toplam_kar) as total_profit,
    AVG(s.satis_tutar / NULLIF(s.miktar, 0)) as avg_unit_price,
    e.eldeki_miktar as current_stock,
    e.usd_maliyet as unit_cost,
    CASE 
        WHEN e.eldeki_miktar > 0 THEN (SUM(s.miktar) / e.eldeki_miktar) 
        ELSE NULL 
    END as turnover_ratio
FROM raw_satislar s
LEFT JOIN raw_envanter e ON s.stok_kodu = e.stok_kodu
WHERE s.is_active = true
GROUP BY s.stok_kodu, s.stok_adi, s.marka, s.kat1, e.eldeki_miktar, e.usd_maliyet
ORDER BY total_sales_amount DESC;

-- Customer Analysis View
CREATE OR REPLACE VIEW customer_analysis AS
SELECT 
    s.cari_kodu,
    s.cari_unvani,
    c.cari_temsilci_kodu,
    c.adr_il,
    COUNT(*) as transaction_count,
    SUM(s.satis_tutar) as total_purchase_amount,
    AVG(s.satis_tutar) as avg_transaction_amount,
    MAX(s.tarih) as last_purchase_date,
    COUNT(DISTINCT s.stok_kodu) as unique_products_purchased,
    COUNT(DISTINCT s.marka) as unique_brands_purchased,
    SUM(s.toplam_kar) as total_profit_from_customer
FROM raw_satislar s
LEFT JOIN raw_cariler c ON s.cari_kodu = c.cari_kod
WHERE s.is_active = true
GROUP BY s.cari_kodu, s.cari_unvani, c.cari_temsilci_kodu, c.adr_il
ORDER BY total_purchase_amount DESC;

-- =====================================================
-- SAMPLE DATA CLEANUP PROCEDURES
-- =====================================================

-- Procedure to cleanup old sync logs
CREATE OR REPLACE FUNCTION cleanup_old_sync_logs(retention_days INTEGER DEFAULT 90)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM api_sync_log 
    WHERE start_time < CURRENT_DATE - INTERVAL '1 day' * retention_days;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Procedure to cleanup old alerts
CREATE OR REPLACE FUNCTION cleanup_old_alerts(retention_days INTEGER DEFAULT 30)
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM sync_alerts 
    WHERE timestamp < CURRENT_DATE - INTERVAL '1 day' * retention_days
    AND resolved = true;
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- GRANTS AND PERMISSIONS
-- =====================================================

-- Grant permissions to sync service user (adjust as needed)
-- CREATE USER sync_service_user WITH PASSWORD 'strong_password_here';
-- GRANT USAGE ON SCHEMA sync_service TO sync_service_user;
-- GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA sync_service TO sync_service_user;
-- GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA sync_service TO sync_service_user;
-- GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA sync_service TO sync_service_user;

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON SCHEMA sync_service IS 'Schema for Reporter Artsistem Sync Service';
COMMENT ON TABLE raw_stoklar IS 'Raw Products/Items data from ERP system - 11 fields';
COMMENT ON TABLE raw_cariler IS 'Raw Customers and Suppliers data from ERP system - 7 fields';
COMMENT ON TABLE raw_satislar IS 'Raw Sales transactions data from ERP system - 42 fields';
COMMENT ON TABLE raw_alislar IS 'Raw Purchase transactions data from ERP system - 32 fields';
COMMENT ON TABLE raw_envanter IS 'Raw Inventory data from ERP system - 49 fields';
COMMENT ON TABLE api_sync_log IS 'Log of all sync operations';
COMMENT ON TABLE sync_metrics IS 'Performance and business metrics for sync operations';
COMMENT ON TABLE sync_errors IS 'Detailed error information for failed sync operations';
COMMENT ON TABLE sync_recovery_jobs IS 'Recovery jobs for failed sync operations';
COMMENT ON TABLE sync_alerts IS 'Alerts and notifications for sync monitoring';

-- Reset search path
RESET search_path;