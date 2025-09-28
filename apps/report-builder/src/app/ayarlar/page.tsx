'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Save, RefreshCw, Eye, EyeOff, Database, Settings2, TrendingUp, ShoppingCart, Package, Users, BarChart3, Trash2, Activity, Shield } from 'lucide-react';
import Link from 'next/link';
import SyncServicesTab from '@/components/ayarlar/SyncServicesTab';

// Column configuration for each table
interface ColumnConfig {
  key: string;
  label: string;
  visible: boolean;
  isNumeric: boolean;
  turkishLabel?: string;
}

interface TableConfig {
  [tableName: string]: ColumnConfig[];
}

// Default column configurations
const defaultTableConfig: TableConfig = {
  satislar: [
    { key: 'seri', label: 'Seri', visible: true, isNumeric: false },
    { key: 'fatNo', label: 'Fat No', visible: true, isNumeric: false },
    { key: 'tarih', label: 'Tarih', visible: true, isNumeric: false },
    { key: 'yil', label: 'Yıl', visible: true, isNumeric: true },
    { key: 'ay', label: 'Ay', visible: true, isNumeric: true },
    { key: 'gun', label: 'Gün', visible: true, isNumeric: true },
    { key: 'vade', label: 'Vade', visible: true, isNumeric: false },
    { key: 'carI_KODU', label: 'Cari Kodu', visible: true, isNumeric: false },
    { key: 'carI_UNVANI', label: 'Cari Unvanı', visible: true, isNumeric: false },
    { key: 'satici', label: 'Satıcı', visible: true, isNumeric: false },
    { key: 'temsilci', label: 'Temsilci', visible: true, isNumeric: false },
    { key: 'marka', label: 'Marka', visible: true, isNumeric: false },
    { key: 'temelKat', label: 'Temel Kategori', visible: true, isNumeric: false },
    { key: 'kat1', label: 'Kategori 1', visible: true, isNumeric: false },
    { key: 'kat2', label: 'Kategori 2', visible: true, isNumeric: false },
    { key: 'kat3', label: 'Kategori 3', visible: true, isNumeric: false },
    { key: 'kat4', label: 'Kat 4', visible: true, isNumeric: false },
    { key: 'kat5', label: 'Kat 5', visible: true, isNumeric: false },
    { key: 'stoK_KODU', label: 'Stok Kodu', visible: true, isNumeric: false },
    { key: 'stoK_ADI', label: 'Stok Adı', visible: true, isNumeric: false },
    { key: 'miktar', label: 'Miktar', visible: true, isNumeric: true },
    { key: 'doviz', label: 'Döviz', visible: true, isNumeric: false },
    { key: 'alis', label: 'Alış', visible: true, isNumeric: true },
    { key: 'satis', label: 'Satış', visible: true, isNumeric: true },
    { key: 'usD_ALIS', label: 'USD Alış', visible: true, isNumeric: true },
    { key: 'usD_SATIS', label: 'USD Satış', visible: true, isNumeric: true },
    { key: 'satiS_TUTAR', label: 'Satış Tutar', visible: true, isNumeric: true },
    { key: 'b_KAR', label: 'Birim Kar', visible: true, isNumeric: true },
    { key: 'toplaM_KAR', label: 'Toplam Kar', visible: true, isNumeric: true },
    { key: 'kaynak', label: 'Kaynak', visible: true, isNumeric: false },
    { key: 'vkn', label: 'VKN', visible: true, isNumeric: false },
    { key: 'sevK_ILCE', label: 'Sevk İlçe', visible: true, isNumeric: false },
    { key: 'sevK_IL', label: 'Sevk İl', visible: true, isNumeric: false },
    { key: 'sevK_ULKE', label: 'Sevk Ülke', visible: true, isNumeric: false },
    { key: 'carI_ILCE', label: 'Cari İlçe', visible: true, isNumeric: false },
    { key: 'carI_IL', label: 'Cari İl', visible: true, isNumeric: false },
    { key: 'carI_ULKE', label: 'Cari Ülke', visible: true, isNumeric: false },
    { key: 'depO_NO', label: 'Depo No', visible: true, isNumeric: false },
    { key: 'stH_ADR_NO', label: 'Sth Adr No', visible: true, isNumeric: false },
    { key: 'tesliM_TURU', label: 'Teslim Turu', visible: true, isNumeric: false },
  ],
  alislar: [
    { key: 'db', label: 'DB', visible: true, isNumeric: false },
    { key: 'donem', label: 'Dönem', visible: true, isNumeric: false },
    { key: 'yil', label: 'Yıl', visible: true, isNumeric: true },
    { key: 'ay', label: 'Ay', visible: true, isNumeric: true },
    { key: 'tarih', label: 'Tarih', visible: true, isNumeric: false },
    { key: 'seri', label: 'Seri', visible: true, isNumeric: false },
    { key: 'sira', label: 'Sira', visible: true, isNumeric: true },
    { key: 'fT_SERI', label: 'FT Seri', visible: true, isNumeric: false },
    { key: 'fT_SIRA', label: 'FT Sira', visible: true, isNumeric: true },
    { key: 'eF_NO', label: 'EF No', visible: true, isNumeric: false },
    { key: 'carI_KOD', label: 'Cari Kod', visible: true, isNumeric: false },
    { key: 'carI_ADI', label: 'Cari Adı', visible: true, isNumeric: false },
    { key: 'stoK_KOD', label: 'Stok Kod', visible: true, isNumeric: false },
    { key: 'stoK_ADI', label: 'Stok Adı', visible: true, isNumeric: false },
    { key: 'temeL_KATEGORI', label: 'Temel Kategori', visible: true, isNumeric: false },
    { key: 'kaT1', label: 'Kategori 1', visible: true, isNumeric: false },
    { key: 'kaT2', label: 'Kategori 2', visible: true, isNumeric: false },
    { key: 'kaT3', label: 'Kategori 3', visible: true, isNumeric: false },
    { key: 'kaT4', label: 'Kat 4', visible: true, isNumeric: false },
    { key: 'kaT5', label: 'Kat 5', visible: true, isNumeric: false },
    { key: 'marka', label: 'Marka', visible: true, isNumeric: false },
    { key: 'miktar', label: 'Miktar', visible: true, isNumeric: true },
    { key: 'aliş', label: 'Alış', visible: true, isNumeric: true },
    { key: 'aL_TUTAR', label: 'AL Tutar', visible: true, isNumeric: true },
    { key: 'aL_DOVIZ', label: 'AL Döviz', visible: true, isNumeric: false },
    { key: 'orj', label: 'Orj', visible: true, isNumeric: true },
    { key: 'stoK_DOVIZ', label: 'Stok Döviz', visible: true, isNumeric: false },
    { key: 'orjinaL_TOPLAM', label: 'Orjinal Toplam', visible: true, isNumeric: true },
    { key: 'vade', label: 'Vade', visible: true, isNumeric: false },
    { key: 'usD_TOPLAM', label: 'USD Toplam', visible: true, isNumeric: true },
  ],
  stoklar: [
    { key: 'sto_kod', label: 'Stok Kodu', visible: true, isNumeric: false },
    { key: 'sto_isim', label: 'Stok Adı', visible: true, isNumeric: false },
    { key: 'sto_uretici_kodu', label: 'Üretici Kodu', visible: true, isNumeric: false },
    { key: 'bar_kodu', label: 'Barkod', visible: true, isNumeric: false },
    { key: 'sto_marka', label: 'Marka', visible: true, isNumeric: false },
    { key: 'sto_doviz_cinsi', label: 'Döviz', visible: true, isNumeric: false },
    { key: 'sto_urun_sorkod', label: 'Ürün Sor Kod', visible: true, isNumeric: false },
    { key: 'sto_kat1_adi', label: 'Kategori 1', visible: true, isNumeric: false },
    { key: 'sto_kat2_adi', label: 'Kategori 2', visible: true, isNumeric: false },
    { key: 'sto_kat3_adi', label: 'Kategori 3', visible: true, isNumeric: false },
  ],
  cariler: [
    { key: 'cari_kod', label: 'Cari Kodu', visible: true, isNumeric: false },
    { key: 'cari_unvan', label: 'Cari Unvan', visible: true, isNumeric: false },
    { key: 'cari_vdaire_no', label: 'Vergi Daire No', visible: true, isNumeric: false },
    { key: 'cari_temsilci_kodu', label: 'Temsilci Kodu', visible: true, isNumeric: false },
    { key: 'adr_il', label: 'Adres İl', visible: true, isNumeric: false },
    { key: 'cari_doviz_cinsi', label: 'Döviz Cinsi', visible: true, isNumeric: false },
  ],
  envanter: [
    { key: 'stok_kodu', label: 'Stok Kodu', visible: true, isNumeric: false },
    { key: 'stok_adi', label: 'Stok Adı', visible: true, isNumeric: false },
    { key: 'kat1', label: 'Kategori 1', visible: true, isNumeric: false },
    { key: 'kat2', label: 'Kategori 2', visible: true, isNumeric: false },
    { key: 'kat3', label: 'Kategori 3', visible: true, isNumeric: false },
    { key: 'kat4', label: 'Kategori 4', visible: true, isNumeric: false },
    { key: 'kat5', label: 'Kategori 5', visible: true, isNumeric: false },
    { key: 'marka', label: 'Marka', visible: true, isNumeric: false },
    { key: 'urun_sorumlusu', label: 'Ürün Sorumlusu', visible: true, isNumeric: false },
    { key: 'eldeki_miktar', label: 'Eldeki Miktar', visible: true, isNumeric: true },
    { key: 'usd_maliyet', label: 'USD Maliyet', visible: true, isNumeric: true },
    { key: 'son_alistan_gecen_gun', label: 'Son Alıştan Geçen Gün', visible: true, isNumeric: true },
    { key: 'envanter', label: 'Envanter', visible: true, isNumeric: true },
    { key: 'envanter_360', label: 'Envanter 360', visible: true, isNumeric: true },
    { key: 'envanter_240', label: 'Envanter 240', visible: true, isNumeric: true },
    { key: 'envanter_120', label: 'Envanter 120', visible: true, isNumeric: true },
    { key: 'envanter_90', label: 'Envanter 90', visible: true, isNumeric: true },
    { key: 'envanter_60', label: 'Envanter 60', visible: true, isNumeric: true },
    { key: 'envanter_45', label: 'Envanter 45', visible: true, isNumeric: true },
    { key: 'envanter_30', label: 'Envanter 30', visible: true, isNumeric: true },
    { key: 'son_alis_tarihi', label: 'Son Alış Tarihi', visible: true, isNumeric: false },
    { key: 'son_alis_fiyat', label: 'Son Alış Fiyat', visible: true, isNumeric: true },
    { key: 'son_alis_cari_kodu', label: 'Son Alış Cari Kodu', visible: true, isNumeric: false },
    { key: 'son_alis_cari', label: 'Son Alış Cari', visible: true, isNumeric: false },
    { key: 'son_alis_miktar', label: 'Son Alış Miktar', visible: true, isNumeric: true },
    { key: 'son_alis_vade', label: 'Son Alış Vade', visible: true, isNumeric: false },
    { key: 'ciro_3_ay_once', label: 'Ciro 3 Ay Önce', visible: true, isNumeric: true },
    { key: 'kar_3_ay_once', label: 'Kar 3 Ay Önce', visible: true, isNumeric: true },
    { key: 'ciro_2_ay_once', label: 'Ciro 2 Ay Önce', visible: true, isNumeric: true },
    { key: 'kar_2_ay_once', label: 'Kar 2 Ay Önce', visible: true, isNumeric: true },
    { key: 'ciro_1_ay_once', label: 'Ciro 1 Ay Önce', visible: true, isNumeric: true },
    { key: 'kar_1_ay_once', label: 'Kar 1 Ay Önce', visible: true, isNumeric: true },
    { key: 'ciro_mevcut_ay', label: 'Ciro Mevcut Ay', visible: true, isNumeric: true },
    { key: 'kar_mevcut_ay', label: 'Kar Mevcut Ay', visible: true, isNumeric: true },
    { key: 'ith_ics', label: 'Ith Ics', visible: true, isNumeric: false },
    { key: 'siparis', label: 'Sipariş', visible: true, isNumeric: true },
    { key: 'sat_adet_3_ay_once', label: 'Sat Adet 3 Ay Önce', visible: true, isNumeric: true },
    { key: 'sat_adet_2_ay_once', label: 'Sat Adet 2 Ay Önce', visible: true, isNumeric: true },
    { key: 'sat_adet_1_ay_once', label: 'Sat Adet 1 Ay Önce', visible: true, isNumeric: true },
    { key: 'sat_adet_mevcut_ay', label: 'Sat Adet Mevcut Ay', visible: true, isNumeric: true },
    { key: 'siparis_istanbul', label: 'Sipariş İstanbul', visible: true, isNumeric: true },
    { key: 'siparis_ankara', label: 'Sipariş Ankara', visible: true, isNumeric: true },
    { key: 'siparis_gaziantep', label: 'Sipariş Gaziantep', visible: true, isNumeric: true },
    { key: 'siparis_toplam', label: 'Sipariş Toplam', visible: true, isNumeric: true },
    { key: 'stok_istanbul', label: 'Stok İstanbul', visible: true, isNumeric: true },
    { key: 'stok_ankara', label: 'Stok Ankara', visible: true, isNumeric: true },
    { key: 'stok_gaziantep', label: 'Stok Gaziantep', visible: true, isNumeric: true },
    { key: 'stok_toplam', label: 'Stok Toplam', visible: true, isNumeric: true },
  ]
};

export default function AyarlarPage() {
  const searchParams = useSearchParams();
  const [tableConfigs, setTableConfigs] = useState<TableConfig>(defaultTableConfig);
  const [activeTab, setActiveTab] = useState('satislar');
  const [hasChanges, setHasChanges] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSection, setActiveSection] = useState<'database' | 'sync'>('database');
  
  // Check URL parameter for section
  useEffect(() => {
    const section = searchParams.get('section');
    if (section === 'sync') {
      setActiveSection('sync');
    }
  }, [searchParams]);

  // Load settings from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('reporter-table-configs');
    const version = localStorage.getItem('reporter-config-version');
    const currentVersion = '2.0'; // Increment when schema changes
    
    if (saved && version === currentVersion) {
      try {
        const parsed = JSON.parse(saved);
        // Validate that all tables have expected column counts
        const isValidConfig = 
          parsed.satislar?.length >= 40 &&
          parsed.alislar?.length >= 30 &&
          parsed.stoklar?.length >= 10 &&
          parsed.cariler?.length >= 6 &&
          parsed.envanter?.length >= 48;
          
        if (isValidConfig) {
          setTableConfigs({ ...defaultTableConfig, ...parsed });
        } else {
          console.log('Config validation failed, using default');
          setTableConfigs(defaultTableConfig);
          localStorage.setItem('reporter-table-configs', JSON.stringify(defaultTableConfig));
          localStorage.setItem('reporter-config-version', currentVersion);
        }
      } catch (error) {
        console.error('Failed to load settings:', error);
        setTableConfigs(defaultTableConfig);
      }
    } else {
      // Use default config and save it
      setTableConfigs(defaultTableConfig);
      localStorage.setItem('reporter-table-configs', JSON.stringify(defaultTableConfig));
      localStorage.setItem('reporter-config-version', currentVersion);
    }
  }, []);

  // Save settings to localStorage
  const saveSettings = () => {
    localStorage.setItem('reporter-table-configs', JSON.stringify(tableConfigs));
    localStorage.setItem('reporter-config-version', '2.0');
    setHasChanges(false);
  };

  // Reset settings to default
  const resetSettings = () => {
    setTableConfigs(defaultTableConfig);
    setHasChanges(true);
  };

  // Clear cache and reload
  const clearCache = () => {
    localStorage.removeItem('reporter-table-configs');
    localStorage.removeItem('reporter-config-version');
    setTableConfigs(defaultTableConfig);
    setHasChanges(false);
    window.location.reload();
  };

  // Toggle column visibility
  const toggleColumn = (tableName: string, columnIndex: number) => {
    const newConfigs = { ...tableConfigs };
    newConfigs[tableName][columnIndex].visible = !newConfigs[tableName][columnIndex].visible;
    setTableConfigs(newConfigs);
    setHasChanges(true);
  };

  // Update column label
  const updateColumnLabel = (tableName: string, columnIndex: number, newLabel: string) => {
    const newConfigs = { ...tableConfigs };
    newConfigs[tableName][columnIndex].turkishLabel = newLabel;
    setTableConfigs(newConfigs);
    setHasChanges(true);
  };

  // Toggle all columns for a table
  const toggleAllColumns = (tableName: string, visible: boolean) => {
    const newConfigs = { ...tableConfigs };
    newConfigs[tableName].forEach(col => col.visible = visible);
    setTableConfigs(newConfigs);
    setHasChanges(true);
  };

  const currentTable = tableConfigs[activeTab] || [];
  const visibleCount = currentTable.filter(col => col.visible).length;
  const filteredColumns = currentTable.filter(col => 
    col.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (col.turkishLabel?.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const tables = [
    { key: 'satislar', label: 'Satışlar', icon: TrendingUp },
    { key: 'alislar', label: 'Alışlar', icon: ShoppingCart },
    { key: 'stoklar', label: 'Stoklar', icon: Package },
    { key: 'cariler', label: 'Cariler', icon: Users },
    { key: 'envanter', label: 'Envanter', icon: BarChart3 }
  ];

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Ayarlar Submenu */}
        <Card className="p-4">
          <div className="flex items-center gap-4">
            <h2 className="text-sm font-semibold text-muted-foreground">Ayarlar Menüsü:</h2>
            <div className="flex gap-2">
              <Button 
                variant={activeSection === 'database' ? "default" : "outline"} 
                size="sm" 
                onClick={() => setActiveSection('database')}
              >
                <Database className="h-4 w-4 mr-2" />
                Veritabanı
              </Button>
              <Button 
                variant={activeSection === 'sync' ? "default" : "outline"} 
                size="sm" 
                onClick={() => setActiveSection('sync')}
              >
                <Shield className="h-4 w-4 mr-2" />
                Sync Servisleri
              </Button>
            </div>
          </div>
        </Card>

        {/* Conditional Content Based on Active Section */}
        {activeSection === 'database' ? (
          <>
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Database className="h-6 w-6" />
                  Veritabanı Ayarları
                </h1>
                <p className="text-muted-foreground">Raporda görünecek alanları yönetin ve kolon başlıklarını düzenleyin</p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={clearCache}
                  className="h-8 text-xs"
                  title="Önbelleği temizle ve yeniden yükle"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Önbellek
                </Button>
                <Button
                  variant="outline"
                  onClick={resetSettings}
                  className="h-8 text-xs"
                >
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Sıfırla
                </Button>
                <Button
                  onClick={saveSettings}
                  disabled={!hasChanges}
                  className="h-8 text-xs"
                >
                  <Save className="h-3 w-3 mr-1" />
                  Kaydet
                  {hasChanges && <Badge variant="destructive" className="ml-2 h-4 px-1">!</Badge>}
                </Button>
              </div>
            </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Side - Table Selection */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Database className="h-4 w-4" />
              Tablolar
            </h3>
            <div className="space-y-2">
              {tables.map((table) => (
                <Button
                  key={table.key}
                  variant={activeTab === table.key ? "default" : "ghost"}
                  onClick={() => setActiveTab(table.key)}
                  className="w-full justify-start h-8 text-xs"
                >
                  <table.icon className="h-3 w-3 mr-2" />
                  {table.label}
                  <Badge variant="secondary" className="ml-auto h-4 px-1">
                    {tableConfigs[table.key]?.filter(col => col.visible).length || 0}
                  </Badge>
                </Button>
              ))}
            </div>
          </Card>

          {/* Right Side - Column Configuration */}
          <Card className="p-4 lg:col-span-3">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Settings2 className="h-4 w-4" />
                {tables.find(t => t.key === activeTab)?.label} Kolonları
              </h3>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Eye className="h-3 w-3" />
                {visibleCount} / {currentTable.length} görünür
              </div>
            </div>

            {/* Search and Controls */}
            <div className="flex items-center justify-between mb-4">
              <Input
                placeholder="Kolon ara..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-48 h-7 text-xs"
              />
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleAllColumns(activeTab, true)}
                  className="h-7 text-xs px-2"
                >
                  <Eye className="h-3 w-3 mr-1" />
                  Tümü
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleAllColumns(activeTab, false)}
                  className="h-7 text-xs px-2"
                >
                  <EyeOff className="h-3 w-3 mr-1" />
                  Hiçbiri
                </Button>
              </div>
            </div>

            {/* Column List - Compact Grid Layout */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-96 overflow-y-auto">
            {filteredColumns.map((column, index) => {
              const originalIndex = currentTable.findIndex(col => col.key === column.key);
              return (
                <div 
                  key={column.key} 
                  className={`flex items-center gap-2 p-2 border rounded-lg hover:bg-accent/50 transition-colors ${
                    column.visible ? 'bg-background' : 'bg-muted/20'
                  }`}
                >
                  <Switch
                    checked={column.visible}
                    onCheckedChange={() => toggleColumn(activeTab, originalIndex)}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 mb-1">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono truncate max-w-24">
                        {column.key}
                      </code>
                      {column.isNumeric && (
                        <Badge variant="secondary" className="text-xs px-1 h-4">
                          #
                        </Badge>
                      )}
                      <div className="ml-auto">
                        {column.visible ? (
                          <Eye className="h-3 w-3 text-primary" />
                        ) : (
                          <EyeOff className="h-3 w-3 text-muted-foreground" />
                        )}
                      </div>
                    </div>
                    <Input
                      value={column.turkishLabel || column.label}
                      onChange={(e) => updateColumnLabel(activeTab, originalIndex, e.target.value)}
                      className="h-6 text-xs w-full"
                      placeholder={column.label}
                    />
                  </div>
                </div>
              );
            })}
          </div>

            {filteredColumns.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Settings2 className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-xs">Arama kriterinize uygun kolon bulunamadı</p>
              </div>
            )}
          </Card>
        </div>

            {/* Info Card */}
            <Card className="p-4 border-primary/20 bg-primary/5">
              <div className="flex items-start gap-3">
                <div className="bg-primary text-primary-foreground rounded-full p-1">
                  <Database className="h-4 w-4" />
                </div>
                <div className="flex-1">
                  <h4 className="text-sm font-semibold mb-1">Veritabanı Görünüm Yönetimi</h4>
                  <p className="text-xs text-muted-foreground mb-2">
                    Bu ayarlar, veri tablolarında hangi kolonların görüntüleneceğini ve başlık metinlerini kontrol eder.
                  </p>
                  <ul className="text-xs text-muted-foreground space-y-1">
                    <li>• Görünürlük ayarları tarayıcınızda saklanır</li>
                    <li>• Türkçe başlık düzenlemeleri anında uygulanır</li>
                    <li>• Sayısal kolonlarda otomatik filtreler kullanılmaz</li>
                    <li>• Değişikliklerinizi kaydetmeyi unutmayın</li>
                  </ul>
                </div>
              </div>
            </Card>
          </>
        ) : (
          <>
            {/* Sync Services Section */}
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Shield className="h-6 w-6" />
                  Sync Servisleri
                </h1>
                <p className="text-muted-foreground">90-günlük kural ile güvenli veri senkronizasyonu</p>
              </div>
            </div>
            
            <SyncServicesTab />
          </>
        )}
      </div>
    </MainLayout>
  );
}