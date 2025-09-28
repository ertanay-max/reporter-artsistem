'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Package, Users, TrendingUp, ShoppingCart, BarChart3, Database } from 'lucide-react';
import { StokTableContent } from './components/StokTableContent';
import { CarilerTableContent } from './components/CarilerTableContent';
import { SatislarTableContent } from './components/SatislarTableContent';
import { AlislarTableContent } from './components/AlislarTableContent';
import { EnvanterTableContent } from './components/EnvanterTableContent';

// Table definitions with icons and labels
const tables = [
  { 
    key: 'stoklar', 
    label: 'Stoklar', 
    icon: Package,
    component: StokTableContent,
    description: 'Stok kartları ve ürün bilgileri'
  },
  { 
    key: 'cariler', 
    label: 'Cariler', 
    icon: Users,
    component: CarilerTableContent,
    description: 'Müşteri ve tedarikçi bilgileri'
  },
  { 
    key: 'satislar', 
    label: 'Satışlar', 
    icon: TrendingUp,
    component: SatislarTableContent,
    description: 'Satış faturaları ve detayları'
  },
  { 
    key: 'alislar', 
    label: 'Alışlar', 
    icon: ShoppingCart,
    component: AlislarTableContent,
    description: 'Alış faturaları ve detayları'
  },
  { 
    key: 'envanter', 
    label: 'Envanter', 
    icon: BarChart3,
    component: EnvanterTableContent,
    description: 'Stok seviyeleri ve envanter analizi'
  }
];

export default function VeriTablolariPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [activeTable, setActiveTable] = useState('stoklar');

  // Handle URL parameter for table selection
  useEffect(() => {
    const tableParam = searchParams.get('table');
    if (tableParam && tables.some(table => table.key === tableParam)) {
      setActiveTable(tableParam);
    }
  }, [searchParams]);

  // Update URL when table changes
  const handleTableChange = (tableKey: string) => {
    setActiveTable(tableKey);
    const newUrl = `/veri-tablolari?table=${tableKey}`;
    router.push(newUrl, { scroll: false });
  };

  const activeTableConfig = tables.find(table => table.key === activeTable);
  const ActiveTableComponent = activeTableConfig?.component || StokTableContent;

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Database className="h-6 w-6" />
              Veri Tabloları
            </h1>
            <p className="text-muted-foreground">Sistem veri tablolarına erişim ve yönetim</p>
          </div>
        </div>

        {/* Main Content with Vertical Tabs */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left Sidebar - Vertical Table Selection */}
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
              <Database className="h-4 w-4" />
              Veri Tabloları
            </h3>
            <div className="space-y-2">
              {tables.map((table) => (
                <Button
                  key={table.key}
                  variant={activeTable === table.key ? "default" : "ghost"}
                  onClick={() => handleTableChange(table.key)}
                  className="w-full justify-start p-3 text-left"
                >
                  <div className="flex items-center gap-3 w-full">
                    <table.icon className="h-4 w-4 flex-shrink-0" />
                    <div className="font-medium text-sm">{table.label}</div>
                  </div>
                </Button>
              ))}
            </div>

            {/* Table Info */}
            <div className="mt-4 pt-4 border-t">
              <div className="text-xs text-muted-foreground">
                <p className="mb-2">
                  <strong>Aktif Tablo:</strong> {activeTableConfig?.label}
                </p>
                <p className="text-xs leading-relaxed">
                  {activeTableConfig?.description}
                </p>
              </div>
            </div>
          </Card>

          {/* Right Content Area - Table Data */}
          <Card className="p-4 lg:col-span-3">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                {activeTableConfig && <activeTableConfig.icon className="h-5 w-5" />}
                {activeTableConfig?.label}
              </h3>
              <Badge variant="secondary" className="text-xs">
                Veri Tablosu
              </Badge>
            </div>

            {/* Table Content */}
            <div className="space-y-4">
              <ActiveTableComponent />
            </div>
          </Card>
        </div>

        {/* Info Card */}
        <Card className="p-4 border-primary/20 bg-primary/5">
          <div className="flex items-start gap-3">
            <div className="bg-primary text-primary-foreground rounded-full p-1">
              <Database className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-semibold mb-1">Veri Tabloları Bilgileri</h4>
              <p className="text-xs text-muted-foreground mb-2">
                Sistem veritabanındaki ana tabloların verilerine buradan erişebilirsiniz.
              </p>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>• Tüm tablolar gerçek zamanlı veriler içerir</li>
                <li>• Arama ve filtreleme özellikleri mevcuttur</li>
                <li>• Excel formatında dışa aktarım yapabilirsiniz</li>
                <li>• Sayfa boyutu ve navigasyon ayarları özelleştirilebilir</li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}