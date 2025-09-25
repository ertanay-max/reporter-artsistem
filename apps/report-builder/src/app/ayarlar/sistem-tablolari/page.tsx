'use client';

import React, { useState, useEffect } from 'react';
import { MainLayout } from '@/components/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  RefreshCw,
  Database,
  Settings,
  History,
  FileText,
  BarChart3,
  Shield,
  Clock,
  AlertCircle
} from 'lucide-react';

interface SystemTable {
  table_name: string;
  description: string;
  record_count: number;
  last_updated: string | null;
  table_size: string;
  category: 'sync' | 'metadata' | 'logs' | 'system';
}

export default function SistemTablolariPage() {
  const [tables, setTables] = useState<SystemTable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  useEffect(() => {
    loadSystemTables();
  }, []);

  const loadSystemTables = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/tables/system-tables');
      const result = await response.json();
      
      if (result.success) {
        setTables(result.data.tables || []);
        setLastUpdate(new Date());
      } else {
        setError(result.message || 'Sistem tabloları alınamadı');
      }
    } catch (err) {
      console.error('System tables error:', err);
      setError('Sunucu bağlantısı başarısız');
    } finally {
      setLoading(false);
    }
  };

  const getCategoryIcon = (category: string) => {
    const iconMap: Record<string, React.ComponentType<any>> = {
      'sync': RefreshCw,
      'metadata': Database,
      'logs': History,
      'system': Settings,
    };
    
    const IconComponent = iconMap[category] || FileText;
    return <IconComponent className="h-4 w-4" />;
  };

  const getCategoryName = (category: string) => {
    const categoryMap: Record<string, string> = {
      'sync': 'Sync Tabloları',
      'metadata': 'Metadata Tabloları',
      'logs': 'Log Tabloları',
      'system': 'Sistem Tabloları',
    };
    
    return categoryMap[category] || 'Diğer';
  };

  const getCategoryColor = (category: string) => {
    const colorMap: Record<string, string> = {
      'sync': 'bg-primary/10 border-primary/30 text-primary',
      'metadata': 'bg-accent/10 border-accent/30 text-accent-foreground',
      'logs': 'bg-secondary/20 border-secondary/30 text-secondary-foreground',
      'system': 'bg-muted border-border text-muted-foreground',
    };
    
    return colorMap[category] || 'bg-muted border-border text-muted-foreground';
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="flex items-center gap-3">
            <RefreshCw className="h-5 w-5 animate-spin" />
            <span>Sistem tabloları yükleniyor...</span>
          </div>
        </div>
      </MainLayout>
    );
  }

  if (error) {
    return (
      <MainLayout>
        <Card className="p-6 border-destructive/30 bg-destructive/5">
          <div className="flex items-center gap-2 text-destructive mb-4">
            <AlertCircle className="h-4 w-4" />
            <span className="font-medium">Hata:</span>
            <span>{error}</span>
          </div>
          <Button variant="outline" onClick={loadSystemTables} size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Tekrar Dene
          </Button>
        </Card>
      </MainLayout>
    );
  }

  const categorizedTables = tables.reduce((acc, table) => {
    const category = table.category;
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(table);
    return acc;
  }, {} as Record<string, SystemTable[]>);

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Settings className="h-6 w-6" />
              Sistem Tabloları
            </h1>
            <p className="text-muted-foreground">
              Veritabanı sistem tabloları ve metadata yönetimi
            </p>
          </div>
          
          <Button variant="outline" onClick={loadSystemTables} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Yenile
          </Button>
        </div>

        {/* Summary Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              Sistem Tabloları Özeti
            </CardTitle>
            <CardDescription>
              {tables.length} sistem tablosu • Son güncelleme: {lastUpdate.toLocaleTimeString('tr-TR')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.keys(categorizedTables).map((category) => (
                <div key={category} className={`text-center p-3 rounded-lg border ${getCategoryColor(category)}`}>
                  <div className="text-2xl font-bold">
                    {categorizedTables[category].length}
                  </div>
                  <div className="text-sm">
                    {getCategoryName(category)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Tables by Category */}
        {Object.keys(categorizedTables).map((category) => (
          <div key={category} className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              {getCategoryIcon(category)}
              {getCategoryName(category)}
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {categorizedTables[category].map((table) => (
                <Card key={table.table_name} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      {getCategoryIcon(category)}
                      <code className="text-sm">{table.table_name}</code>
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {table.description}
                    </CardDescription>
                  </CardHeader>
                  
                  <CardContent className="space-y-3">
                    <Separator />
                    
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="flex items-center gap-1">
                        <BarChart3 className="h-3 w-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Kayıt:</span>
                      </div>
                      <div className="font-medium text-right">
                        {table.record_count.toLocaleString('tr-TR')}
                      </div>
                      
                      <div className="flex items-center gap-1">
                        <Shield className="h-3 w-3 text-muted-foreground" />
                        <span className="text-muted-foreground">Boyut:</span>
                      </div>
                      <div className="font-medium text-right">
                        {table.table_size}
                      </div>
                      
                      {table.last_updated && (
                        <>
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-muted-foreground" />
                            <span className="text-muted-foreground">Güncelleme:</span>
                          </div>
                          <div className="font-medium text-right text-xs">
                            {new Date(table.last_updated).toLocaleDateString('tr-TR')}
                          </div>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))}
        
        {tables.length === 0 && (
          <Card className="p-8 text-center">
            <Database className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">Sistem Tablosu Bulunamadı</h3>
            <p className="text-muted-foreground">
              Henüz herhangi bir sistem tablosu keşfedilmedi.
            </p>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}