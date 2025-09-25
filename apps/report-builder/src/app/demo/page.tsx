'use client';

import React, { useState, useEffect } from 'react';
import { MainLayout } from '@/components/navigation';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  FileText,
  Settings,
  Users,
  BarChart3,
  Database,
  Bell,
  Home,
  Search,
  Star,
  Bookmark,
  Mail,
  Calendar,
  Activity,
  Layers,
  Monitor,
  Smartphone,
  Tablet,
  Loader2,
  CheckSquare,
  Square,
  Filter,
  Download,
  Eye,
  X
} from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function DemoPage() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">UI Component Demo</h1>
          <p className="text-muted-foreground">
            Comprehensive showcase of shadcn/ui Tabs component variations with TweakCN Twitter theme
          </p>
        </div>

        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full grid-cols-5 lg:w-auto lg:grid-cols-10">
            <TabsTrigger value="basic">Basic</TabsTrigger>
            <TabsTrigger value="scrollable">Scrollable</TabsTrigger>
            <TabsTrigger value="icons">Icons</TabsTrigger>
            <TabsTrigger value="nested">Nested</TabsTrigger>
            <TabsTrigger value="async">Async</TabsTrigger>
            <TabsTrigger value="vertical">Vertical</TabsTrigger>
            <TabsTrigger value="badge">Badge</TabsTrigger>
            <TabsTrigger value="disabled">Disabled</TabsTrigger>
            <TabsTrigger value="custom">Custom</TabsTrigger>
            <TabsTrigger value="responsive">Responsive</TabsTrigger>
          </TabsList>

          {/* Basic Tabs */}
          <TabsContent value="basic" className="space-y-4">
            <BasicTabsDemo />
          </TabsContent>

          {/* Scrollable Tabs */}
          <TabsContent value="scrollable" className="space-y-4">
            <ScrollableTabsDemo />
          </TabsContent>

          {/* Icon Tabs */}
          <TabsContent value="icons" className="space-y-4">
            <IconTabsDemo />
          </TabsContent>

          {/* Nested Tabs */}
          <TabsContent value="nested" className="space-y-4">
            <NestedTabsDemo />
          </TabsContent>

          {/* Async Tabs */}
          <TabsContent value="async" className="space-y-4">
            <AsyncTabsDemo />
          </TabsContent>

          {/* Vertical Tabs */}
          <TabsContent value="vertical" className="space-y-4">
            <VerticalTabsDemo />
          </TabsContent>

          {/* Badge Tabs */}
          <TabsContent value="badge" className="space-y-4">
            <BadgeTabsDemo />
          </TabsContent>

          {/* Disabled Tabs */}
          <TabsContent value="disabled" className="space-y-4">
            <DisabledTabsDemo />
          </TabsContent>

          {/* Custom Styled */}
          <TabsContent value="custom" className="space-y-4">
            <CustomStyledTabsDemo />
          </TabsContent>

          {/* Responsive Tabs */}
          <TabsContent value="responsive" className="space-y-4">
            <ResponsiveTabsDemo />
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}

// Basic Tabs Demo Component
function BasicTabsDemo() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Basic Tabs</CardTitle>
        <CardDescription>Simple horizontal tabs with text content</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Genel Bakış</TabsTrigger>
            <TabsTrigger value="analytics">Analitik</TabsTrigger>
            <TabsTrigger value="reports">Raporlar</TabsTrigger>
            <TabsTrigger value="settings">Ayarlar</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="mt-4">
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold mb-2">Genel Bakış</h3>
              <p className="text-muted-foreground">
                Bu bölümde sistemin genel durumunu ve önemli metrikleri görebilirsiniz. 
                Günlük aktif kullanıcı sayısı, toplam işlem hacmi ve sistem performans göstergeleri burada yer alır.
              </p>
            </div>
          </TabsContent>
          <TabsContent value="analytics" className="mt-4">
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold mb-2">Analitik Veriler</h3>
              <p className="text-muted-foreground">
                Detaylı analitik raporlar ve trend analizleri. Kullanıcı davranışları, 
                satış trendleri ve performans metrikleri ile işinizi daha iyi anlayın.
              </p>
            </div>
          </TabsContent>
          <TabsContent value="reports" className="mt-4">
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold mb-2">Raporlar</h3>
              <p className="text-muted-foreground">
                Özelleştirilebilir raporlar ve veri dışa aktarma seçenekleri. 
                Excel, PDF ve CSV formatlarında raporlarınızı oluşturun.
              </p>
            </div>
          </TabsContent>
          <TabsContent value="settings" className="mt-4">
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold mb-2">Sistem Ayarları</h3>
              <p className="text-muted-foreground">
                Sistem konfigürasyonu ve kişiselleştirme seçenekleri. 
                Kullanıcı tercihlerinizi ve sistem davranışlarını ayarlayın.
              </p>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`<Tabs defaultValue="overview" className="w-full">
  <TabsList className="grid w-full grid-cols-4">
    <TabsTrigger value="overview">Genel Bakış</TabsTrigger>
    <TabsTrigger value="analytics">Analitik</TabsTrigger>
    <TabsTrigger value="reports">Raporlar</TabsTrigger>
    <TabsTrigger value="settings">Ayarlar</TabsTrigger>
  </TabsList>
  <TabsContent value="overview">...</TabsContent>
</Tabs>`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Scrollable Tabs Demo Component
function ScrollableTabsDemo() {
  const longTabList = [
    'Dashboard', 'Müşteriler', 'Ürünler', 'Siparişler', 'Raporlar', 
    'Analitik', 'Pazarlama', 'Satışlar', 'Envanter', 'Finans',
    'İnsan Kaynakları', 'Destek', 'Ayarlar', 'Güvenlik', 'Yedekleme'
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Scrollable Tabs</CardTitle>
        <CardDescription>Horizontal overflow with scroll behavior for many tabs</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="Dashboard" className="w-full">
          <div className="overflow-x-auto">
            <TabsList className="inline-flex w-max space-x-1">
              {longTabList.map((tab) => (
                <TabsTrigger key={tab} value={tab} className="whitespace-nowrap">
                  {tab}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {longTabList.map((tab) => (
            <TabsContent key={tab} value={tab} className="mt-4">
              <div className="rounded-lg border p-4">
                <h3 className="font-semibold mb-2">{tab} Modülü</h3>
                <p className="text-muted-foreground">
                  {tab} ile ilgili işlemlerinizi bu bölümde gerçekleştirebilirsiniz. 
                  Bu modül özellikle {tab.toLowerCase()} yönetimi için tasarlanmıştır.
                </p>
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`<div className="overflow-x-auto">
  <TabsList className="inline-flex w-max space-x-1">
    {tabs.map((tab) => (
      <TabsTrigger key={tab} value={tab} className="whitespace-nowrap">
        {tab}
      </TabsTrigger>
    ))}
  </TabsList>
</div>`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Icon Tabs Demo Component
function IconTabsDemo() {
  const iconTabs = [
    { value: 'home', icon: Home, label: 'Ana Sayfa' },
    { value: 'users', icon: Users, label: 'Kullanıcılar' },
    { value: 'analytics', icon: BarChart3, label: 'Analitik' },
    { value: 'database', icon: Database, label: 'Veri Tabanı' },
    { value: 'settings', icon: Settings, label: 'Ayarlar' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Icon Tabs</CardTitle>
        <CardDescription>Tabs with Lucide icons for better visual hierarchy</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="home" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            {iconTabs.map(({ value, icon: Icon, label }) => (
              <TabsTrigger key={value} value={value} className="flex items-center gap-2">
                <Icon className="h-4 w-4" />
                <span className="hidden sm:inline">{label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          {iconTabs.map(({ value, label }) => (
            <TabsContent key={value} value={value} className="mt-4">
              <div className="rounded-lg border p-4">
                <h3 className="font-semibold mb-2">{label}</h3>
                <p className="text-muted-foreground">
                  {label} bölümünde sistem yönetimi ve konfigürasyon işlemlerinizi gerçekleştirebilirsiniz.
                  Bu bölüm {label.toLowerCase()} ile ilgili tüm özellikler ve ayarları içerir.
                </p>
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`<TabsTrigger value="home" className="flex items-center gap-2">
  <Home className="h-4 w-4" />
  <span className="hidden sm:inline">Ana Sayfa</span>
</TabsTrigger>`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Nested Tabs Demo Component  
function NestedTabsDemo() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Nested Tabs</CardTitle>
        <CardDescription>Tab within tab structure for complex layouts</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="reports" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="reports">Raporlar</TabsTrigger>
            <TabsTrigger value="analytics">Analiz</TabsTrigger>
            <TabsTrigger value="export">Dışa Aktarma</TabsTrigger>
          </TabsList>
          
          <TabsContent value="reports" className="mt-4">
            <Tabs defaultValue="sales" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="sales">Satış</TabsTrigger>
                <TabsTrigger value="inventory">Envanter</TabsTrigger>
                <TabsTrigger value="customers">Müşteriler</TabsTrigger>
                <TabsTrigger value="finance">Finans</TabsTrigger>
              </TabsList>
              <TabsContent value="sales" className="mt-4">
                <div className="rounded-lg border p-4">
                  <h4 className="font-semibold mb-2">Satış Raporları</h4>
                  <p className="text-muted-foreground">Günlük, haftalık ve aylık satış trendleri.</p>
                </div>
              </TabsContent>
              <TabsContent value="inventory" className="mt-4">
                <div className="rounded-lg border p-4">
                  <h4 className="font-semibold mb-2">Envanter Raporları</h4>
                  <p className="text-muted-foreground">Stok durumu ve envanter hareketleri.</p>
                </div>
              </TabsContent>
              <TabsContent value="customers" className="mt-4">
                <div className="rounded-lg border p-4">
                  <h4 className="font-semibold mb-2">Müşteri Raporları</h4>
                  <p className="text-muted-foreground">Müşteri analizi ve segmentasyon.</p>
                </div>
              </TabsContent>
              <TabsContent value="finance" className="mt-4">
                <div className="rounded-lg border p-4">
                  <h4 className="font-semibold mb-2">Finansal Raporlar</h4>
                  <p className="text-muted-foreground">Gelir, gider ve karlılık analizleri.</p>
                </div>
              </TabsContent>
            </Tabs>
          </TabsContent>
          
          <TabsContent value="analytics" className="mt-4">
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold mb-2">İleri Seviye Analiz</h3>
              <p className="text-muted-foreground">
                Gelişmiş analitik araçlar ve tahmin modelleri ile işinizi daha iyi anlayın.
              </p>
            </div>
          </TabsContent>
          
          <TabsContent value="export" className="mt-4">
            <div className="rounded-lg border p-4">
              <h3 className="font-semibold mb-2">Veri Dışa Aktarma</h3>
              <p className="text-muted-foreground">
                Raporlarınızı Excel, PDF veya CSV formatında dışa aktarın.
              </p>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`<Tabs defaultValue="reports">
  <TabsList>
    <TabsTrigger value="reports">Raporlar</TabsTrigger>
  </TabsList>
  <TabsContent value="reports">
    <Tabs defaultValue="sales">
      <TabsList>
        <TabsTrigger value="sales">Satış</TabsTrigger>
      </TabsList>
      <TabsContent value="sales">...</TabsContent>
    </Tabs>
  </TabsContent>
</Tabs>`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Async Tabs Demo Component
function AsyncTabsDemo() {
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({});
  const [loadedData, setLoadedData] = useState<Record<string, any>>({});

  const asyncTabs = [
    { value: 'data1', label: 'Cari Listesi' },
    { value: 'data2', label: 'Stok Raporu' },
    { value: 'data3', label: 'Satış Analizi' },
  ];

  const simulateAsyncLoad = async (tabValue: string) => {
    setLoadingStates(prev => ({ ...prev, [tabValue]: true }));
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const mockData = {
      data1: { count: 1247, items: ['Müşteri A', 'Müşteri B', 'Müşteri C'] },
      data2: { count: 523, items: ['Ürün X', 'Ürün Y', 'Ürün Z'] },
      data3: { count: 89, items: ['Ocak: ₺15.420', 'Şubat: ₺18.650', 'Mart: ₺22.110'] },
    };

    setLoadedData(prev => ({ ...prev, [tabValue]: mockData[tabValue as keyof typeof mockData] }));
    setLoadingStates(prev => ({ ...prev, [tabValue]: false }));
  };

  const handleTabChange = (value: string) => {
    if (!loadedData[value] && !loadingStates[value]) {
      simulateAsyncLoad(value);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Async Tabs</CardTitle>
        <CardDescription>Tabs with loading states and asynchronous content loading</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="data1" onValueChange={handleTabChange} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            {asyncTabs.map(({ value, label }) => (
              <TabsTrigger key={value} value={value} className="flex items-center gap-2">
                {loadingStates[value] && <Loader2 className="h-3 w-3 animate-spin" />}
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
          
          {asyncTabs.map(({ value, label }) => (
            <TabsContent key={value} value={value} className="mt-4">
              <div className="rounded-lg border p-4">
                {loadingStates[value] ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin mr-2" />
                    <span className="text-muted-foreground">Yükleniyor...</span>
                  </div>
                ) : loadedData[value] ? (
                  <div>
                    <h4 className="font-semibold mb-2">{label}</h4>
                    <p className="text-muted-foreground mb-3">
                      Toplam {loadedData[value].count} kayıt bulundu.
                    </p>
                    <ul className="space-y-1">
                      {loadedData[value].items.map((item: string, index: number) => (
                        <li key={index} className="text-sm">• {item}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">Veri yüklemek için bu sekmeyi seçin.</p>
                  </div>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`const [loadingStates, setLoadingStates] = useState({});
const handleTabChange = (value) => {
  if (!loadedData[value] && !loadingStates[value]) {
    simulateAsyncLoad(value);
  }
};

<Tabs onValueChange={handleTabChange}>
  <TabsTrigger value="data1" className="flex items-center gap-2">
    {loadingStates['data1'] && <Loader2 className="h-3 w-3 animate-spin" />}
    Cari Listesi
  </TabsTrigger>
</Tabs>`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Field selection state interface
interface FieldSelectionState {
  satislar: string[];
  alislar: string[];
  envanter: string[];
}

interface FieldCategory {
  name: string;
  fields: string[];
  description: string;
}

// Vertical Tabs Report System Component
function VerticalTabsDemo() {
  const [recordCounts, setRecordCounts] = useState<Record<string, { count: number; formatted: string }>>({});
  const [loadingCounts, setLoadingCounts] = useState<Record<string, boolean>>({});
  const [countErrors, setCountErrors] = useState<Record<string, string>>({});
  const [selectedFields, setSelectedFields] = useState<FieldSelectionState>({
    satislar: [],
    alislar: [],
    envanter: []
  });
  const [searchTerms, setSearchTerms] = useState<Record<string, string>>({});

  const reportTabs = [
    {
      value: 'satislar',
      icon: BarChart3,
      label: 'Satışlar',
      endpoint: '/api/data/satislar',
      categories: [
        {
          name: 'Belge Bilgileri',
          description: 'Fatura ve belge ile ilgili temel bilgiler',
          fields: ['seri', 'fatNo', 'tarih', 'yil', 'ay', 'gun', 'vade']
        },
        {
          name: 'Müşteri Bilgileri', 
          description: 'Cari ve satış temsilcisi bilgileri',
          fields: ['carI_KODU', 'carI_UNVANI', 'satici', 'temsilci']
        },
        {
          name: 'Ürün Bilgileri',
          description: 'Stok ve kategori bilgileri',
          fields: ['stoK_KODU', 'stoK_ADI', 'marka', 'temelKat', 'kat1', 'kat2', 'kat3', 'kat4', 'kat5']
        },
        {
          name: 'Mali Bilgiler',
          description: 'Fiyat, tutar ve kar bilgileri',
          fields: ['miktar', 'doviz', 'alis', 'satis', 'usD_ALIS', 'usD_SATIS', 'satiS_TUTAR', 'b_KAR', 'toplaM_KAR']
        }
      ]
    },
    {
      value: 'alislar',
      icon: Database, 
      label: 'Alışlar',
      endpoint: '/api/data/alislar',
      categories: [
        {
          name: 'Belge Bilgileri',
          description: 'Alış belgesi ve dönem bilgileri',
          fields: ['db', 'donem', 'yil', 'ay', 'tarih', 'seri', 'sira', 'fT_SERI', 'fT_SIRA', 'eF_NO']
        },
        {
          name: 'Tedarikçi Bilgileri',
          description: 'Cari kod ve ünvan bilgileri',
          fields: ['carI_KOD', 'carI_ADI']
        },
        {
          name: 'Ürün Bilgileri',
          description: 'Stok ve kategori bilgileri',
          fields: ['stoK_KOD', 'stoK_ADI', 'temeL_KATEGORI', 'kaT1', 'kaT2', 'kaT3', 'marka']
        },
        {
          name: 'Mali Bilgiler',
          description: 'Alış fiyat ve tutar bilgileri', 
          fields: ['miktar', 'aliş', 'aL_TUTAR', 'aL_DOVIZ']
        }
      ]
    },
    {
      value: 'envanter',
      icon: Layers,
      label: 'Envanter',
      endpoint: '/api/data/envanter', 
      categories: [
        {
          name: 'Ürün Bilgileri',
          description: 'Stok kodu, adı ve kategori bilgileri',
          fields: ['stok_kodu', 'stok_adi', 'kat1', 'kat2', 'kat3', 'marka']
        },
        {
          name: 'Yönetim Bilgileri',
          description: 'Sorumlu ve eldeki miktar bilgileri',
          fields: ['urun_sorumlusu', 'eldeki_miktar']
        },
        {
          name: 'Maliyet Bilgileri',
          description: 'Envanter değeri ve maliyet bilgileri',
          fields: ['usd_maliyet', 'envanter', 'envanter_360']
        },
        {
          name: 'Geçmiş Bilgileri',
          description: 'Son alış tarihi ve fiyat bilgileri',
          fields: ['son_alistan_gecen_gun', 'son_alis_tarihi', 'son_alis_fiyat', 'son_alis_cari_kodu']
        }
      ]
    }
  ];

  // Format number function
  const formatCount = (count: number): string => {
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    } else if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  };

  // Fetch record count for a specific endpoint
  const fetchRecordCount = async (tabValue: string, endpoint: string) => {
    if (recordCounts[tabValue] || loadingCounts[tabValue]) {
      return; // Already loaded or loading
    }

    setLoadingCounts(prev => ({ ...prev, [tabValue]: true }));
    setCountErrors(prev => ({ ...prev, [tabValue]: '' }));

    try {
      const response = await fetch(`${endpoint}?limit=1`);
      const data = await response.json();
      
      if (data.success && data.data?.pagination?.totalRecords) {
        const count = data.data.pagination.totalRecords;
        const formatted = formatCount(count);
        setRecordCounts(prev => ({ 
          ...prev, 
          [tabValue]: { count, formatted } 
        }));
      } else {
        throw new Error('Invalid response format');
      }
    } catch (error) {
      console.error(`Failed to fetch count for ${tabValue}:`, error);
      setCountErrors(prev => ({ 
        ...prev, 
        [tabValue]: 'Sayı yüklenemedi' 
      }));
    } finally {
      setLoadingCounts(prev => ({ ...prev, [tabValue]: false }));
    }
  };

  // Get all fields for a tab
  const getAllFields = (tabValue: string): string[] => {
    const tab = reportTabs.find(t => t.value === tabValue);
    return tab ? tab.categories.flatMap(cat => cat.fields) : [];
  };

  // Get filtered fields based on search term
  const getFilteredFields = (tabValue: string, searchTerm: string = ''): string[] => {
    const allFields = getAllFields(tabValue);
    if (!searchTerm.trim()) return allFields;
    return allFields.filter(field => 
      field.toLowerCase().includes(searchTerm.toLowerCase())
    );
  };

  // Toggle field selection
  const toggleFieldSelection = (tabValue: string, field: string) => {
    setSelectedFields(prev => ({
      ...prev,
      [tabValue]: prev[tabValue as keyof FieldSelectionState].includes(field)
        ? prev[tabValue as keyof FieldSelectionState].filter(f => f !== field)
        : [...prev[tabValue as keyof FieldSelectionState], field]
    }));
  };

  // Toggle category selection
  const toggleCategorySelection = (tabValue: string, categoryFields: string[]) => {
    const currentSelected = selectedFields[tabValue as keyof FieldSelectionState];
    const allSelected = categoryFields.every(field => currentSelected.includes(field));
    
    setSelectedFields(prev => ({
      ...prev,
      [tabValue]: allSelected 
        ? prev[tabValue as keyof FieldSelectionState].filter(f => !categoryFields.includes(f))
        : [...new Set([...prev[tabValue as keyof FieldSelectionState], ...categoryFields])]
    }));
  };

  // Select all fields for a tab
  const selectAllFields = (tabValue: string) => {
    setSelectedFields(prev => ({
      ...prev,
      [tabValue]: getAllFields(tabValue)
    }));
  };

  // Deselect all fields for a tab
  const deselectAllFields = (tabValue: string) => {
    setSelectedFields(prev => ({
      ...prev,
      [tabValue]: []
    }));
  };

  // Update search term
  const updateSearchTerm = (tabValue: string, term: string) => {
    setSearchTerms(prev => ({
      ...prev,
      [tabValue]: term
    }));
  };

  // Load all counts on component mount
  useEffect(() => {
    reportTabs.forEach(tab => {
      fetchRecordCount(tab.value, tab.endpoint);
    });
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>İnteraktif Alan Seçimi Rapor Sistemi</CardTitle>
        <CardDescription>
          Kategorize edilmiş alanlar ile özelleştirilebilir rapor oluşturma sistemi. 
          Alan bazlı filtreleme, arama ve gerçek zamanlı önizleme desteği.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="satislar" orientation="vertical" className="w-full">
          <div className="flex gap-4">
            <TabsList className="flex flex-col h-fit w-64">
              {reportTabs.map(({ value, icon: Icon, label }) => {
                const currentSelected = selectedFields[value as keyof FieldSelectionState];
                const totalFields = getAllFields(value).length;
                
                return (
                  <TabsTrigger 
                    key={value} 
                    value={value} 
                    className="w-full justify-between gap-3 h-12 px-4"
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <div className="flex flex-col items-start">
                        <span className="font-medium">{label}</span>
                        {currentSelected.length > 0 && (
                          <span className="text-xs text-muted-foreground">
                            {currentSelected.length}/{totalFields} seçildi
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <div className="flex items-center">
                        {loadingCounts[value] ? (
                          <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                        ) : countErrors[value] ? (
                          <span className="text-xs text-destructive">Error</span>
                        ) : recordCounts[value] ? (
                          <Badge variant="secondary" className="h-6 min-w-12 text-xs font-semibold">
                            {recordCounts[value].formatted}+
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="h-6 min-w-12 text-xs">
                            --
                          </Badge>
                        )}
                      </div>
                      {currentSelected.length > 0 && (
                        <Badge variant="default" className="h-5 min-w-8 text-xs">
                          {currentSelected.length}
                        </Badge>
                      )}
                    </div>
                  </TabsTrigger>
                );
              })}
            </TabsList>
            
            <div className="flex-1">
              {reportTabs.map(({ value, label, categories }) => {
                const allFields = getAllFields(value);
                const currentSelected = selectedFields[value as keyof FieldSelectionState];
                const searchTerm = searchTerms[value] || '';
                const filteredFields = getFilteredFields(value, searchTerm);
                
                return (
                  <TabsContent key={value} value={value} className="mt-0">
                    <div className="rounded-lg border p-6">
                      {/* Header Section */}
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h4 className="font-semibold text-lg">{label} Raporu</h4>
                          <p className="text-muted-foreground mt-1">
                            {recordCounts[value] ? 
                              `Toplam ${recordCounts[value].count.toLocaleString('tr-TR')} kayıt mevcut` : 
                              'Kayıt sayısı yükleniyor...'
                            }
                          </p>
                        </div>
                        {recordCounts[value] && (
                          <Badge variant="outline" className="h-8 px-3 text-sm">
                            {recordCounts[value].formatted}+ kayıt
                          </Badge>
                        )}
                      </div>

                      {/* Selection Summary */}
                      <div className="bg-muted/30 rounded-lg p-4 mb-6">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className="flex items-center gap-2">
                                <CheckSquare className="h-4 w-4 text-primary" />
                                <span className="font-medium">Seçilen Alanlar:</span>
                                <Badge variant="secondary">{currentSelected.length}/{allFields.length}</Badge>
                              </div>
                              {currentSelected.length > 0 && (
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  onClick={() => deselectAllFields(value)}
                                  className="h-7 px-2"
                                >
                                  <X className="h-3 w-3 mr-1" />
                                  Temizle
                                </Button>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => selectAllFields(value)}
                                className="h-7"
                              >
                                Tümünü Seç
                              </Button>
                              <Button 
                                variant="default" 
                                size="sm"
                                disabled={currentSelected.length === 0}
                                className="h-7"
                              >
                                <Download className="h-3 w-3 mr-1" />
                                Rapor Oluştur
                              </Button>
                            </div>
                          </div>
                          
                          {/* Progress Bar */}
                          <div className="space-y-1">
                            <div className="flex justify-between text-xs text-muted-foreground">
                              <span>Seçim İlerlemesi</span>
                              <span>{Math.round((currentSelected.length / allFields.length) * 100)}%</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                              <div 
                                className="bg-primary h-2 rounded-full transition-all duration-500"
                                style={{ width: `${(currentSelected.length / allFields.length) * 100}%` }}
                              ></div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Search and Filter */}
                      <div className="mb-6">
                        <div className="flex items-center gap-3">
                          <div className="relative flex-1 max-w-md">
                            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input 
                              placeholder="Alan ara..."
                              value={searchTerm}
                              onChange={(e) => updateSearchTerm(value, e.target.value)}
                              className="pl-10"
                            />
                          </div>
                          {searchTerm && (
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => updateSearchTerm(value, '')}
                              className="h-9 px-3"
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Field Categories */}
                      <div className="space-y-6">
                        {categories.map((category) => {
                          const categoryFields = searchTerm ? 
                            category.fields.filter(field => filteredFields.includes(field)) : 
                            category.fields;
                          
                          if (categoryFields.length === 0) return null;
                          
                          const selectedInCategory = categoryFields.filter(field => currentSelected.includes(field));
                          const allCategorySelected = categoryFields.length > 0 && selectedInCategory.length === categoryFields.length;
                          const someCategorySelected = selectedInCategory.length > 0 && selectedInCategory.length < categoryFields.length;
                          
                          return (
                            <div key={category.name} className="space-y-3">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <Checkbox 
                                    checked={allCategorySelected}
                                    ref={(el) => {
                                      if (el && el.firstElementChild) {
                                        (el.firstElementChild as HTMLInputElement).indeterminate = someCategorySelected;
                                      }
                                    }}
                                    onCheckedChange={() => toggleCategorySelection(value, categoryFields)}
                                  />
                                  <div>
                                    <h5 className="font-medium text-sm">{category.name}</h5>
                                    <p className="text-xs text-muted-foreground">{category.description}</p>
                                  </div>
                                </div>
                                <Badge variant="outline" className="text-xs">
                                  {selectedInCategory.length}/{categoryFields.length}
                                </Badge>
                              </div>
                              
                              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 ml-7">
                                {categoryFields.map((field) => {
                                  const isSelected = currentSelected.includes(field);
                                  return (
                                    <div 
                                      key={field}
                                      onClick={() => toggleFieldSelection(value, field)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          toggleFieldSelection(value, field);
                                        }
                                      }}
                                      tabIndex={0}
                                      role="checkbox"
                                      aria-checked={isSelected}
                                      className={cn(
                                        "flex items-center gap-2 p-2 rounded cursor-pointer transition-all duration-200",
                                        "border hover:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/50",
                                        "hover:shadow-sm",
                                        isSelected 
                                          ? "bg-primary/10 border-primary/50 text-primary shadow-sm transform scale-[1.02]" 
                                          : "bg-background hover:bg-muted/50 hover:scale-[1.01]"
                                      )}
                                    >
                                      <Checkbox 
                                        checked={isSelected}
                                        onCheckedChange={() => toggleFieldSelection(value, field)}
                                      />
                                      <span className="text-sm font-mono flex-1">{field}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Selected Fields Preview */}
                      {currentSelected.length > 0 && (
                        <div className="mt-6 pt-6 border-t">
                          <div className="flex items-center gap-2 mb-3">
                            <Eye className="h-4 w-4 text-primary" />
                            <h5 className="font-medium text-sm">Seçilen Alanlar Önizlemesi</h5>
                            <Badge variant="secondary" className="text-xs">{currentSelected.length} alan</Badge>
                          </div>
                          <div className="bg-muted/30 rounded p-3 max-h-32 overflow-auto">
                            <div className="flex flex-wrap gap-1">
                              {currentSelected.map((field, index) => (
                                <Badge 
                                  key={field} 
                                  variant="outline" 
                                  className="text-xs font-mono cursor-pointer hover:bg-primary/10 hover:border-primary/50 transition-colors"
                                  onClick={() => toggleFieldSelection(value, field)}
                                  title={`${field} alanını kaldır`}
                                >
                                  {field}
                                  <X className="h-3 w-3 ml-1 opacity-50 hover:opacity-100" />
                                </Badge>
                              ))}
                            </div>
                          </div>
                          <p className="text-xs text-muted-foreground mt-2">
                            Bu alanlar raporda tablo başlığı olarak kullanılacak.
                            Tahmini satır sayısı: {recordCounts[value]?.formatted || '--'}
                          </p>
                        </div>
                      )}

                      {/* No fields selected state */}
                      {currentSelected.length === 0 && (
                        <div className="mt-6 pt-6 border-t text-center">
                          <div className="text-muted-foreground">
                            <Square className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">Rapor oluşturmak için alanları seçin</p>
                            <p className="text-xs mt-1">Yukarıdaki kategorilerden istediğiniz alanları işaretleyin</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </TabsContent>
                );
              })}
            </div>
          </div>
        </Tabs>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Temel Özellikler:</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <h5 className="font-medium">İnteraktif Alan Seçimi</h5>
              <ul className="space-y-1 text-xs text-muted-foreground">
                <li>✓ Kategori bazlı alan organizasyonu</li>
                <li>✓ Tekli ve toplu alan seçimi</li>
                <li>✓ Gerçek zamanlı seçim önizlemesi</li>
                <li>✓ Arama ve filtreleme desteği</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h5 className="font-medium">Kullanıcı Deneyimi</h5>
              <ul className="space-y-1 text-xs text-muted-foreground">
                <li>✓ Klavye navigasyonu (Enter, Space)</li>
                <li>✓ Görsel animasyonlar ve geçişler</li>
                <li>✓ Seçim durumu göstergeleri</li>
                <li>✓ Erişilebilirlik desteği (ARIA)</li>
              </ul>
            </div>
          </div>
          <div className="mt-4">
            <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`// Field selection state management
interface FieldSelectionState {
  satislar: string[];
  alislar: string[];
  envanter: string[];
}

// Interactive field selection with categories
const toggleFieldSelection = (tabValue: string, field: string) => {
  setSelectedFields(prev => ({
    ...prev,
    [tabValue]: prev[tabValue].includes(field)
      ? prev[tabValue].filter(f => f !== field)
      : [...prev[tabValue], field]
  }));
};`}
            </pre>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// Badge Tabs Demo Component
function BadgeTabsDemo() {
  const badgeTabs = [
    { value: 'messages', label: 'Mesajlar', count: 12 },
    { value: 'notifications', label: 'Bildirimler', count: 5 },
    { value: 'tasks', label: 'Görevler', count: 23 },
    { value: 'reviews', label: 'İncelemeler', count: 0 },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Badge Tabs</CardTitle>
        <CardDescription>Tabs with notification badges and counts</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="messages" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            {badgeTabs.map(({ value, label, count }) => (
              <TabsTrigger key={value} value={value} className="flex items-center gap-2">
                {label}
                {count > 0 && (
                  <Badge variant={count > 10 ? "destructive" : "default"} className="ml-1 h-5 min-w-5 text-xs">
                    {count > 99 ? '99+' : count}
                  </Badge>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
          
          {badgeTabs.map(({ value, label, count }) => (
            <TabsContent key={value} value={value} className="mt-4">
              <div className="rounded-lg border p-4">
                <div className="flex items-center gap-2 mb-2">
                  <h4 className="font-semibold">{label}</h4>
                  {count > 0 && (
                    <Badge variant="outline">{count} adet</Badge>
                  )}
                </div>
                <p className="text-muted-foreground mb-4">
                  {count > 0 
                    ? `Toplam ${count} adet ${label.toLowerCase()} bulunuyor.`
                    : `Henüz hiç ${label.toLowerCase()} bulunmuyor.`
                  }
                </p>
                {value === 'messages' && count > 0 && (
                  <div className="space-y-2">
                    {Array.from({ length: Math.min(count, 3) }, (_, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 bg-muted rounded text-sm">
                        <div className="w-2 h-2 bg-primary rounded-full"></div>
                        <span>Yeni mesaj #{i + 1}</span>
                      </div>
                    ))}
                    {count > 3 && (
                      <p className="text-xs text-muted-foreground">
                        ve {count - 3} adet daha...
                      </p>
                    )}
                  </div>
                )}
              </div>
            </TabsContent>
          ))}
        </Tabs>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`<TabsTrigger value="messages" className="flex items-center gap-2">
  Mesajlar
  {count > 0 && (
    <Badge variant={count > 10 ? "destructive" : "default"}>
      {count > 99 ? '99+' : count}
    </Badge>
  )}
</TabsTrigger>`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Disabled Tabs Demo Component
function DisabledTabsDemo() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Disabled Tabs</CardTitle>
        <CardDescription>Tabs with disabled states and conditional access</CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="basic">Temel</TabsTrigger>
            <TabsTrigger value="premium">Premium</TabsTrigger>
            <TabsTrigger value="advanced" disabled>
              İleri Seviye
            </TabsTrigger>
            <TabsTrigger value="enterprise" disabled>
              Kurumsal
            </TabsTrigger>
            <TabsTrigger value="developer" disabled>
              Geliştirici
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="basic" className="mt-4">
            <div className="rounded-lg border p-4">
              <h4 className="font-semibold mb-2">Temel Paket</h4>
              <p className="text-muted-foreground mb-3">
                Başlangıç seviyesindeki kullanıcılar için temel özellikler.
              </p>
              <div className="space-y-1 text-sm">
                <div>✓ 10 kullanıcıya kadar</div>
                <div>✓ Temel raporlama</div>
                <div>✓ Email desteği</div>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="premium" className="mt-4">
            <div className="rounded-lg border p-4">
              <h4 className="font-semibold mb-2">Premium Paket</h4>
              <p className="text-muted-foreground mb-3">
                Gelişmiş özellikler ve öncelikli destek.
              </p>
              <div className="space-y-1 text-sm">
                <div>✓ 50 kullanıcıya kadar</div>
                <div>✓ Gelişmiş raporlama</div>
                <div>✓ Telefon desteği</div>
                <div>✓ API erişimi</div>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="advanced" className="mt-4">
            <div className="rounded-lg border p-4 opacity-50">
              <h4 className="font-semibold mb-2">İleri Seviye Paket</h4>
              <p className="text-muted-foreground">
                Bu paket henüz aktif değil. Yakında kullanıma açılacak.
              </p>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
          <p className="font-medium text-yellow-800 mb-1">Bilgi:</p>
          <p className="text-yellow-700">
            Devre dışı bırakılmış sekmeler kullanıcının yetki düzeyine, abonelik planına 
            veya sistem durumuna göre otomatik olarak belirlenir.
          </p>
        </div>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`<TabsTrigger value="advanced" disabled>
  İleri Seviye
</TabsTrigger>

// Koşullu devre dışı bırakma
<TabsTrigger 
  value="enterprise" 
  disabled={!user.hasEnterpriseAccess}
>
  Kurumsal
</TabsTrigger>`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Custom Styled Tabs Demo Component
function CustomStyledTabsDemo() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Custom Styled Tabs</CardTitle>
        <CardDescription>Advanced styling with TweakCN Twitter theme colors and custom designs</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Gradient Style */}
        <div>
          <h5 className="font-medium mb-3">Gradient Style</h5>
          <Tabs defaultValue="home" className="w-full">
            <TabsList className="bg-gradient-to-r from-primary/10 to-accent/10 p-1">
              <TabsTrigger 
                value="home" 
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/80 data-[state=active]:text-primary-foreground"
              >
                Ana Sayfa
              </TabsTrigger>
              <TabsTrigger 
                value="profile" 
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/80 data-[state=active]:text-primary-foreground"
              >
                Profil
              </TabsTrigger>
              <TabsTrigger 
                value="settings" 
                className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/80 data-[state=active]:text-primary-foreground"
              >
                Ayarlar
              </TabsTrigger>
            </TabsList>
            <TabsContent value="home" className="mt-4">
              <div className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-lg p-4 border">
                <p className="text-muted-foreground">Gradient tema ile güzel bir görünüm.</p>
              </div>
            </TabsContent>
            <TabsContent value="profile" className="mt-4">
              <div className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-lg p-4 border">
                <p className="text-muted-foreground">Profil bilgilerinizi yönetin.</p>
              </div>
            </TabsContent>
            <TabsContent value="settings" className="mt-4">
              <div className="bg-gradient-to-br from-primary/5 to-accent/5 rounded-lg p-4 border">
                <p className="text-muted-foreground">Sistem ayarlarını düzenleyin.</p>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Rounded Pill Style */}
        <div>
          <h5 className="font-medium mb-3">Rounded Pill Style</h5>
          <Tabs defaultValue="dashboard" className="w-full">
            <TabsList className="bg-muted/50 h-12 p-1 rounded-full">
              <TabsTrigger 
                value="dashboard" 
                className="rounded-full px-6 data-[state=active]:bg-background data-[state=active]:shadow-md"
              >
                Dashboard
              </TabsTrigger>
              <TabsTrigger 
                value="analytics" 
                className="rounded-full px-6 data-[state=active]:bg-background data-[state=active]:shadow-md"
              >
                Analitik
              </TabsTrigger>
              <TabsTrigger 
                value="reports" 
                className="rounded-full px-6 data-[state=active]:bg-background data-[state=active]:shadow-md"
              >
                Raporlar
              </TabsTrigger>
            </TabsList>
            <TabsContent value="dashboard" className="mt-4">
              <div className="rounded-2xl border p-4">
                <p className="text-muted-foreground">Modern pill tarzı sekmeler.</p>
              </div>
            </TabsContent>
            <TabsContent value="analytics" className="mt-4">
              <div className="rounded-2xl border p-4">
                <p className="text-muted-foreground">Analitik verilerinizi inceleyin.</p>
              </div>
            </TabsContent>
            <TabsContent value="reports" className="mt-4">
              <div className="rounded-2xl border p-4">
                <p className="text-muted-foreground">Raporlarınızı oluşturun.</p>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Underline Style */}
        <div>
          <h5 className="font-medium mb-3">Underline Style</h5>
          <Tabs defaultValue="overview" className="w-full">
            <TabsList className="bg-transparent border-b h-auto p-0 justify-start">
              <TabsTrigger 
                value="overview" 
                className="bg-transparent border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent rounded-none px-4 py-2"
              >
                Genel Bakış
              </TabsTrigger>
              <TabsTrigger 
                value="details" 
                className="bg-transparent border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent rounded-none px-4 py-2"
              >
                Detaylar
              </TabsTrigger>
              <TabsTrigger 
                value="history" 
                className="bg-transparent border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent rounded-none px-4 py-2"
              >
                Geçmiş
              </TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="mt-4">
              <div className="border-l-4 border-primary pl-4">
                <p className="text-muted-foreground">Alt çizgi stili ile minimalist görünüm.</p>
              </div>
            </TabsContent>
            <TabsContent value="details" className="mt-4">
              <div className="border-l-4 border-primary pl-4">
                <p className="text-muted-foreground">Detaylı bilgilere buradan ulaşın.</p>
              </div>
            </TabsContent>
            <TabsContent value="history" className="mt-4">
              <div className="border-l-4 border-primary pl-4">
                <p className="text-muted-foreground">Geçmiş kayıtları görüntüleyin.</p>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`// Gradient Style
<TabsTrigger className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-primary/80" />

// Pill Style
<TabsList className="bg-muted/50 h-12 p-1 rounded-full">
  <TabsTrigger className="rounded-full px-6 data-[state=active]:bg-background data-[state=active]:shadow-md" />

// Underline Style
<TabsTrigger className="bg-transparent border-b-2 border-transparent data-[state=active]:border-primary" />`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}

// Responsive Tabs Demo Component
function ResponsiveTabsDemo() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Responsive Tabs</CardTitle>
        <CardDescription>Mobile, tablet, and desktop responsive variations</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Mobile First Design */}
        <div>
          <h5 className="font-medium mb-3">Mobile First Design</h5>
          <Tabs defaultValue="mobile" className="w-full">
            <TabsList className="grid w-full grid-cols-1 sm:grid-cols-3">
              <TabsTrigger value="mobile" className="flex items-center gap-2">
                <Smartphone className="h-4 w-4" />
                <span className="hidden sm:inline">Mobile</span>
              </TabsTrigger>
              <TabsTrigger value="tablet" className="flex items-center gap-2">
                <Tablet className="h-4 w-4" />
                <span className="hidden sm:inline">Tablet</span>
              </TabsTrigger>
              <TabsTrigger value="desktop" className="flex items-center gap-2">
                <Monitor className="h-4 w-4" />
                <span className="hidden sm:inline">Desktop</span>
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="mobile" className="mt-4">
              <div className="rounded-lg border p-4">
                <h4 className="font-semibold mb-2">Mobile Görünüm</h4>
                <div className="space-y-3">
                  <div className="bg-muted p-3 rounded text-sm">
                    <p className="font-medium">📱 Mobil Özellikler:</p>
                    <ul className="mt-2 space-y-1 text-xs">
                      <li>• Dokunmatik optimize edilmiş kontroller</li>
                      <li>• Büyük dokunma alanları</li>
                      <li>• Basit navigasyon</li>
                      <li>• Hızlı yükleme</li>
                    </ul>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-primary/10 p-2 rounded">Hızlı Erişim</div>
                    <div className="bg-accent/10 p-2 rounded">Favoriler</div>
                  </div>
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="tablet" className="mt-4">
              <div className="rounded-lg border p-4">
                <h4 className="font-semibold mb-2">Tablet Görünüm</h4>
                <div className="space-y-3">
                  <div className="bg-muted p-3 rounded text-sm">
                    <p className="font-medium">📱 Tablet Özellikler:</p>
                    <ul className="mt-2 space-y-1 text-xs">
                      <li>• Orta boyut ekran optimizasyonu</li>
                      <li>• Split-view desteği</li>
                      <li>• Gelişmiş navigasyon</li>
                      <li>• Multi-tasking desteği</li>
                    </ul>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-primary/10 p-2 rounded">Panel 1</div>
                    <div className="bg-accent/10 p-2 rounded">Panel 2</div>
                    <div className="bg-muted p-2 rounded">Panel 3</div>
                  </div>
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="desktop" className="mt-4">
              <div className="rounded-lg border p-4">
                <h4 className="font-semibold mb-2">Desktop Görünüm</h4>
                <div className="space-y-3">
                  <div className="bg-muted p-3 rounded text-sm">
                    <p className="font-medium">🖥️ Desktop Özellikler:</p>
                    <ul className="mt-2 space-y-1 text-xs">
                      <li>• Geniş ekran optimizasyonu</li>
                      <li>• Klavye kısayolları</li>
                      <li>• Detaylı kontroller</li>
                      <li>• Çoklu pencere desteği</li>
                    </ul>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div className="bg-primary/10 p-2 rounded">Modül 1</div>
                    <div className="bg-accent/10 p-2 rounded">Modül 2</div>
                    <div className="bg-muted p-2 rounded">Modül 3</div>
                    <div className="bg-secondary/10 p-2 rounded">Modül 4</div>
                  </div>
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Adaptive Layout */}
        <div>
          <h5 className="font-medium mb-3">Adaptive Layout</h5>
          <p className="text-sm text-muted-foreground mb-3">
            Bu sekme düzeni farklı ekran boyutlarında otomatik olarak uyum sağlar:
          </p>
          <div className="grid gap-3">
            <div className="flex items-center gap-2 text-sm">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <span>Mobile (&lt; 640px): 1 sütun, yığın düzeni</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
              <span>Tablet (640px - 1024px): 2 sütun düzeni</span>
            </div>
            <div className="flex items-center gap-2 text-sm">
              <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
              <span>Desktop (&gt; 1024px): 3+ sütun, genişletilmiş düzen</span>
            </div>
          </div>
        </div>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Kod Örneği:</h4>
          <pre className="text-xs bg-background p-3 rounded border overflow-x-auto">
{`// Responsive Grid Layout
<TabsList className="grid w-full grid-cols-1 sm:grid-cols-3">

// Responsive Icon + Text
<TabsTrigger className="flex items-center gap-2">
  <Smartphone className="h-4 w-4" />
  <span className="hidden sm:inline">Mobile</span>
</TabsTrigger>

// Responsive Content Layout
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">`}
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}