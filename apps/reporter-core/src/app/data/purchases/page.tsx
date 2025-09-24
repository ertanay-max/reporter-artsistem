/**
 * Alışlar Data Page - EN KARMAŞIK (MULTI-CURRENCY)
 * Design agent onayı: Enhanced DataTable + complex currency
 * Columns: tarih, seri, cari_kod, cari_adi, stok_kod, miktar, alis, al_tutar, usd_toplam  
 * Currency: alis & al_tutar (al_doviz'e göre), usd_toplam (USD)
 * Layout: Header + summary cards + advanced filters
 */

'use client';

import React, { useState, useCallback, useMemo, memo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { VirtualizedTable } from '@/components/ui/virtualized-table';
import { usePurchasesData, useDebounce } from '@/lib/hooks';
import CurrencyFormatter from '@/lib/currency-formatter';
import { 
  PurchaseTransaction, 
  PurchasesQueryParams, 
  TableColumn,
  CurrencyType 
} from '@/lib/types';

function PurchasesDataPage() {
  // Filter states - Design agent onayı: advanced filters
  const [dateRange, setDateRange] = useState({
    beginDate: '',
    endDate: '',
  });
  const [searchFilters, setSearchFilters] = useState({
    cari_kod: '',
    cari_adi: '',
    stok_kod: '',
    stok_adi: '',
    al_doviz: '' as CurrencyType | '',
  });
  
  // Debounce search inputs for better performance
  const debouncedFilters = useDebounce({
    ...dateRange,
    ...searchFilters,
  }, 500);

  // Use our custom hook for purchases data with real-time sync
  const {
    data: purchasesData,
    loading,
    error,
    pagination,
    filters,
    setFilters,
    setPage,
    setLimit,
    refresh,
    sync,
    syncStatus,
  } = usePurchasesData({
    page: 1,
    limit: 100, // Increased for better performance with large dataset
    ...debouncedFilters,
  });

  // Handle filter updates
  const handleDateRangeChange = useCallback((field: 'beginDate' | 'endDate', value: string) => {
    setDateRange(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleSearchFilterChange = useCallback((field: string, value: string) => {
    setSearchFilters(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setDateRange({ beginDate: '', endDate: '' });
    setSearchFilters({
      cari_kod: '',
      cari_adi: '',
      stok_kod: '',
      stok_adi: '',
      al_doviz: '',
    });
    setFilters({
      page: 1,
      limit: filters.limit || 100,
    });
  }, [filters.limit, setFilters]);

  const handleSync = useCallback(async () => {
    try {
      await sync({ force: true });
    } catch (error) {
      console.error('Sync failed:', error);
    }
  }, [sync]);

  // Calculate summary data for cards - Design agent onayı: summary cards
  const summaryData = React.useMemo(() => {
    if (!purchasesData) return {
      totalTransactions: 0,
      totalUsdValue: 0,
      totalQuantity: 0,
      currencyGroups: {},
      uniqueSuppliers: 0,
      uniqueProducts: 0,
    };
    
    const totalTransactions = purchasesData.length;
    const totalUsdValue = purchasesData.reduce((sum, item) => sum + item.usd_toplam, 0);
    const totalQuantity = purchasesData.reduce((sum, item) => sum + item.miktar, 0);
    
    // Group by currency
    const currencyGroups = purchasesData.reduce((groups, item) => {
      const currency = item.al_doviz;
      if (!groups[currency]) {
        groups[currency] = { count: 0, total: 0 };
      }
      groups[currency].count++;
      groups[currency].total += item.al_tutar;
      return groups;
    }, {} as Record<string, { count: number; total: number }>);

    const uniqueSuppliers = new Set(purchasesData.map(item => item.cari_kod)).size;
    const uniqueProducts = new Set(purchasesData.map(item => item.stok_kod)).size;

    return {
      totalTransactions,
      totalUsdValue,
      totalQuantity,
      currencyGroups,
      uniqueSuppliers,
      uniqueProducts,
    };
  }, [purchasesData]);

  // Memoized table columns configuration - ALL 33 COLUMNS COMPLETE
  const columns = useMemo(() => [
    { key: 'db', title: 'Database', width: 80, sortable: true, priority: 'low' as const },
    { key: 'donem', title: 'Dönem', width: 80, sortable: true, priority: 'medium' as const },
    { key: 'yil', title: 'Yıl', width: 70, sortable: true, priority: 'medium' as const },
    { key: 'ay', title: 'Ay', width: 50, sortable: true, priority: 'low' as const },
    { key: 'tarih', title: 'Tarih', width: 100, sortable: true, priority: 'high' as const, render: (value: any) => new Date(value).toLocaleDateString('tr-TR') },
    { key: 'seri', title: 'Seri', width: 80, sortable: true, priority: 'high' as const },
    { key: 'sira', title: 'Sıra', width: 80, sortable: true, priority: 'medium' as const },
    { key: 'fT_SERI', title: 'FT Seri', width: 80, sortable: true, priority: 'low' as const },
    { key: 'fT_SIRA', title: 'FT Sıra', width: 80, sortable: true, priority: 'low' as const },
    { key: 'eF_NO', title: 'E-Fatura No', width: 120, sortable: true, priority: 'medium' as const },
    { key: 'carI_KOD', title: 'Cari Kod', width: 100, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'carI_ADI', title: 'Cari Adı', width: 200, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'stoK_KOD', title: 'Stok Kod', width: 100, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'stoK_ADI', title: 'Stok Adı', width: 200, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'temeL_KATEGORI', title: 'Temel Kategori', width: 150, sortable: true, filterable: true, priority: 'medium' as const },
    { key: 'kaT1', title: 'Kategori 1', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kaT2', title: 'Kategori 2', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kaT3', title: 'Kategori 3', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kaT4', title: 'Kategori 4', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kaT5', title: 'Kategori 5', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'marka', title: 'Marka', width: 100, sortable: true, filterable: true, priority: 'medium' as const },
    { key: 'miktar', title: 'Miktar', width: 80, align: 'right' as const, sortable: true, priority: 'high' as const, render: (value: any) => CurrencyFormatter.formatNumber(value, 0) },
    { key: 'aliş', title: 'Alış Fiyatı', width: 100, align: 'right' as const, sortable: true, priority: 'medium' as const, render: (value: any, record: any) => CurrencyFormatter.formatCurrency(value, { currency: record.aL_DOVIZ }) },
    { key: 'aL_TUTAR', title: 'Alış Tutarı', width: 120, align: 'right' as const, sortable: true, priority: 'high' as const, render: (value: any, record: any) => <span className="font-medium">{CurrencyFormatter.formatCurrency(value, { currency: record.aL_DOVIZ })}</span> },
    { key: 'aL_DOVIZ', title: 'Alış Döviz', width: 80, align: 'center' as const, sortable: true, priority: 'medium' as const, render: (value: any) => <Badge variant="outline">{value}</Badge> },
    { key: 'orj', title: 'Orijinal', width: 100, align: 'right' as const, sortable: true, priority: 'low' as const, render: (value: any) => CurrencyFormatter.formatNumber(value, 4) },
    { key: 'stoK_DOVIZ', title: 'Stok Döviz', width: 80, align: 'center' as const, sortable: true, priority: 'low' as const, render: (value: any) => <Badge variant="outline">{value}</Badge> },
    { key: 'orjinaL_TOPLAM', title: 'Orijinal Toplam', width: 120, align: 'right' as const, sortable: true, priority: 'low' as const, render: (value: any) => CurrencyFormatter.formatNumber(value, 2) },
    { key: 'vade', title: 'Vade', width: 70, sortable: true, priority: 'low' as const },
    { key: 'usD_TOPLAM', title: 'USD Toplam', width: 120, align: 'right' as const, sortable: true, priority: 'high' as const, render: (value: any) => <span className="font-medium text-green-600">{CurrencyFormatter.formatCurrency(value, { currency: 'USD' })}</span> },
    { key: 'created_at', title: 'Oluşturma', width: 120, sortable: true, priority: 'low' as const, render: (value: any) => new Date(value).toLocaleDateString('tr-TR') },
    { key: 'updated_at', title: 'Güncelleme', width: 120, sortable: true, priority: 'low' as const, render: (value: any) => new Date(value).toLocaleDateString('tr-TR') },
  ], []);

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header - Design agent onayı */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Alışlar</h1>
        <p className="text-muted-foreground mt-2">
          119,596 alış kaydı (2021-2025) - Satın alma işlemlerini görüntüleyin ve yönetin
        </p>
      </div>

      {/* Summary Cards - Design agent onayı: summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="text-2xl font-bold">
              {CurrencyFormatter.formatCurrency(summaryData.totalUsdValue, { currency: 'USD', compact: true })}
            </div>
            <p className="text-xs text-muted-foreground">Toplam USD Değer</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="text-2xl font-bold text-primary">{summaryData.totalTransactions}</div>
            <p className="text-xs text-muted-foreground">Toplam İşlem</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">{summaryData.uniqueSuppliers}</div>
            <p className="text-xs text-muted-foreground">Farklı Tedarikçi</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <div className="text-sm">
                {Object.entries(summaryData.currencyGroups).map(([currency, data]) => (
                  <div key={currency} className="mb-1">
                    <Badge variant={currency === 'TL' ? 'default' : currency === 'USD' ? 'secondary' : 'outline'} className="text-xs">
                      {currency} {data.count}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Para Birimi Dağılımı</p>
          </CardContent>
        </Card>
      </div>

      {/* Advanced Filters - Design agent onayı: advanced filters */}
      <Card>
        <CardHeader>
          <CardTitle>Gelişmiş Filtreler</CardTitle>
          <CardDescription>
            Satın alma verilerini filtrelemek için aşağıdaki seçenekleri kullanın
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Date Range */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Başlangıç Tarihi</label>
              <Input
                type="date"
                value={dateRange.beginDate}
                onChange={(e) => handleDateRangeChange('beginDate', e.target.value)}
                placeholder="DD.MM.YYYY"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Bitiş Tarihi</label>
              <Input
                type="date"
                value={dateRange.endDate}
                onChange={(e) => handleDateRangeChange('endDate', e.target.value)}
                placeholder="DD.MM.YYYY"
              />
            </div>

            {/* Search Filters */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Cari Kodu</label>
              <Input
                value={searchFilters.cari_kod}
                onChange={(e) => handleSearchFilterChange('cari_kod', e.target.value)}
                placeholder="Cari kodu ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Cari Adı</label>
              <Input
                value={searchFilters.cari_adi}
                onChange={(e) => handleSearchFilterChange('cari_adi', e.target.value)}
                placeholder="Cari adı ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Stok Kodu</label>
              <Input
                value={searchFilters.stok_kod}
                onChange={(e) => handleSearchFilterChange('stok_kod', e.target.value)}
                placeholder="Stok kodu ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Stok Adı</label>
              <Input
                value={searchFilters.stok_adi}
                onChange={(e) => handleSearchFilterChange('stok_adi', e.target.value)}
                placeholder="Stok adı ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Alış Para Birimi</label>
              <Select 
                value={searchFilters.al_doviz} 
                onValueChange={(value) => handleSearchFilterChange('al_doviz', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Para birimi seç" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tümü</SelectItem>
                  <SelectItem value="TL">Türk Lirası (TL)</SelectItem>
                  <SelectItem value="USD">Amerikan Doları (USD)</SelectItem>
                  <SelectItem value="EUR">Euro (EUR)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center justify-between mt-4">
            <Button 
              variant="outline" 
              onClick={handleClearFilters}
              disabled={loading}
            >
              Filtreleri Temizle
            </Button>
            
            <div className="flex items-center space-x-2">
              <Badge variant="secondary">
                {pagination?.total || 0} toplam kayıt
              </Badge>
              {syncStatus !== 'idle' && (
                <Badge variant={syncStatus === 'success' ? 'default' : 'destructive'}>
                  {syncStatus === 'syncing' && 'Senkronize ediliyor...'}
                  {syncStatus === 'success' && 'Senkronizasyon tamamlandı'}
                  {syncStatus === 'error' && 'Senkronizasyon hatası'}
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Error Display */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error}
          </AlertDescription>
        </Alert>
      )}

      {/* Virtualized Data Table - Optimized for large-scale purchases data (119K+ records) */}
      <VirtualizedTable
        title="Alış İşlemleri"
        data={purchasesData || []}
        columns={columns}
        loading={loading}
        height={600}
        itemHeight={48}
        overscan={5}
        pagination={pagination ? {
          currentPage: pagination.currentPage || 1,
          totalPages: pagination.totalPages || 1,
          pageSize: pagination.pageSize || 50,
          totalRecords: pagination.totalRecords || 0,
          hasNext: pagination.hasNext || false,
          hasPrev: pagination.hasPrev || false,
        } : undefined}
        onPageChange={setPage}
        onPageSizeChange={setLimit}
        searchable={false}
        className="border-0"
      />
    </div>
  );
}

export default memo(PurchasesDataPage);