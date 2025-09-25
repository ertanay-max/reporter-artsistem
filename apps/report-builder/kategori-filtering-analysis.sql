-- ==========================================
-- KATEGORİ FİLTRELEME SİSTEMİ SQL ANALİZİ
-- Reporter Artsistem - Database Schema Specialist
-- ==========================================

-- MEVCUT VERİ YAPISI ÖZET:
-- raw_stoklar: 5,327 kayıt (Kategori master data)
-- raw_satislar: 2,116,538 kayıt (Satış verileri)
-- raw_cariler: 36,879 kayıt (Cari bilgileri)

-- ==========================================
-- 1. KATEGORİ HİYERAŞİSİ VE MARKA YAPISI
-- ==========================================

-- Kategori dolu/boş oranları (Tüm kategoriler %100 dolu)
SELECT 
    'Kategori Dolu/Boş Oranları' as analiz_tipi,
    'Kat1: %100, Kat2: %100, Kat3: %100, Marka: %100' as sonuc;

-- En çok stok bulunan Kategori 1 listesi
SELECT 
    sto_kat1_adi,
    COUNT(*) as stok_sayisi,
    ROUND(COUNT(*)::numeric / 5327 * 100, 2) as oran_yuzde
FROM raw_stoklar 
GROUP BY sto_kat1_adi 
ORDER BY COUNT(*) DESC 
LIMIT 10;

-- Hiyerarşik ilişki kontrolü (Kat1 > Kat2 > Kat3)
SELECT 
    sto_kat1_adi,
    COUNT(DISTINCT sto_kat2_adi) as farkli_kat2_sayisi,
    COUNT(DISTINCT sto_kat3_adi) as farkli_kat3_sayisi,
    COUNT(*) as toplam_stok
FROM raw_stoklar
GROUP BY sto_kat1_adi
ORDER BY COUNT(DISTINCT sto_kat2_adi) DESC
LIMIT 5;

-- ==========================================
-- 2. MARKA-KATEGORİ İLİŞKİSİ
-- ==========================================

-- Birden fazla kategori 1'de bulunan markalar (Cross-category brands)
SELECT 
    sto_marka,
    COUNT(DISTINCT sto_kat1_adi) as kategori1_sayisi,
    array_agg(DISTINCT sto_kat1_adi ORDER BY sto_kat1_adi) as kategoriler,
    COUNT(*) as toplam_stok
FROM raw_stoklar
GROUP BY sto_marka
HAVING COUNT(DISTINCT sto_kat1_adi) > 1
ORDER BY COUNT(DISTINCT sto_kat1_adi) DESC, COUNT(*) DESC
LIMIT 10;

-- ==========================================
-- 3. FİLTRELEME QUERY ÖRNEKLERİ
-- ==========================================

-- 3.1. MARKA SEÇİLDİĞİNDE O MARKAYA AİT KATEGORİLER
CREATE OR REPLACE FUNCTION get_categories_by_brand(brand_name TEXT)
RETURNS TABLE(
    kategori1 TEXT,
    kategori2 TEXT,
    kategori3 TEXT,
    stok_sayisi BIGINT
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sto_kat1_adi,
        sto_kat2_adi,
        sto_kat3_adi,
        COUNT(*) as stok_sayisi
    FROM raw_stoklar
    WHERE sto_marka = brand_name
    GROUP BY sto_kat1_adi, sto_kat2_adi, sto_kat3_adi
    ORDER BY COUNT(*) DESC;
END;
$$ LANGUAGE plpgsql;

-- Test: HP markası için kategoriler
-- SELECT * FROM get_categories_by_brand('Hp');

-- 3.2. CARİ SEÇİLDİĞİNDE O CARİNİN ALDIĞI ÜRÜNLERİN KATEGORİLERİ
CREATE OR REPLACE FUNCTION get_categories_by_cari(cari_code TEXT)
RETURNS TABLE(
    kategori1 TEXT,
    kategori2 TEXT, 
    kategori3 TEXT,
    marka TEXT,
    satis_adeti NUMERIC,
    satis_tutari NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        st.sto_kat1_adi,
        st.sto_kat2_adi,
        st.sto_kat3_adi,
        st.sto_marka,
        SUM(rs.miktar::numeric) as satis_adeti,
        SUM(rs."satiS_TUTAR") as satis_tutari
    FROM raw_satislar rs
    INNER JOIN raw_stoklar st ON rs."stoK_KODU" = st.sto_kod
    WHERE rs."carI_KODU" = cari_code
    GROUP BY st.sto_kat1_adi, st.sto_kat2_adi, st.sto_kat3_adi, st.sto_marka
    ORDER BY SUM(rs."satiS_TUTAR") DESC;
END;
$$ LANGUAGE plpgsql;

-- 3.3. MARKA VE CARİ BİRLİKTE SEÇİLDİĞİNDE KESİŞİM
CREATE OR REPLACE FUNCTION get_categories_by_brand_and_cari(
    brand_name TEXT,
    cari_code TEXT
)
RETURNS TABLE(
    kategori1 TEXT,
    kategori2 TEXT,
    kategori3 TEXT,
    stok_kodu TEXT,
    stok_adi TEXT,
    satis_adeti NUMERIC,
    satis_tutari NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        st.sto_kat1_adi,
        st.sto_kat2_adi,
        st.sto_kat3_adi,
        st.sto_kod,
        st.sto_isim,
        SUM(rs.miktar::numeric) as satis_adeti,
        SUM(rs."satiS_TUTAR") as satis_tutari
    FROM raw_satislar rs
    INNER JOIN raw_stoklar st ON rs."stoK_KODU" = st.sto_kod
    WHERE rs."carI_KODU" = cari_code
    AND st.sto_marka = brand_name
    GROUP BY st.sto_kat1_adi, st.sto_kat2_adi, st.sto_kat3_adi, 
             st.sto_kod, st.sto_isim
    ORDER BY SUM(rs."satiS_TUTAR") DESC;
END;
$$ LANGUAGE plpgsql;

-- ==========================================
-- 4. API ENDPOINT İÇİN TEMEL QUERY'LER
-- ==========================================

-- 4.1. Tüm Kategori 1 listesi (Dropdown için)
SELECT DISTINCT sto_kat1_adi as value, sto_kat1_adi as label
FROM raw_stoklar
WHERE sto_kat1_adi IS NOT NULL
ORDER BY sto_kat1_adi;

-- 4.2. Seçilen Kategori 1'e göre Kategori 2 listesi
-- Parametre: @kategori1
SELECT DISTINCT sto_kat2_adi as value, sto_kat2_adi as label
FROM raw_stoklar
WHERE sto_kat1_adi = $1
AND sto_kat2_adi IS NOT NULL
ORDER BY sto_kat2_adi;

-- 4.3. Seçilen Kategori 1,2'ye göre Kategori 3 listesi
-- Parametre: @kategori1, @kategori2
SELECT DISTINCT sto_kat3_adi as value, sto_kat3_adi as label
FROM raw_stoklar
WHERE sto_kat1_adi = $1
AND sto_kat2_adi = $2
AND sto_kat3_adi IS NOT NULL
ORDER BY sto_kat3_adi;

-- 4.4. Seçilen kategorilere göre marka listesi
-- Parametre: @kategori1, @kategori2 (optional), @kategori3 (optional)
SELECT DISTINCT sto_marka as value, sto_marka as label
FROM raw_stoklar
WHERE sto_kat1_adi = $1
AND ($2 IS NULL OR sto_kat2_adi = $2)
AND ($3 IS NULL OR sto_kat3_adi = $3)
AND sto_marka IS NOT NULL
ORDER BY sto_marka;

-- ==========================================
-- 5. PERFORMANCE OPTİMİZASYON İNDEXLER
-- ==========================================

-- Mevcut indexler:
-- raw_stoklar: idx_stoklar_marka (sto_marka)
-- raw_satislar: idx_satislar_cari_kodu, idx_satislar_stok_kodu

-- Kategori filtreleme için ek indexler:
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat1 ON raw_stoklar (sto_kat1_adi);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat2 ON raw_stoklar (sto_kat2_adi);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat3 ON raw_stoklar (sto_kat3_adi);

-- Composite indexler (Hiyerarşik filtreleme için)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat1_kat2 ON raw_stoklar (sto_kat1_adi, sto_kat2_adi);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_kat1_kat2_kat3 ON raw_stoklar (sto_kat1_adi, sto_kat2_adi, sto_kat3_adi);

-- Marka-Kategori kombinasyonu için
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_stoklar_marka_kat1 ON raw_stoklar (sto_marka, sto_kat1_adi);

-- Satışlar tablosu için stok_kodu-cari_kodu composite index
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_satislar_stok_cari ON raw_satislar ("stoK_KODU", "carI_KODU");

-- ==========================================
-- 6. KATEGORİ FİLTRE DEPENDENCY LOGIC
-- ==========================================

-- Frontend için filter dependency mantığı:
-- 1. Kullanıcı marka seçer → o markaya ait kategori 1 seçenekleri gösterilir
-- 2. Kategori 1 seçer → o kategoriye ait kategori 2 seçenekleri gösterilir
-- 3. Kategori 2 seçer → o kategoriye ait kategori 3 seçenekleri gösterilir
-- 4. Cari seçer → o carinin satın aldığı ürünlerin kategorileri gösterilir

-- Marka seçildiğinde kategori 1 seçenekleri
CREATE OR REPLACE FUNCTION get_kat1_by_brand(brand_name TEXT)
RETURNS TABLE(value TEXT, label TEXT, stok_sayisi BIGINT) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        sto_kat1_adi,
        sto_kat1_adi,
        COUNT(*)
    FROM raw_stoklar
    WHERE sto_marka = brand_name
    GROUP BY sto_kat1_adi
    ORDER BY sto_kat1_adi;
END;
$$ LANGUAGE plpgsql;

-- Cari seçildiğinde mevcut kategori 1 seçenekleri
CREATE OR REPLACE FUNCTION get_kat1_by_cari(cari_code TEXT)
RETURNS TABLE(value TEXT, label TEXT, satis_tutari NUMERIC) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        st.sto_kat1_adi,
        st.sto_kat1_adi,
        SUM(rs."satiS_TUTAR")
    FROM raw_satislar rs
    INNER JOIN raw_stoklar st ON rs."stoK_KODU" = st.sto_kod
    WHERE rs."carI_KODU" = cari_code
    GROUP BY st.sto_kat1_adi
    ORDER BY SUM(rs."satiS_TUTAR") DESC;
END;
$$ LANGUAGE plpgsql;

-- ==========================================
-- 7. QUERY PERFORMANCE TESTLERİ
-- ==========================================

-- Test query 1: Marka + Kategori filtreleme
EXPLAIN ANALYZE
SELECT COUNT(*)
FROM raw_stoklar
WHERE sto_marka = 'Hp'
AND sto_kat1_adi = 'Bilgisayar Parçaları';

-- Test query 2: Cari satış verisi + kategori join
EXPLAIN ANALYZE
SELECT COUNT(*)
FROM raw_satislar rs
INNER JOIN raw_stoklar st ON rs."stoK_KODU" = st.sto_kod
WHERE rs."carI_KODU" = 'CARI001'
AND st.sto_kat1_adi = 'Bilgisayar Parçaları';

-- ==========================================
-- 8. VERİ KALİTESİ KONTROL
-- ==========================================

-- Stoklar tablosunda eksik kategori kontrolü
SELECT 
    COUNT(*) as toplam,
    COUNT(sto_kat1_adi) as kat1_dolu,
    COUNT(sto_kat2_adi) as kat2_dolu, 
    COUNT(sto_kat3_adi) as kat3_dolu,
    COUNT(sto_marka) as marka_dolu
FROM raw_stoklar;

-- Satışlarda stok kodu eşleşme kontrolü
SELECT 
    COUNT(*) as toplam_satis,
    COUNT(st.sto_kod) as esleşen_stok,
    COUNT(*) - COUNT(st.sto_kod) as esleşmeyen_satis
FROM raw_satislar rs
LEFT JOIN raw_stoklar st ON rs."stoK_KODU" = st.sto_kod;