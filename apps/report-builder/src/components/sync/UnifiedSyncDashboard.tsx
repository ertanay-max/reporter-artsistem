'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Calendar, 
  Database, 
  Activity, 
  BarChart3,
  RefreshCw,
  AlertTriangle,
  CheckCircle,
  TrendingUp
} from 'lucide-react';

// Import the quarterly components
import { QuarterlyMigrationPanel } from './quarterly/QuarterlyMigrationPanel';
import { QuarterlyProgressTracker } from './quarterly/QuarterlyProgressTracker';

// Import existing components
import { DataAvailabilityTimeline } from '../admin/sync/DataAvailabilityTimeline';
import { EmptyDataReport } from '../admin/sync/EmptyDataReport';

// Import hooks
import { useQuarterlySync } from '@/hooks/useQuarterlySync';
import { useTableSync } from '@/hooks/useTableSync';

export default function UnifiedSyncDashboard() {
  const [syncMode, setSyncMode] = useState<'quarterly' | 'standard' | 'reports'>('quarterly');
  
  // Hooks
  const quarterlySync = useQuarterlySync();
  const standardSync = useTableSync();

  // Helper functions
  const getQuarterlyStatusColor = () => {
    switch (quarterlySync.progress.status) {
      case 'completed': return 'bg-primary/20 text-primary';
      case 'running': return 'bg-primary/10 text-primary';
      case 'paused': return 'bg-accent text-accent-foreground';
      case 'failed': return 'bg-destructive/10 text-destructive';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStandardSyncStatus = () => {
    if (standardSync.loading) return { label: 'Yükleniyor...', color: 'bg-muted text-muted-foreground' };
    if (standardSync.summary?.isRunningSync) return { label: 'Aktif', color: 'bg-primary/10 text-primary' };
    return { label: 'Hazır', color: 'bg-primary/20 text-primary' };
  };

  const standardSyncStatus = getStandardSyncStatus();

  return (
    <div className="space-y-6 p-6">
      {/* Header Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Sync Yönetim Merkezi</h1>
            <p className="text-muted-foreground">
              Çeyreklik migrasyon ve standart sync işlemlerini yönetin
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => {
              quarterlySync.loadProgress();
              standardSync.handleRefresh();
            }}
            disabled={quarterlySync.loading || standardSync.refreshing}
          >
            <RefreshCw className={`w-4 h-4 mr-2 ${quarterlySync.loading || standardSync.refreshing ? 'animate-spin' : ''}`} />
            Yenile
          </Button>
        </div>

        {/* Quick Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <Calendar className="w-8 h-8 text-primary" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div className="text-2xl font-bold">
                    {quarterlySync.progress.completedQuarters}/144
                  </div>
                  <Badge className={getQuarterlyStatusColor()}>
                    {quarterlySync.progress.status === 'running' && <RefreshCw className="w-3 h-3 mr-1 animate-spin" />}
                    {quarterlySync.progress.status === 'completed' && <CheckCircle className="w-3 h-3 mr-1" />}
                    {quarterlySync.progress.status === 'failed' && <AlertTriangle className="w-3 h-3 mr-1" />}
                    {quarterlySync.progress.status === 'idle' && 'Hazır'}
                    {quarterlySync.progress.status === 'running' && 'İşleniyor'}
                    {quarterlySync.progress.status === 'paused' && 'Duraklatıldı'}
                    {quarterlySync.progress.status === 'completed' && 'Tamamlandı'}
                    {quarterlySync.progress.status === 'failed' && 'Başarısız'}
                  </Badge>
                </div>
                <div className="text-sm text-muted-foreground">Çeyrek Migrasyonu</div>
                {quarterlySync.progress.status === 'running' && quarterlySync.progress.currentQuarter && (
                  <div className="text-xs text-primary mt-1">
                    İşleniyor: {quarterlySync.progress.currentQuarter}
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-3">
              <Database className="w-8 h-8 text-primary" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div className="text-2xl font-bold">
                    {standardSync.summary?.successfulTables || 0}/
                    {standardSync.summary?.totalTables || 0}
                  </div>
                  <Badge className={standardSyncStatus.color}>
                    {standardSyncStatus.label}
                  </Badge>
                </div>
                <div className="text-sm text-muted-foreground">Standart Tablolar</div>
                {standardSync.syncingTable && (
                  <div className="text-xs text-primary mt-1">
                    İşleniyor: {standardSync.syncingTable}
                  </div>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-3">
              <Activity className="w-8 h-8 text-accent-foreground" />
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div className="text-2xl font-bold">
                    {quarterlySync.progress.processingSpeed > 0 
                      ? `${quarterlySync.progress.processingSpeed.toFixed(1)}/dk`
                      : '--'
                    }
                  </div>
                  <Badge variant="outline">
                    <TrendingUp className="w-3 h-3 mr-1" />
                    Aktif
                  </Badge>
                </div>
                <div className="text-sm text-muted-foreground">İşlem Hızı</div>
                {quarterlySync.progress.estimatedCompletion && (
                  <div className="text-xs text-foreground mt-1">
                    Tahmini: {quarterlySync.progress.estimatedCompletion.toLocaleTimeString('tr-TR')}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Error Display */}
      {(quarterlySync.error || standardSync.error) && (
        <Card className="border-destructive/20 bg-destructive/5">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              <div className="flex-1">
                <div className="font-medium text-destructive">Hata Oluştu</div>
                <div className="text-sm text-destructive/80">
                  {quarterlySync.error || standardSync.error}
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  quarterlySync.clearError();
                  standardSync.clearError();
                }}
              >
                Temizle
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Main Content Tabs */}
      <Tabs value={syncMode} onValueChange={(value) => setSyncMode(value as typeof syncMode)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="quarterly" className="flex items-center gap-2">
            <Calendar className="w-4 h-4" />
            Çeyreklik Migrasyon
          </TabsTrigger>
          <TabsTrigger value="standard" className="flex items-center gap-2">
            <Database className="w-4 h-4" />
            Standart Sync
          </TabsTrigger>
          <TabsTrigger value="reports" className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            Raporlar & Analiz
          </TabsTrigger>
        </TabsList>

        {/* Quarterly Migration Tab */}
        <TabsContent value="quarterly" className="space-y-6">
          <QuarterlyMigrationPanel
            progress={quarterlySync.progress}
            onStartMigration={quarterlySync.startMigration}
            onPauseMigration={quarterlySync.pauseMigration}
            onResumeMigration={quarterlySync.resumeMigration}
            onStopMigration={quarterlySync.stopMigration}
            loading={quarterlySync.loading}
          />
          
          <QuarterlyProgressTracker
            progress={quarterlySync.progress}
            onRetryFailed={quarterlySync.retryFailed}
          />
          
          {/* Data Availability Timeline for completed quarters */}
          <DataAvailabilityTimeline
            startYear={2007}
            endYear={2024}
            quarterData={quarterlySync.progress.emptyQuarters.map(q => ({
              year: q.year,
              quarter: q.quarter as 1 | 2 | 3 | 4,
              tableName: q.tableName,
              status: 'empty' as const,
              recordCount: q.recordCount
            }))}
            currentProcessing={quarterlySync.progress.currentQuarter ? {
              year: parseInt(quarterlySync.progress.currentQuarter.split(' ')[0]),
              quarter: parseInt(quarterlySync.progress.currentQuarter.split('Q')[1]),
              tableName: quarterlySync.progress.currentTable || 'satislar'
            } : undefined}
            showLegend={true}
          />
        </TabsContent>

        {/* Standard Sync Tab */}
        <TabsContent value="standard" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="w-5 h-5" />
                Standart Tablo Sync İşlemleri
              </CardTitle>
            </CardHeader>
            <CardContent>
              {standardSync.loading ? (
                <div className="flex items-center justify-center py-8">
                  <RefreshCw className="w-6 h-6 animate-spin mr-2" />
                  Yükleniyor...
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Summary Stats */}
                  {standardSync.summary && (
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                      <div className="text-center p-3 bg-primary/5 rounded-lg">
                        <div className="text-lg font-bold text-primary">
                          {standardSync.summary.totalTables}
                        </div>
                        <div className="text-xs text-primary">Toplam Tablo</div>
                      </div>
                      <div className="text-center p-3 bg-primary/5 rounded-lg">
                        <div className="text-lg font-bold text-primary">
                          {standardSync.summary.successfulTables}
                        </div>
                        <div className="text-xs text-primary">Başarılı</div>
                      </div>
                      <div className="text-center p-3 bg-destructive/5 rounded-lg">
                        <div className="text-lg font-bold text-destructive">
                          {standardSync.summary.failedTables}
                        </div>
                        <div className="text-xs text-destructive">Başarısız</div>
                      </div>
                      <div className="text-center p-3 bg-gray-50 rounded-lg">
                        <div className="text-lg font-bold text-gray-600">
                          {standardSync.summary.neverSyncedTables}
                        </div>
                        <div className="text-xs text-gray-800">Hiç Sync Olmadı</div>
                      </div>
                    </div>
                  )}

                  {/* Control Buttons */}
                  <div className="flex gap-3 mb-6">
                    <Button
                      onClick={standardSync.handleSyncAll}
                      disabled={standardSync.syncingTable !== null}
                    >
                      {standardSync.syncingTable === 'all' && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                      Tüm Tabloları Sync Et
                    </Button>
                    <Button
                      variant="outline"
                      onClick={standardSync.handleRefresh}
                      disabled={standardSync.refreshing}
                    >
                      {standardSync.refreshing && <RefreshCw className="w-4 h-4 mr-2 animate-spin" />}
                      Durumu Yenile
                    </Button>
                  </div>

                  {/* Table List */}
                  <div className="space-y-2">
                    {standardSync.tableStatuses.map((table) => (
                      <div
                        key={table.tableName}
                        className="flex items-center justify-between p-4 border rounded-lg"
                      >
                        <div className="flex-1">
                          <div className="font-medium">{table.displayName}</div>
                          <div className="text-sm text-muted-foreground">
                            {table.description}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1">
                            Son sync: {table.lastSuccessfulSync 
                              ? new Date(table.lastSuccessfulSync).toLocaleString('tr-TR')
                              : 'Hiç sync olmadı'
                            }
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge
                            className={
                              table.lastSuccess
                                ? 'bg-primary/20 text-primary'
                                : 'bg-destructive/10 text-destructive'
                            }
                          >
                            {table.lastSuccess ? 'Başarılı' : 'Başarısız'}
                          </Badge>
                          <Button
                            size="sm"
                            onClick={() => standardSync.handleSyncTable(table.tableName)}
                            disabled={standardSync.isTableSyncing(table.tableName)}
                          >
                            {standardSync.isTableSyncing(table.tableName) && (
                              <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                            )}
                            Sync
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Reports & Analysis Tab */}
        <TabsContent value="reports" className="space-y-6">
          <EmptyDataReport />
          
          {/* Sync History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                Sync Geçmişi ve İstatistikler
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Quarterly Progress Summary */}
                  <div className="space-y-2">
                    <h4 className="font-medium">Çeyreklik Migrasyon</h4>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <div>Toplam: {quarterlySync.progress.totalQuarters} çeyrek</div>
                      <div>Tamamlanan: {quarterlySync.progress.completedQuarters}</div>
                      <div>Boş: {quarterlySync.progress.emptyQuarters.length}</div>
                      <div>Başarısız: {quarterlySync.progress.failedQuarters.length}</div>
                      <div>
                        İlerleme: %{Math.round((quarterlySync.progress.completedQuarters / quarterlySync.progress.totalQuarters) * 100)}
                      </div>
                    </div>
                  </div>

                  {/* Standard Sync Summary */}
                  <div className="space-y-2">
                    <h4 className="font-medium">Standart Sync</h4>
                    {standardSync.summary && (
                      <div className="text-sm text-muted-foreground space-y-1">
                        <div>Toplam Tablo: {standardSync.summary.totalTables}</div>
                        <div>Başarılı: {standardSync.summary.successfulTables}</div>
                        <div>Başarısız: {standardSync.summary.failedTables}</div>
                        <div>Hiç Sync Olmadı: {standardSync.summary.neverSyncedTables}</div>
                        <div>
                          Ortalama Süre: {Math.round(standardSync.summary.averageSyncDuration)} saniye
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}