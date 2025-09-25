-- ==========================================
-- KATEGORİ FİLTRELEME PERFORMANCE OPTİMİZASYON İNDEXLERİ
-- Reporter Artsistem - Database Schema Specialist
-- ==========================================

-- MEVCUT İNDEX DURUMU KONTROLÜ
SELECT 
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes 
WHERE tablename IN ('raw_stoklar', 'raw_satislar', 'raw_cariler')
ORDER BY tablename, indexname;

-- ==========================================
-- YENİ İNDEXLER - KATEGORİ FİLTRELEME İÇİN
-- ==========================================

-- 1. Kategori kolonları için tekil indexler
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat1 
ON raw_stoklar (sto_kat1_adi) 
WHERE sto_kat1_adi IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat2 
ON raw_stoklar (sto_kat2_adi) 
WHERE sto_kat2_adi IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat3 
ON raw_stoklar (sto_kat3_adi) 
WHERE sto_kat3_adi IS NOT NULL;

-- 2. Hiyerarşik filtreleme için composite indexler
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat1_kat2 
ON raw_stoklar (sto_kat1_adi, sto_kat2_adi)
WHERE sto_kat1_adi IS NOT NULL AND sto_kat2_adi IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat1_kat2_kat3 
ON raw_stoklar (sto_kat1_adi, sto_kat2_adi, sto_kat3_adi)
WHERE sto_kat1_adi IS NOT NULL AND sto_kat2_adi IS NOT NULL AND sto_kat3_adi IS NOT NULL;

-- 3. Marka-Kategori kombinasyonu için
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_marka_kat1 
ON raw_stoklar (sto_marka, sto_kat1_adi)
WHERE sto_marka IS NOT NULL AND sto_kat1_adi IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_marka_kat1_kat2 
ON raw_stoklar (sto_marka, sto_kat1_adi, sto_kat2_adi)
WHERE sto_marka IS NOT NULL AND sto_kat1_adi IS NOT NULL AND sto_kat2_adi IS NOT NULL;

-- 4. Satışlar tablosu için kombine indexler
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_stok_cari 
ON raw_satislar ("stoK_KODU", "carI_KODU")
WHERE "stoK_KODU" IS NOT NULL AND "carI_KODU" IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_cari_tarih 
ON raw_satislar ("carI_KODU", tarih)
WHERE "carI_KODU" IS NOT NULL AND tarih IS NOT NULL;

-- 5. Satışlar tablosundaki kategori bilgileri için (denormalized data)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_kat1 
ON raw_satislar (kat1)
WHERE kat1 IS NOT NULL;

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_marka 
ON raw_satislar (marka)
WHERE marka IS NOT NULL;

-- ==========================================
-- PERFORMANCE TEST QUERY'LERİ
-- ==========================================

-- Test 1: Kategori 1 filtreleme
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT sto_kod, sto_isim, sto_marka
FROM raw_stoklar
WHERE sto_kat1_adi = 'Bilgisayar Parçaları'
LIMIT 100;

-- Test 2: Marka + Kategori 1 filtreleme
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT sto_kod, sto_isim, sto_kat2_adi
FROM raw_stoklar
WHERE sto_marka = 'Hp' AND sto_kat1_adi = 'Bilgisayar Parçaları'
LIMIT 100;

-- Test 3: Hiyerarşik kategori filtreleme
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT COUNT(*)
FROM raw_stoklar
WHERE sto_kat1_adi = 'Bilgisayar Parçaları'
AND sto_kat2_adi = 'İşlemci'
AND sto_kat3_adi IS NOT NULL;

-- Test 4: Cari-Stok join ile kategori filtreleme
EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)
SELECT rs."carI_KODU", rs."carI_UNVANI", 
       st.sto_kat1_adi, st.sto_kat2_adi,
       SUM(rs."satiS_TUTAR") as toplam_satis
FROM raw_satislar rs
INNER JOIN raw_stoklar st ON rs."stoK_KODU" = st.sto_kod
WHERE st.sto_kat1_adi = 'Bilgisayar Parçaları'
AND rs.tarih >= '2024-01-01'
GROUP BY rs."carI_KODU", rs."carI_UNVANI", st.sto_kat1_adi, st.sto_kat2_adi
ORDER BY SUM(rs."satiS_TUTAR") DESC
LIMIT 50;

-- ==========================================
-- İNDEX KULLANIM İSTATİSTİKLERİ
-- ==========================================

-- Index kullanım istatistikleri kontrolü
SELECT 
    schemaname,
    tablename,
    indexname,
    idx_tup_read,
    idx_tup_fetch,
    idx_scan
FROM pg_stat_user_indexes 
WHERE tablename IN ('raw_stoklar', 'raw_satislar')
ORDER BY tablename, idx_scan DESC;

-- ==========================================
-- TABLO BOYUT VE İNDEX BOYUT KONTROLÜ
-- ==========================================

SELECT 
    schemaname,
    tablename,
    pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as table_size,
    pg_size_pretty(pg_indexes_size(schemaname||'.'||tablename)) as index_size
FROM pg_tables 
WHERE tablename IN ('raw_stoklar', 'raw_satislar', 'raw_cariler')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- ==========================================
-- VACUUM VE ANALYZE OPERASYONLARI
-- ==========================================

-- İndex oluşturulduktan sonra istatistikleri güncellemek için:
VACUUM ANALYZE raw_stoklar;
VACUUM ANALYZE raw_satislar;
VACUUM ANALYZE raw_cariler;

-- ==========================================
-- İNDEX MAINTENANCE SCRIPT'İ
-- ==========================================

-- Index fragmentation kontrolü
SELECT 
    schemaname,
    tablename,
    indexname,
    pg_size_pretty(pg_relation_size(indexrelid)) as index_size,
    idx_scan,
    idx_tup_read,
    idx_tup_fetch
FROM pg_stat_user_indexes 
WHERE schemaname = 'public'
AND tablename IN ('raw_stoklar', 'raw_satislar')
ORDER BY pg_relation_size(indexrelid) DESC;