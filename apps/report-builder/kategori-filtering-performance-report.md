# Kategori Filtreleme Sistemi - Veritabanı Analiz Raporu
**Reporter Artsistem - Database Schema Specialist**

## 🔍 Analiz Özeti

### Mevcut Veri Yapısı
- **raw_stoklar**: 5,327 kayıt (%100 kategori bilgisi dolu)
- **raw_satislar**: 2,116,538 kayıt (Satış işlem verileri)
- **raw_cariler**: 36,879 kayıt (Cari bilgileri)
- **Satışlardaki benzersiz stok**: 45,846 adet (stoklar tablosundan ~8.6x fazla)

## 📊 Kategori Hiyerarşisi Analizi

### 1. Kategori Yapısı
- **Kat1**: 21 farklı kategori (En üst seviye)
- **Kat2**: 121 farklı kategori (Orta seviye)
- **Kat3**: 146 farklı kategori (Alt seviye)
- **Marka**: 176 farklı marka

### 2. Hiyerarşik İlişki ✅
**Kategori hiyerarşisi EVET vardır:** Kat1 → Kat2 → Kat3
- Bir Kategori 1 altında birden fazla Kategori 2 bulunabilir
- Örnek: "Bilgisayar Parçaları" altında 17 farklı Kat2, 21 farklı Kat3

### 3. En Çok Stok Bulunan Kategori 1'ler
```sql
1. Bilgisayar Parçaları    - 1,110 stok (%20.8)
2. Güvenlik Ürünleri       - 966 stok   (%18.1)
3. Yazılım                 - 936 stok   (%17.6)
4. Ağ Ürünleri            - 762 stok   (%14.3)
5. Kablo ve Dönüştürücüler - 275 stok   (%5.2)
```

## 🏷️ Marka-Kategori İlişki Analizi

### Cross-Category Markalar
**12 markada birden fazla Kategori 1'de ürün var:**
- **OEM**: 12 farklı kategori (en çok çeşitliliğe sahip)
- **HP**: 10 farklı kategori (205 stok)
- **Dark**: 7 farklı kategori
- **Uranium**: 6 farklı kategori

### Filtreleme Dependency Mantığı
1. **Marka seçildiğinde** → O markaya ait kategoriler gösterilir
2. **Cari seçildiğinde** → O carinin aldığı ürünlerin kategorileri gösterilir
3. **İkisi birlikte** → Kesişim alınarak ortak kategoriler gösterilir

## 🚀 Performance Optimizasyon

### Oluşturulan Indexler
```sql
✅ idx_stoklar_kat1          - Kategori 1 filtreleme
✅ idx_stoklar_kat2          - Kategori 2 filtreleme  
✅ idx_stoklar_kat3          - Kategori 3 filtreleme
✅ idx_stoklar_marka_kat1    - Marka + Kategori kombo
```

### Performance Test Sonuçları

#### Kategori 1 Filtreleme
- **Index kullanımı**: Bitmap Index Scan on idx_stoklar_kat1
- **Execution Time**: 0.169 ms (çok hızlı)
- **Buffer Usage**: 7 pages (düşük I/O)

#### Cari-Stok Join + Kategori Filtreleme
- **Execution Time**: 122.328 ms (kabul edilebilir)
- **Index kullanımı**: 
  - idx_satislar_tarih (tarih filtreleme)
  - idx_stoklar_kat1 (kategori filtreleme)
- **Processing**: 72,414 satır → 13,586 grup → 10 sonuç

## 📝 Önerilen API Query Yapısı

### 1. Cascade Filtreleme Endpoints

#### GET /api/filters/kategori1
```sql
SELECT DISTINCT sto_kat1_adi as value, sto_kat1_adi as label
FROM raw_stoklar 
ORDER BY sto_kat1_adi;
```

#### GET /api/filters/kategori2?kat1={kategori1}
```sql
SELECT DISTINCT sto_kat2_adi as value, sto_kat2_adi as label
FROM raw_stoklar
WHERE sto_kat1_adi = $1
ORDER BY sto_kat2_adi;
```

#### GET /api/filters/markalar?kat1={kat1}&kat2={kat2}
```sql
SELECT DISTINCT sto_marka as value, sto_marka as label
FROM raw_stoklar
WHERE sto_kat1_adi = $1
AND ($2 IS NULL OR sto_kat2_adi = $2)
ORDER BY sto_marka;
```

### 2. Conditional Logic Queries

#### Marka seçildiğinde kategorileri getir
```sql
SELECT * FROM get_kat1_by_brand('Hp');
-- → HP markasına ait tüm kategori 1'ler
```

#### Cari seçildiğinde kategorileri getir
```sql
SELECT * FROM get_kat1_by_cari('CARI001');
-- → Bu carinin satın aldığı ürünlerin kategorileri
```

## 🎯 Öneriler

### Frontend Implementation
1. **Cascade Dropdown**: Kategori 1 → 2 → 3 sıralı seçim
2. **Smart Filtering**: Marka seçimi kategori seçeneklerini filtreler
3. **Conditional Display**: Cari seçimi satışa dayalı kategorileri gösterir
4. **Multi-Select**: Her seviyede çoklu seçim destegi

### Database Maintenance
1. **Weekly ANALYZE**: İstatistikleri güncel tut
2. **Index Monitoring**: Kullanım istatistiklerini takip et
3. **Query Performance**: Yavaş sorguları logla ve optimize et

### Veri Kalitesi
- Satışlar tablosunda 45K stok vs stoklar tablosunda 5K stok farkı
- Denormalized data tutarlılığı kontrolü gerekli
- Kategori bilgilerinin sync durumu kontrol edilmeli

## 📁 Oluşturulan Dosyalar
- `/home/ertanay/De-Sync1/apps/report-builder/kategori-filtering-analysis.sql` - Analiz sorguları
- `/home/ertanay/De-Sync1/apps/report-builder/kategori-optimization-indexes.sql` - Index tanımları
- `/home/ertanay/De-Sync1/apps/report-builder/kategori-filtering-performance-report.md` - Bu rapor

## 🔧 Next Steps
1. Frontend API endpoints oluşturma
2. Kategori filtering component geliştirme  
3. Real-time filtering mantığı implementation
4. Performance monitoring setup