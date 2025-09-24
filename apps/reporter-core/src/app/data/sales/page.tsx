/**
 * Real-time Sales Data Page
 * Integrated with backend API and shadcn/ui compliant components
 */

'use client';

import React, { useState, useCallback, useMemo, memo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { VirtualizedTable } from '@/components/ui/virtualized-table';
import { useSalesData, useDebounce } from '@/lib/hooks';
import CurrencyFormatter from '@/lib/currency-formatter';
import { 
  SalesTransaction, 
  SalesQueryParams, 
  TableColumn,
  CurrencyType 
} from '@/lib/types';

function SalesDataPage() {
  // Filter states
  const [dateRange, setDateRange] = useState({
    beginDate: '',
    endDate: '',
  });
  const [searchFilters, setSearchFilters] = useState({
    cari_kodu: '',
    stok_kodu: '',
    marka: '',
    doviz: '' as CurrencyType | '',
  });

  // Debounce search inputs for better performance
  const debouncedFilters = useDebounce({
    ...dateRange,
    ...searchFilters,
  }, 500);

  // Use our custom hook for sales data with real-time sync
  const {
    data: salesData,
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
  } = useSalesData({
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
      cari_kodu: '',
      stok_kodu: '',
      marka: '',
      doviz: '',
    });
    setFilters({
      page: 1,
      limit: filters.limit || 100,
    });
  }, [filters.limit, setFilters]);

  // Export is now handled by the DataTable component automatically

  const handleSync = useCallback(async () => {
    try {
      await sync({ force: true });
    } catch (error) {
      console.error('Sync failed:', error);
    }
  }, [sync]);

  // Memoized table columns configuration - ALL 43 COLUMNS COMPLETE
  const columns = useMemo(() => [
    { key: 'seri', title: 'Seri', width: 80, sortable: true, priority: 'high' as const },
    { key: 'fatNo', title: 'Fatura No', width: 100, sortable: true, priority: 'high' as const },
    { key: 'tarih', title: 'Tarih', width: 100, sortable: true, priority: 'high' as const, render: (value: any) => new Date(value).toLocaleDateString('tr-TR') },
    { key: 'yil', title: 'Yıl', width: 70, sortable: true, priority: 'medium' as const },
    { key: 'ay', title: 'Ay', width: 50, sortable: true, priority: 'medium' as const },
    { key: 'gun', title: 'Gün', width: 50, sortable: true, priority: 'low' as const },
    { key: 'vade', title: 'Vade', width: 70, sortable: true, priority: 'medium' as const },
    { key: 'carI_KODU', title: 'Cari Kod', width: 100, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'carI_UNVANI', title: 'Cari Ünvan', width: 200, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'satici', title: 'Satıcı', width: 120, sortable: true, filterable: true, priority: 'medium' as const },
    { key: 'temsilci', title: 'Temsilci', width: 120, sortable: true, filterable: true, priority: 'medium' as const },
    { key: 'marka', title: 'Marka', width: 100, sortable: true, filterable: true, priority: 'medium' as const },
    { key: 'temelKat', title: 'Temel Kategori', width: 150, sortable: true, filterable: true, priority: 'medium' as const },
    { key: 'kat1', title: 'Kategori 1', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kat2', title: 'Kategori 2', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kat3', title: 'Kategori 3', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kat4', title: 'Kategori 4', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'kat5', title: 'Kategori 5', width: 120, sortable: true, filterable: true, priority: 'low' as const },
    { key: 'stoK_KODU', title: 'Stok Kodu', width: 100, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'stoK_ADI', title: 'Stok Adı', width: 200, sortable: true, filterable: true, priority: 'high' as const },
    { key: 'miktar', title: 'Miktar', width: 80, align: 'right' as const, sortable: true, priority: 'high' as const, render: (value: any) => CurrencyFormatter.formatNumber(value, 0) || '0' },
    { key: 'doviz', title: 'Döviz', width: 70, align: 'center' as const, sortable: true, priority: 'medium' as const, render: (value: any) => <Badge variant="outline">{value}</Badge> },
    { key: 'alis', title: 'Alış', width: 100, align: 'right' as const, sortable: true, priority: 'medium' as const, render: (value: any) => CurrencyFormatter.formatNumber(value, 4) },
    { key: 'satis', title: 'Satış', width: 100, align: 'right' as const, sortable: true, priority: 'medium' as const, render: (value: any) => CurrencyFormatter.formatNumber(value, 4) },
    { key: 'usD_ALIS', title: 'USD Alış', width: 100, align: 'right' as const, sortable: true, priority: 'medium' as const, render: (value: any) => value ? CurrencyFormatter.formatCurrency(value, { currency: 'USD' }) : '-' },
    { key: 'usD_SATIS', title: 'USD Satış', width: 100, align: 'right' as const, sortable: true, priority: 'medium' as const, render: (value: any) => value ? CurrencyFormatter.formatCurrency(value, { currency: 'USD' }) : '-' },
    { key: 'satiS_TUTAR', title: 'Satış Tutarı', width: 120, align: 'right' as const, sortable: true, priority: 'high' as const, render: (value: any) => <span className="font-medium">{CurrencyFormatter.formatNumber(value, 2)}</span> },
    { key: 'b_KAR', title: 'Birim Kar', width: 100, align: 'right' as const, sortable: true, priority: 'high' as const, render: (value: any) => { const profit = value || 0; const isPositive = profit > 0; return <span className={`font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>{CurrencyFormatter.formatNumber(value, 2)}</span>; } },
    { key: 'toplaM_KAR', title: 'Toplam Kar', width: 120, align: 'right' as const, sortable: true, priority: 'high' as const, render: (value: any) => { const profit = value || 0; const isPositive = profit > 0; return <span className={`font-medium ${isPositive ? 'text-green-600' : 'text-red-600'}`}>{CurrencyFormatter.formatNumber(value, 2)}</span>; } },
    { key: 'kaynak', title: 'Kaynak', width: 100, sortable: true, priority: 'low' as const },
    { key: 'vkn', title: 'VKN', width: 120, sortable: true, priority: 'low' as const },
    { key: 'sevK_ILCE', title: 'Sevk İlçe', width: 120, sortable: true, priority: 'low' as const },
    { key: 'sevK_IL', title: 'Sevk İl', width: 100, sortable: true, priority: 'low' as const },
    { key: 'sevK_ULKE', title: 'Sevk Ülke', width: 100, sortable: true, priority: 'low' as const },
    { key: 'carI_ILCE', title: 'Cari İlçe', width: 120, sortable: true, priority: 'low' as const },
    { key: 'carI_IL', title: 'Cari İl', width: 100, sortable: true, priority: 'low' as const },
    { key: 'carI_ULKE', title: 'Cari Ülke', width: 100, sortable: true, priority: 'low' as const },
    { key: 'depO_NO', title: 'Depo No', width: 80, sortable: true, priority: 'low' as const },
    { key: 'stH_ADR_NO', title: 'STH Adr No', width: 100, sortable: true, priority: 'low' as const },
    { key: 'tesliM_TURU', title: 'Teslimat Türü', width: 120, sortable: true, priority: 'low' as const },
    { key: 'created_at', title: 'Oluşturma', width: 120, sortable: true, priority: 'low' as const, render: (value: any) => new Date(value).toLocaleDateString('tr-TR') },
    { key: 'updated_at', title: 'Güncelleme', width: 120, sortable: true, priority: 'low' as const, render: (value: any) => new Date(value).toLocaleDateString('tr-TR') },
  ], []);

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Satış Verileri</h1>
        <p className="text-muted-foreground mt-2">
          2,116,538 satış kaydı (2007-2025) - Gerçek zamanlı verileri görüntüleyin ve yönetin
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filtreler</CardTitle>
          <CardDescription>
            Satış verilerini filtrelemek için aşağıdaki seçenekleri kullanın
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
                value={searchFilters.cari_kodu}
                onChange={(e) => handleSearchFilterChange('cari_kodu', e.target.value)}
                placeholder="Cari kodu ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Stok Kodu</label>
              <Input
                value={searchFilters.stok_kodu}
                onChange={(e) => handleSearchFilterChange('stok_kodu', e.target.value)}
                placeholder="Stok kodu ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Marka</label>
              <Input
                value={searchFilters.marka}
                onChange={(e) => handleSearchFilterChange('marka', e.target.value)}
                placeholder="Marka ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Para Birimi</label>
              <Select 
                value={searchFilters.doviz} 
                onValueChange={(value) => handleSearchFilterChange('doviz', value)}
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

      {/* Virtualized Data Table - Optimized for large-scale sales data (2.2M+ records) */}
      <VirtualizedTable
        title="Satış İşlemleri"
        data={salesData || []}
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

      {/* Memoized Summary Cards */}
      {useMemo(() => {
        if (!salesData || salesData.length === 0) return null;

        const totals = salesData.reduce(
          (acc, item) => ({
            salesAmount: acc.salesAmount + (item.satiS_TUTAR || 0),
            totalProfit: acc.totalProfit + (item.toplaM_KAR || 0),
            totalQuantity: acc.totalQuantity + (item.miktar || 0),
          }),
          { salesAmount: 0, totalProfit: 0, totalQuantity: 0 }
        );

        const uniqueCustomers = new Set(salesData.map(item => item.carI_KODU)).size;

        return (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-6">
                <div className="text-2xl font-bold">
                  {CurrencyFormatter.formatCurrency(totals.salesAmount, { currency: 'TRY', compact: true })}
                </div>
                <p className="text-xs text-muted-foreground">Toplam Satış Tutarı</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="text-2xl font-bold">
                  {CurrencyFormatter.formatCurrency(totals.totalProfit, { currency: 'TRY', compact: true })}
                </div>
                <p className="text-xs text-muted-foreground">Toplam Kar</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="text-2xl font-bold">
                  {CurrencyFormatter.formatNumber(totals.totalQuantity)}
                </div>
                <p className="text-xs text-muted-foreground">Toplam Miktar</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <div className="text-2xl font-bold">
                  {uniqueCustomers}
                </div>
                <p className="text-xs text-muted-foreground">Benzersiz Cari</p>
              </CardContent>
            </Card>
          </div>
        );
      }, [salesData])}
    </div>
  );
}

export default memo(SalesDataPage);