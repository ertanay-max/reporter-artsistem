/**
 * Cariler Data Page - ORTA SEVIYE
 * Design agent onayı: Enhanced DataTable + Card summaries
 * Columns: cari_kod, cari_unvan, cari_vdaire_no, cari_temsilci_kodu, adr_il, cari_doviz_cinsi
 * Currency: cari_doviz_cinsi Badge ile göster
 * Layout: Header + 4 summary cards + table
 */

'use client';

import React, { useState, useCallback, useEffect } from 'react';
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
import { useDebounce } from '@/lib/hooks';
import { 
  Customer, 
  CustomerQueryParams, 
  TableColumn,
  CurrencyType 
} from '@/lib/types';
import { customersApi } from '@/lib/api-client';


export default function CustomersDataPage() {
  // API data states
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 0,
    hasNext: false,
    hasPrev: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filter states
  const [searchFilters, setSearchFilters] = useState({
    cari_kod: '',
    cari_unvan: '',
    cari_vdaire_no: '',
    cari_temsilci_kodu: '',
    adr_il: '',
    cari_doviz_cinsi: '' as CurrencyType | '',
  });
  
  // Debounce search inputs for better performance
  const debouncedFilters = useDebounce(searchFilters, 500);

  // Fetch customers data from API
  const fetchCustomers = useCallback(async (params: CustomerQueryParams = {}) => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await customersApi.get({
        page: pagination.page,
        limit: pagination.limit,
        ...params,
        // Include filters
        ...(debouncedFilters.cari_kod && { 'filter[cari_kod]': debouncedFilters.cari_kod }),
        ...(debouncedFilters.cari_unvan && { 'filter[cari_unvan]': debouncedFilters.cari_unvan }),
        ...(debouncedFilters.cari_vdaire_no && { 'filter[cari_vdaire_no]': debouncedFilters.cari_vdaire_no }),
        ...(debouncedFilters.cari_temsilci_kodu && { 'filter[cari_temsilci_kodu]': debouncedFilters.cari_temsilci_kodu }),
        ...(debouncedFilters.adr_il && { 'filter[adr_il]': debouncedFilters.adr_il }),
        ...(debouncedFilters.cari_doviz_cinsi && { 'filter[cari_doviz_cinsi]': debouncedFilters.cari_doviz_cinsi }),
      });
      
      if (response.success && response.data) {
        // API returns data.records, not data directly
        const records = Array.isArray(response.data) ? response.data : (response.data.records || []);
        setCustomers(records);
        
        if (response.data.pagination) {
          setPagination(response.data.pagination);
        }
      } else {
        setError('Cari verileri yüklenemedi');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bir hata oluştu');
    } finally {
      setLoading(false);
    }
  }, [pagination.page, pagination.limit, debouncedFilters]);

  // Load data on component mount and when filters change
  useEffect(() => {
    fetchCustomers();
  }, [debouncedFilters]);

  // Initial load
  useEffect(() => {
    fetchCustomers();
  }, []);

  // Handle filter updates
  const handleSearchFilterChange = useCallback((field: string, value: string) => {
    setSearchFilters(prev => ({ ...prev, [field]: value }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchFilters({
      cari_kod: '',
      cari_unvan: '',
      cari_vdaire_no: '',
      cari_temsilci_kodu: '',
      adr_il: '',
      cari_doviz_cinsi: '',
    });
  }, []);

  // Real refresh function
  const handleRefresh = useCallback(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // Real sync function (mock for now)
  const handleSync = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Since we're using mock data, just refresh
      await fetchCustomers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Senkronizasyon başarısız');
    }
  }, [fetchCustomers]);

  // Calculate summary data for cards
  const summaryData = React.useMemo(() => {
    if (!Array.isArray(customers)) {
      return {
        totalCustomers: 0,
        tlCustomers: 0,
        usdCustomers: 0,
        eurCustomers: 0,
        uniqueCities: 0,
        uniqueReps: 0,
      };
    }
    
    const totalCustomers = customers.length;
    const tlCustomers = customers.filter(c => c.cari_doviz_cinsi === 'TL').length;
    const usdCustomers = customers.filter(c => c.cari_doviz_cinsi === 'USD').length;
    const eurCustomers = customers.filter(c => c.cari_doviz_cinsi === 'EUR').length;
    const uniqueCities = new Set(customers.map(c => c.adr_il).filter(Boolean)).size;
    const uniqueReps = new Set(customers.map(c => c.cari_temsilci_kodu).filter(Boolean)).size;

    return {
      totalCustomers,
      tlCustomers,
      usdCustomers,
      eurCustomers,
      uniqueCities,
      uniqueReps,
    };
  }, [customers]);

  // Table columns configuration - Design agent onayı: cari_doviz_cinsi Badge olarak
  const columns: TableColumn<Customer>[] = [
    {
      key: 'cari_kod',
      title: 'Cari Kodu',
      width: '120px',
      sortable: true,
      filterable: true,
      render: (value) => (
        <span className="font-medium">{value}</span>
      ),
    },
    {
      key: 'cari_unvan',
      title: 'Cari Ünvan',
      width: '300px',
      sortable: true,
      filterable: true,
      render: (value, record) => (
        <div className="space-y-1">
          <div className="font-medium">{value}</div>
          {record.cari_vdaire_no && (
            <div className="text-xs text-muted-foreground">
              VD No: {record.cari_vdaire_no}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'cari_vdaire_no',
      title: 'VD No',
      width: '130px',
      sortable: true,
      filterable: true,
      render: (value) => (
        <span className="font-mono text-sm">{value || '-'}</span>
      ),
    },
    {
      key: 'cari_temsilci_kodu',
      title: 'Temsilci',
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
      key: 'adr_il',
      title: 'İl',
      width: '100px',
      sortable: true,
      filterable: true,
      render: (value) => value ? (
        <Badge variant="secondary" className="text-xs">
          {value}
        </Badge>
      ) : '-',
    },
    {
      key: 'cari_doviz_cinsi',
      title: 'Para Birimi',
      width: '100px',
      align: 'center',
      sortable: true,
      filterable: true,
      render: (value) => {
        // Design agent onayı: Badge ile göster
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
      {/* Header - Design agent onayı */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Cariler</h1>
        <p className="text-muted-foreground mt-2">
          Cari verilerini görüntüleyin ve yönetin
        </p>
      </div>

      {/* Summary Cards - Design agent onayı: 4 summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="text-2xl font-bold">{summaryData.totalCustomers}</div>
            <p className="text-xs text-muted-foreground">Toplam Cari</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="text-2xl font-bold text-primary">{summaryData.uniqueCities}</div>
            <p className="text-xs text-muted-foreground">Farklı İl</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">{summaryData.uniqueReps}</div>
            <p className="text-xs text-muted-foreground">Aktif Temsilci</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center space-x-2">
              <div className="text-sm">
                <Badge variant="default" className="mr-1">TL {summaryData.tlCustomers}</Badge>
                <Badge variant="secondary" className="mr-1">USD {summaryData.usdCustomers}</Badge>
                <Badge variant="outline">EUR {summaryData.eurCustomers}</Badge>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">Para Birimi Dağılımı</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filtreler</CardTitle>
          <CardDescription>
            Cari verilerini filtrelemek için aşağıdaki seçenekleri kullanın
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
              <label className="text-sm font-medium">Cari Ünvan</label>
              <Input
                value={searchFilters.cari_unvan}
                onChange={(e) => handleSearchFilterChange('cari_unvan', e.target.value)}
                placeholder="Ünvan ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">VD No</label>
              <Input
                value={searchFilters.cari_vdaire_no}
                onChange={(e) => handleSearchFilterChange('cari_vdaire_no', e.target.value)}
                placeholder="VD numarası ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Temsilci Kodu</label>
              <Input
                value={searchFilters.cari_temsilci_kodu}
                onChange={(e) => handleSearchFilterChange('cari_temsilci_kodu', e.target.value)}
                placeholder="Temsilci ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">İl</label>
              <Input
                value={searchFilters.adr_il}
                onChange={(e) => handleSearchFilterChange('adr_il', e.target.value)}
                placeholder="İl ara..."
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Para Birimi</label>
              <Select 
                value={searchFilters.cari_doviz_cinsi} 
                onValueChange={(value) => handleSearchFilterChange('cari_doviz_cinsi', value)}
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
                {customers.length} toplam kayıt
              </Badge>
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

      {/* Data Table - Design agent onayı: Enhanced DataTable */}
      <DataTable
        title="Cari Listesi"
        data={customers}
        columns={columns}
        loading={loading}
        error={error}
        pagination={pagination}
        onPageChange={(page) => {
          setPagination(prev => ({ ...prev, page }));
          fetchCustomers({ page });
        }}
        onLimitChange={(limit) => {
          setPagination(prev => ({ ...prev, limit, page: 1 }));
          fetchCustomers({ limit, page: 1 });
        }}
        onRefresh={handleRefresh}
        onSync={handleSync}
        syncStatus="idle"
        searchable={false} // We have custom filters
        advancedFiltering={true}
        resizableColumns={true}
        stickyHeader={true}
        maxHeight="70vh"
        exportFormats={['excel', 'pdf', 'csv']}
        emptyStateMessage="Henüz müşteri verisi bulunamadı. Filtreleri kontrol edin."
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