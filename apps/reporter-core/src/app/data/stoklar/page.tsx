/**
 * Stoklar Data Page - EN BASIT
 * Design agent onayı: Enhanced DataTable + simple layout
 * Columns: sto_kod, sto_isim, sto_uretici_kodu, bar_kodu, sto_marka, sto_doviz_cinsi
 * Currency: Sadece sto_doviz_cinsi Badge component ile göster
 */

'use client';

import React, { useState, useCallback } from 'react';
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
import DataTable from '@/components/ui/data-table';
import { useStockMasterData, useDebounce } from '@/lib/hooks';
import { 
  StockMaster, 
  StockMasterQueryParams, 
  TableColumn,
  CurrencyType 
} from '@/lib/types';

export default function StokDataPage() {
  // Filter states
  const [searchFilters, setSearchFilters] = useState({
    sto_kod: '',
    sto_isim: '',
    sto_marka: '',
    sto_doviz_cinsi: '' as CurrencyType | '',
  });
  
  // Debounce search inputs for better performance
  const debouncedFilters = useDebounce(searchFilters, 500);

  // Use our custom hook for stock master data with real-time sync
  const {
    data: stockData,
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
  } = useStockMasterData({
    page: 1,
    limit: 50,
    ...debouncedFilters,
  });

  // Handle filter updates
  const handleSearchFilterChange = useCallback((field: string, value: string) => {
    setSearchFilters(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchFilters({
      sto_kod: '',
      sto_isim: '',
      sto_marka: '',
      sto_doviz_cinsi: '',
    });
    setFilters({
      page: 1,
      limit: filters.limit || 50,
    });
  }, [filters.limit, setFilters]);

  const handleSync = useCallback(async () => {
    try {
      await sync({ force: true });
    } catch (error) {
      console.error('Sync failed:', error);
    }
  }, [sync]);

  // Table columns configuration - Design agent onayı: sadece sto_doviz_cinsi Badge olarak
  const columns: TableColumn<StockMaster>[] = [
    {
      key: 'sto_kod',
      title: 'Stok Kodu',
      width: '120px',
      sortable: true,
      filterable: true,
      render: (value) => (
        <span className="font-medium">{value}</span>
      ),
    },
    {
      key: 'sto_isim',
      title: 'Stok İsmi',
      width: '300px',
      sortable: true,
      filterable: true,
      render: (value, record) => (
        <div className="space-y-1">
          <div className="font-medium">{value}</div>
          {record.sto_marka && (
            <div className="text-xs text-muted-foreground">
              Marka: {record.sto_marka}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'sto_uretici_kodu',
      title: 'Üretici Kodu',
      width: '150px',
      sortable: true,
      filterable: true,
      render: (value) => (
        <span className="font-mono text-sm">{value || '-'}</span>
      ),
    },
    {
      key: 'bar_kodu',
      title: 'Barkod',
      width: '150px',
      sortable: true,
      filterable: true,
      render: (value) => (
        <span className="font-mono text-sm">{value || '-'}</span>
      ),
    },
    {
      key: 'sto_marka',
      title: 'Marka',
      width: '120px',
      sortable: true,
      filterable: true,
      render: (value) => value ? (
        <Badge variant="outline" className="text-xs">
          {value}
        </Badge>
      ) : '-',
    },
    {
      key: 'sto_doviz_cinsi',
      title: 'Para Birimi',
      width: '100px',
      align: 'center',
      sortable: true,
      filterable: true,
      render: (value) => {
        // Design agent onayı: sadece Badge component ile göster
        const colorMap = {
          'TL': 'default',
          'USD': 'secondary',
          'EUR': 'outline',
        } as const;
        return (
          <Badge variant={colorMap[value as keyof typeof colorMap] || 'outline'}>
            {value}
          </Badge>
        );
      },
    },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header - Design agent onayı: simple layout */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Stoklar</h1>
        <p className="text-muted-foreground mt-2">
          Stok verilerini görüntüleyin ve yönetin
        </p>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filtreler</CardTitle>
          <CardDescription>
            Stok verilerini filtrelemek için aşağıdaki seçenekleri kullanın
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Search Filters */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Stok Kodu</label>
              <Input
                value={searchFilters.sto_kod}
                onChange={(e) => handleSearchFilterChange('sto_kod', e.target.value)}
                placeholder="Stok kodu ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Stok İsmi</label>
              <Input
                value={searchFilters.sto_isim}
                onChange={(e) => handleSearchFilterChange('sto_isim', e.target.value)}
                placeholder="Stok ismi ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Marka</label>
              <Input
                value={searchFilters.sto_marka}
                onChange={(e) => handleSearchFilterChange('sto_marka', e.target.value)}
                placeholder="Marka ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Para Birimi</label>
              <Select 
                value={searchFilters.sto_doviz_cinsi} 
                onValueChange={(value) => handleSearchFilterChange('sto_doviz_cinsi', value)}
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

      {/* Data Table - Design agent onayı: Enhanced DataTable + clean table */}
      <DataTable
        title="Stok Listesi"
        data={stockData || []}
        columns={columns}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={setPage}
        onLimitChange={setLimit}
        onRefresh={refresh}
        onSync={handleSync}
        syncStatus={syncStatus}
        searchable={false} // We have custom filters
        advancedFiltering={true}
        resizableColumns={true}
        stickyHeader={true}
        maxHeight="70vh"
        exportFormats={['excel', 'pdf', 'csv']}
        emptyStateMessage="Henüz stok verisi bulunamadı. Filtreleri kontrol edin."
        showRowCount={true}
        onColumnResize={(resizes) => {
          // Handle column resize events
        }}
        onFiltersChange={(filters) => {
          // Handle advanced filter changes
        }}
      />
    </div>
  );
}