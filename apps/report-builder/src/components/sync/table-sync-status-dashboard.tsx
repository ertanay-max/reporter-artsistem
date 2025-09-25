'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Progress } from '@/components/ui/progress';
import { 
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Database,
  Timer,
  Activity,
  Calendar,
  TrendingUp,
  TrendingDown,
  Minus,
  Package,
  Users,
  ShoppingCart,
  ArrowUpDown,
  BarChart3,
  Play
} from 'lucide-react';

interface TableSyncStatus {
  tableName: string;
  displayName: string;
  description: string;
  syncType: string;
  status: 'SUCCESS' | 'FAILED' | 'STALE' | 'NEVER_SYNCED' | 'CRITICAL_FAILURE';
  lastSuccess: boolean;
  consecutiveFailures: number;
  lastSuccessfulSync: string | null;
  lastSyncAttempt: string | null;
  secondsSinceLastSync: number | null;
  syncDuration: number;
  currentRecordCount: number;
  lastSyncRecordCount: number;
  recordCountDelta: number;
  lastError: string | null;
  priority: number;
  dateRange?: string;
  isSyncing?: boolean;
  syncProgress?: number;
  syncStage?: string;
}

interface SummaryStats {
  totalTables: number;
  successfulTables: number;
  failedTables: number;
  neverSyncedTables: number;
  averageSyncDuration: number;
  oldestSuccessfulSync: string | null;
  isRunningSync: boolean;
}

interface TableSyncStatusResponse {
  success: boolean;
  data: {
    tables: TableSyncStatus[];
    summary: SummaryStats;
    timestamp: string;
  };
}

interface TableSyncStatusDashboardProps {
  onManualSync?: () => void;
}

export const TableSyncStatusDashboard = ({ onManualSync }: TableSyncStatusDashboardProps = {}) => {
  const [data, setData] = useState<TableSyncStatusResponse['data'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  useEffect(() => {
    loadTableSyncStatus();
    
    // Auto-refresh every 30 seconds
    const interval = setInterval(loadTableSyncStatus, 30000);
    
    return () => clearInterval(interval);
  }, []);

  const loadTableSyncStatus = async () => {
    try {
      setError(null);
      
      const response = await fetch('/api/tables/sync-status');
      const result = await response.json();
      
      if (result.success) {
        setData(result.data);
        setLastUpdate(new Date());
      } else {
        setError(result.message || 'Tablo sync durumu alınamadı');
      }
    } catch (err) {
      console.error('Table sync status error:', err);
      setError('Sunucu bağlantısı başarısız');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (table: TableSyncStatus) => {
    switch (table.status) {
      case 'SUCCESS':
        return (
          <Badge variant="default" className="bg-primary/10 text-primary border-primary/30 dark:bg-primary/20 dark:text-primary-foreground dark:border-primary/50">
            <CheckCircle className="h-3 w-3 mr-1" />
            Başarılı
          </Badge>
        );
      case 'FAILED':
        return (
          <Badge variant="destructive">
            <XCircle className="h-3 w-3 mr-1" />
            Başarısız
          </Badge>
        );
      case 'CRITICAL_FAILURE':
        return (
          <Badge variant="destructive" className="bg-destructive text-destructive-foreground">
            <AlertTriangle className="h-3 w-3 mr-1" />
            Kritik Hata
          </Badge>
        );
      case 'STALE':
        return (
          <Badge variant="secondary" className="bg-secondary/20 text-secondary-foreground border-secondary/30 dark:bg-secondary/10 dark:text-secondary-foreground dark:border-secondary/50">
            <Clock className="h-3 w-3 mr-1" />
            Eski
          </Badge>
        );
      case 'NEVER_SYNCED':
        return (
          <Badge variant="outline">
            <Minus className="h-3 w-3 mr-1" />
            Sync Yok
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            <Clock className="h-3 w-3 mr-1" />
            Bilinmiyor
          </Badge>
        );
    }
  };

  const getTableIcon = (tableName: string) => {
    const iconMap: Record<string, React.ComponentType<any>> = {
      'raw_stoklar': Package,
      'raw_cariler': Users,
      'raw_satislar': ShoppingCart,
      'raw_alislar': ArrowUpDown,
      'raw_envanter': BarChart3,
    };
    
    const IconComponent = iconMap[tableName] || Database;
    return <IconComponent className="h-4 w-4" />;
  };

  const formatDuration = (milliseconds: number): string => {
    if (milliseconds < 1000) return `${milliseconds}ms`;
    
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    
    if (minutes > 0) {
      return `${minutes}dk ${seconds % 60}sn`;
    } else {
      return `${seconds}sn`;
    }
  };

  const formatTimeSince = (seconds: number | null): string => {
    if (!seconds) return 'Hiçbir zaman';
    
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days} gün önce`;
    if (hours > 0) return `${hours} saat önce`;
    if (minutes > 0) return `${minutes} dakika önce`;
    return 'Az önce';
  };

  const getRecordCountTrend = (delta: number) => {
    if (delta > 0) return <TrendingUp className="h-3 w-3 text-primary" />;
    if (delta < 0) return <TrendingDown className="h-3 w-3 text-destructive" />;
    return <Minus className="h-3 w-3 text-muted-foreground" />;
  };

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center">
          <RefreshCw className="h-5 w-5 animate-spin mr-2" />
          <span>Tablo sync durumu yükleniyor...</span>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6 border-destructive/30 bg-destructive/5">
        <div className="flex items-center gap-2 text-destructive mb-4">
          <XCircle className="h-4 w-4" />
          <span className="font-medium">Hata:</span>
          <span>{error}</span>
        </div>
        <Button variant="outline" onClick={loadTableSyncStatus} size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Tekrar Dene
        </Button>
      </Card>
    );
  }

  if (!data) return null;

  const { tables, summary } = data;

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Tablo Sync Durumu Özeti
                {summary.isRunningSync && (
                  <Badge variant="secondary" className="ml-2">
                    <Activity className="h-3 w-3 mr-1 animate-pulse" />
                    Sync Çalışıyor
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                {tables.length} tablo izleniyor • Son güncelleme: {lastUpdate.toLocaleTimeString('tr-TR')}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={loadTableSyncStatus}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Yenile
              </Button>
              
              {onManualSync && (
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button 
                        onClick={onManualSync} 
                        disabled={summary.isRunningSync}
                        variant="default"
                        size="sm"
                      >
                        <Play className="h-4 w-4 mr-2" />
                        Tümünü Senkronize Et
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Tüm tabloları senkronize et (Yaklaşık 15-30 dakika)</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="text-center p-3 bg-primary/5 rounded-lg border border-primary/20">
              <div className="text-2xl font-bold text-primary">{summary.successfulTables}</div>
              <div className="text-sm text-primary/80">Başarılı</div>
            </div>
            <div className="text-center p-3 bg-destructive/5 rounded-lg border border-destructive/20">
              <div className="text-2xl font-bold text-destructive">{summary.failedTables}</div>
              <div className="text-sm text-destructive/80">Başarısız</div>
            </div>
            <div className="text-center p-3 bg-muted rounded-lg border border-border">
              <div className="text-2xl font-bold text-foreground">{summary.neverSyncedTables}</div>
              <div className="text-sm text-muted-foreground">Hiç Sync Olmamış</div>
            </div>
            <div className="text-center p-3 bg-accent/5 rounded-lg border border-accent/20">
              <div className="text-2xl font-bold text-accent-foreground">
                {formatDuration(summary.averageSyncDuration)}
              </div>
              <div className="text-sm text-accent-foreground/80">Ortalama Süre</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tables.map((table) => (
          <Card 
            key={table.tableName} 
            className={`transition-all hover:shadow-md ${
              table.isSyncing ? 'border-primary/50 bg-primary/5 shadow-md' :
              table.status === 'CRITICAL_FAILURE' ? 'border-destructive/30 bg-destructive/5' :
              table.status === 'FAILED' ? 'border-destructive/20 bg-destructive/10' :
              table.status === 'SUCCESS' ? 'border-primary/30 bg-primary/5' :
              'border-border'
            }`}
          >
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  {getTableIcon(table.tableName)}
                  {table.displayName}
                </CardTitle>
                {getStatusBadge(table)}
              </div>
              <CardDescription className="text-xs">
                {table.description} • {table.syncType === 'FULL_REPLACE' ? 'Tam Yenileme' : 'Tarih Bazlı'}
              </CardDescription>
              
              {/* Progress Bar for Active Sync */}
              {table.isSyncing && (
                <div className="space-y-2 mt-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {table.syncStage === 'FETCHING_DATA' ? 'Veriler alınıyor...' :
                       table.syncStage === 'PROCESSING_TABLE' ? 'İşleniyor...' :
                       table.syncStage === 'COMPLETING' ? 'Tamamlanıyor...' :
                       'Hazırlanıyor...'}
                    </span>
                    <span className="font-medium text-primary">
                      {table.syncProgress || 0}%
                    </span>
                  </div>
                  <Progress 
                    value={table.syncProgress || 0} 
                    className="h-2"
                  />
                </div>
              )}
            </CardHeader>

            <CardContent className="space-y-3">
              {/* Timing Info */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3 text-accent-foreground" />
                  <span className="text-muted-foreground">Son Sync:</span>
                </div>
                <div className="font-medium text-right">
                  {formatTimeSince(table.secondsSinceLastSync)}
                </div>

                {table.syncDuration > 0 && (
                  <>
                    <div className="flex items-center gap-1">
                      <Timer className="h-3 w-3 text-secondary-foreground" />
                      <span className="text-muted-foreground">Süre:</span>
                    </div>
                    <div className="font-medium text-right">
                      {formatDuration(table.syncDuration)}
                    </div>
                  </>
                )}
              </div>

              <Separator />

              {/* Record Count Info */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Mevcut Kayıt:</span>
                  <div className="flex items-center gap-1">
                    <span className="font-medium">{table.currentRecordCount.toLocaleString('tr-TR')}</span>
                    {getRecordCountTrend(table.recordCountDelta)}
                  </div>
                </div>
                
                {table.lastSyncRecordCount > 0 && table.recordCountDelta !== 0 && (
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Son Sync:</span>
                    <span>
                      {table.lastSyncRecordCount.toLocaleString('tr-TR')} 
                      {table.recordCountDelta > 0 && ` (+${table.recordCountDelta.toLocaleString('tr-TR')})`}
                      {table.recordCountDelta < 0 && ` (${table.recordCountDelta.toLocaleString('tr-TR')})`}
                    </span>
                  </div>
                )}
              </div>

              {/* Failure Info */}
              {table.consecutiveFailures > 0 && (
                <>
                  <Separator />
                  <div className="text-sm">
                    <div className="flex items-center gap-1 text-destructive">
                      <AlertTriangle className="h-3 w-3" />
                      <span>{table.consecutiveFailures} ardışık hata</span>
                    </div>
                    {table.lastError && (
                      <div className="text-xs text-muted-foreground mt-1 p-2 bg-destructive/5 rounded border-l-2 border-destructive/20">
                        {table.lastError.substring(0, 100)}...
                      </div>
                    )}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};