/**
 * Sync Services Tab - Vertical table layout for ayarlar page
 * Replaces card-based design with table-based UI matching ayarlar style
 */

'use client';

import React, { useState, useEffect } from 'react';
import { useSync } from '@/hooks/useSync';
import { useBoundaryStatus } from '@/hooks/useBoundaryStatus';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  RefreshCw,
  Database,
  Clock,
  Shield,
  AlertTriangle,
  CheckCircle2,
  Info,
  TrendingUp,
  Activity,
  HardDrive,
  Calendar,
  PlayCircle
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';

interface TableSyncInfo {
  name: string;
  displayName: string;
  description: string;
  type: 'regular' | 'permanent';
  icon: React.ElementType;
}

const TABLE_INFO: TableSyncInfo[] = [
  {
    name: 'stoklar',
    displayName: 'Stoklar',
    description: 'Ürün ana verileri',
    type: 'regular',
    icon: Database
  },
  {
    name: 'cariler',
    displayName: 'Cariler',
    description: 'Müşteri ve tedarikçi bilgileri',
    type: 'regular',
    icon: Database
  },
  {
    name: 'envanter',
    displayName: 'Envanter',
    description: 'Stok miktarları ve lokasyonlar',
    type: 'regular',
    icon: Database
  },
  {
    name: 'satislar',
    displayName: 'Satışlar',
    description: 'Satış hareketleri (90-gün)',
    type: 'permanent',
    icon: TrendingUp
  },
  {
    name: 'alislar',
    displayName: 'Alışlar',
    description: 'Alış hareketleri (90-gün)',
    type: 'permanent',
    icon: TrendingUp
  }
];

export default function SyncServicesTab() {
  const {
    syncStatus,
    tableStatuses,
    isLoading,
    isPolling,
    lastUpdate,
    error,
    clearError,
    refreshStatus,
    syncTable,
  } = useSync({
    pollingInterval: 180000, // 3 minutes
    enableAutoPolling: true,
    onError: (error) => {
      console.error('Sync error:', error);
    }
  });

  const { boundaryStatus } = useBoundaryStatus();
  const [syncingTable, setSyncingTable] = useState<string | null>(null);

  // Handle individual table sync
  const handleTableSync = async (tableName: string) => {
    if (syncingTable) return;
    
    setSyncingTable(tableName);
    try {
      const beginDate = ['satislar', 'alislar'].includes(tableName) && boundaryStatus
        ? boundaryStatus.syncWindow.startDate
        : undefined;
      
      const result = await syncTable(tableName, beginDate);
      
      if (!result.success) {
        console.error(`Sync failed for ${tableName}:`, result.error);
      }
    } finally {
      setSyncingTable(null);
    }
  };

  // Get status for a specific table
  const getTableStatus = (tableName: string) => {
    const status = tableStatuses.find(t => t.tableName === tableName);
    if (!status) {
      return {
        recordCount: 0,
        lastUpdated: null,
        tableSize: '0 B',
        status: 'idle' as const,
        progress: undefined
      };
    }
    return status;
  };

  // Format date for display
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'Hiç güncellenmedi';
    
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffHours = diffMs / (1000 * 60 * 60);
      
      if (diffHours < 24) {
        return formatDistanceToNow(date, { addSuffix: true, locale: tr });
      }
      
      return date.toLocaleDateString('tr-TR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return 'Geçersiz tarih';
    }
  };

  // Get status badge variant
  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'syncing':
        return { variant: 'default' as const, text: 'Senkronize ediliyor' };
      case 'completed':
        return { variant: 'secondary' as const, text: 'Tamamlandı' };
      case 'error':
        return { variant: 'destructive' as const, text: 'Hata' };
      default:
        return { variant: 'outline' as const, text: 'Hazır' };
    }
  };

  // Calculate total stats
  const totalRecords = tableStatuses.reduce((sum, table) => sum + table.recordCount, 0);
  const syncingCount = tableStatuses.filter(t => t.status === 'syncing').length;

  return (
    <div className="space-y-6">
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="flex items-center justify-between">
            <span>{error}</span>
            <button 
              onClick={clearError}
              className="text-sm underline hover:no-underline ml-4"
            >
              Kapat
            </button>
          </AlertDescription>
        </Alert>
      )}

      {/* Status Header */}
      <Card className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <Activity className={`h-4 w-4 ${isPolling ? 'text-green-500' : 'text-yellow-500'}`} />
              <span className="text-sm font-medium">
                {isPolling ? 'Canlı İzleme Aktif' : 'İzleme Duraklatıldı'}
              </span>
            </div>

            {lastUpdate && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Clock className="h-4 w-4" />
                <span>Son kontrol: {formatDate(lastUpdate.toISOString())}</span>
              </div>
            )}

            <Separator orientation="vertical" className="h-4" />

            <div className="flex items-center gap-4 text-sm">
              <Badge variant="outline">
                {totalRecords.toLocaleString('tr-TR')} toplam kayıt
              </Badge>
              {syncingCount > 0 && (
                <Badge variant="default">
                  {syncingCount} tablo senkronize ediliyor
                </Badge>
              )}
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={refreshStatus}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Yenile
          </Button>
        </div>
      </Card>

      {/* 90-Day Rule Info */}
      {boundaryStatus && (
        <Card className="p-4 border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-950/20">
          <div className="flex items-start gap-3">
            <Shield className="h-5 w-5 text-yellow-600 mt-0.5" />
            <div className="flex-1">
              <h4 className="text-sm font-semibold mb-1">90-Günlük Kural Aktif</h4>
              <p className="text-xs text-muted-foreground mb-2">
                Kalıcı tablolar için sadece son 90 günlük veriler senkronize edilir.
              </p>
              <div className="grid grid-cols-3 gap-4 text-xs">
                <div>
                  <span className="text-muted-foreground">Kalıcı veri sınırı:</span>
                  <div className="font-medium">
                    {new Date(boundaryStatus.permanentDataCutoff).toLocaleDateString('tr-TR')}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">Korunan kayıt:</span>
                  <div className="font-medium">
                    {boundaryStatus.protectedRecords.toLocaleString('tr-TR')}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">Sync penceresi:</span>
                  <div className="font-medium">Son 90 gün</div>
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Main Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Tablo Senkronizasyonu
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[200px]">Tablo</TableHead>
                <TableHead>Açıklama</TableHead>
                <TableHead className="text-center">Tip</TableHead>
                <TableHead className="text-right">Kayıt Sayısı</TableHead>
                <TableHead className="text-right">Boyut</TableHead>
                <TableHead className="text-center">Durum</TableHead>
                <TableHead>Son Güncelleme</TableHead>
                <TableHead className="text-center">İşlemler</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {TABLE_INFO.map((table) => {
                const status = getTableStatus(table.name);
                const statusBadge = getStatusBadge(status.status);
                const isSyncing = status.status === 'syncing' || syncingTable === table.name;
                const Icon = table.icon;
                
                return (
                  <TableRow key={table.name}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        {table.displayName}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {table.description}
                    </TableCell>
                    <TableCell className="text-center">
                      {table.type === 'regular' ? (
                        <Badge variant="secondary" className="text-xs">
                          Normal
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          90-Gün
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">
                      {status.recordCount.toLocaleString('tr-TR')}
                    </TableCell>
                    <TableCell className="text-right text-sm">
                      {status.tableSize}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={statusBadge.variant}>
                        {statusBadge.text}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(status.lastUpdated)}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        {isSyncing && status.progress ? (
                          <div className="flex items-center gap-2 min-w-[100px]">
                            <Progress value={status.progress.percentage} className="h-2 flex-1" />
                            <span className="text-xs text-muted-foreground">
                              {status.progress.percentage}%
                            </span>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant={status.status === 'error' ? 'destructive' : 'outline'}
                            onClick={() => handleTableSync(table.name)}
                            disabled={isSyncing || syncingTable !== null}
                          >
                            {isSyncing ? (
                              <>
                                <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                                İşleniyor
                              </>
                            ) : (
                              <>
                                <PlayCircle className="h-3 w-3 mr-1" />
                                Senkronize Et
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Information Footer */}
      <Card className="p-4 border-primary/20 bg-primary/5">
        <div className="flex items-start gap-3">
          <Info className="h-4 w-4 text-primary mt-0.5" />
          <div className="flex-1 space-y-2 text-sm">
            <div className="font-semibold">Senkronizasyon Bilgileri</div>
            <div className="grid grid-cols-2 gap-4 text-xs text-muted-foreground">
              <div>
                <CheckCircle2 className="h-3 w-3 inline mr-1 text-green-600" />
                <strong>Normal Tablolar:</strong> Tüm veriler yenilenir
              </div>
              <div>
                <Shield className="h-3 w-3 inline mr-1 text-yellow-600" />
                <strong>90-Gün Tabloları:</strong> Sadece son 90 gün güncellenir
              </div>
              <div>
                <Clock className="h-3 w-3 inline mr-1 text-blue-600" />
                <strong>Otomatik İzleme:</strong> 3 dakikada bir kontrol
              </div>
              <div>
                <Activity className="h-3 w-3 inline mr-1 text-purple-600" />
                <strong>Gerçek Zamanlı:</strong> Anlık ilerleme takibi
              </div>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}