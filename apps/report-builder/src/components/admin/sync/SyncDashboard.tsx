'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SyncScheduleCard } from './SyncScheduleCard';
import { TableSyncControls } from './TableSyncControls';
import { SyncProgressPanel } from './SyncProgressPanel';
import { SyncLockIndicator } from './SyncLockIndicator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RefreshCw, Activity, Database, Settings, AlertTriangle, Calendar, BarChart3 } from 'lucide-react';
import { EmptyDataReport } from './EmptyDataReport';
import { DataAvailabilityTimeline } from './DataAvailabilityTimeline';

interface QuarterlyProgress {
  totalQuarters: 144;
  completedQuarters: number;
  currentQuarter: string;
  currentTable: 'satislar' | 'alislar';
  emptyQuarters: number;
  successfulQuarters: number;
  failedQuarters: number;
  processingSpeed: number;
  estimatedCompletion?: string;
}

interface EmptyDataRecord {
  year: number;
  quarter: number;
  tableName: 'satislar' | 'alislar';
  recordCount: number;
  attemptDate: string;
  url: string;
  responseTime?: number;
}

interface QuarterData {
  year: number;
  quarter: 1 | 2 | 3 | 4;
  tableName: 'satislar' | 'alislar';
  status: 'available' | 'empty' | 'processing' | 'failed' | 'not-processed';
  recordCount?: number;
  lastProcessed?: string;
  responseTime?: number;
}

interface SyncProgress {
  sessionId: string;
  status: string;
  stage: string;
  startTime: string;
  endTime?: string;
  currentTable?: string;
  totalTables: number;
  completedTables: number;
  currentTableProgress: {
    processed: number;
    total: number;
    percentage: number;
  };
  overallProgress: {
    processed: number;
    total: number;
    percentage: number;
  };
  display: {
    statusText: string;
    stageText: string;
    progressText: string;
    percentageText: string;
    durationText: string;
    currentTableText: string;
  };
  errors: any[];
  warnings: any[];
  quarterly?: QuarterlyProgress;
}

interface ConnectionStatus {
  connected: boolean;
  reconnectAttempts: number;
}

type SyncMode = 'standard' | 'quarterly-historical' | 'quarterly-current';

interface SyncDashboardProps {
  syncProgress: SyncProgress | null;
  connectionStatus: ConnectionStatus;
  emptyDataRecords?: EmptyDataRecord[];
  quarterlyData?: QuarterData[];
}

const TABLES = ['alislar', 'satislar', 'cariler', 'stoklar', 'envanter'];

export function SyncDashboard({ 
  syncProgress, 
  connectionStatus, 
  emptyDataRecords = [], 
  quarterlyData = [] 
}: SyncDashboardProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());
  const [syncLocks, setSyncLocks] = useState<Record<string, boolean>>({});
  const [syncMode, setSyncMode] = useState<SyncMode>('standard');

  // Refresh sync status manually
  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const response = await fetch('/api/sync/status?testApi=true');
      if (response.ok) {
        const data = await response.json();
        console.log('📊 Manual refresh:', data);
        setLastRefresh(new Date());
      }
    } catch (error) {
      console.error('❌ Refresh error:', error);
    } finally {
      setRefreshing(false);
    }
  };

  // Update sync locks based on current progress
  useEffect(() => {
    if (syncProgress) {
      const locks: Record<string, boolean> = {};
      
      if (syncProgress.status === 'RUNNING') {
        // Lock all tables during global sync
        TABLES.forEach(table => {
          locks[table] = true;
        });
        
        // Highlight current table
        if (syncProgress.currentTable) {
          locks[syncProgress.currentTable] = true;
        }
      }
      
      setSyncLocks(locks);
    } else {
      setSyncLocks({});
    }
  }, [syncProgress]);

  const isRunning = syncProgress?.status === 'RUNNING';
  const hasErrors = syncProgress?.errors && syncProgress.errors.length > 0;
  const hasWarnings = syncProgress?.warnings && syncProgress.warnings.length > 0;
  const isQuarterlyMode = syncMode !== 'standard';
  const quarterlyProgress = syncProgress?.quarterly;
  
  // Handle quarterly data refresh
  const handleQuarterlyRefresh = async () => {
    setRefreshing(true);
    try {
      const response = await fetch('/api/sync/quarterly/status');
      if (response.ok) {
        const data = await response.json();
        console.log('📊 Quarterly data refresh:', data);
        setLastRefresh(new Date());
      }
    } catch (error) {
      console.error('❌ Quarterly refresh error:', error);
    } finally {
      setRefreshing(false);
    }
  };
  
  // Handle empty data export
  const handleEmptyDataExport = (filteredData: EmptyDataRecord[]) => {
    const csvContent = [
      ['Yıl', 'Çeyrek', 'Tablo', 'Kayıt Sayısı', 'Deneme Tarihi', 'URL'],
      ...filteredData.map(record => [
        record.year,
        `Q${record.quarter}`,
        record.tableName,
        record.recordCount,
        new Date(record.attemptDate).toLocaleDateString('tr-TR'),
        record.url
      ])
    ].map(row => row.join(',')).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `empty-data-report-${new Date().getTime()}.csv`;
    link.click();
  };
  
  // Handle quarter click
  const handleQuarterClick = (year: number, quarter: number, tableName: string) => {
    console.log('🔍 Quarter clicked:', { year, quarter, tableName });
    // Could open a modal with detailed quarter information
  };

  return (
    <div className="space-y-6">
      {/* Status Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Overall Status */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Genel Durum</p>
                <p className="text-lg font-semibold text-gray-900">
                  {syncProgress?.display?.statusText || 'Beklemede'}
                </p>
              </div>
              <Activity className={`w-8 h-8 ${isRunning ? 'text-blue-500 animate-spin' : 'text-gray-400'}`} />
            </div>
            {syncProgress?.display?.stageText && (
              <p className="text-xs text-gray-500 mt-1">{syncProgress.display.stageText}</p>
            )}
          </CardContent>
        </Card>

        {/* Current Progress */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">İlerleme</p>
                <p className="text-lg font-semibold text-gray-900">
                  {syncProgress?.display?.percentageText || '0%'}
                </p>
              </div>
              <Database className="w-8 h-8 text-green-500" />
            </div>
            {syncProgress?.display?.progressText && (
              <p className="text-xs text-gray-500 mt-1">{syncProgress.display.progressText}</p>
            )}
          </CardContent>
        </Card>

        {/* Duration */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Süre</p>
                <p className="text-lg font-semibold text-gray-900">
                  {syncProgress?.display?.durationText || '-'}
                </p>
              </div>
              <RefreshCw className={`w-8 h-8 ${isRunning ? 'text-orange-500 animate-spin' : 'text-gray-400'}`} />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Son güncelleme: {lastRefresh.toLocaleTimeString('tr-TR')}
            </p>
          </CardContent>
        </Card>

        {/* Issues */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Durumlar</p>
                <div className="flex items-center gap-2 mt-1">
                  {hasErrors && (
                    <Badge variant="destructive" className="text-xs">
                      {syncProgress!.errors.length} Hata
                    </Badge>
                  )}
                  {hasWarnings && (
                    <Badge variant="secondary" className="text-xs">
                      {syncProgress!.warnings.length} Uyarı
                    </Badge>
                  )}
                  {!hasErrors && !hasWarnings && (
                    <Badge variant="default" className="text-xs bg-green-100 text-green-800">
                      Sorunsuz
                    </Badge>
                  )}
                </div>
              </div>
              <AlertTriangle className={`w-8 h-8 ${hasErrors ? 'text-red-500' : hasWarnings ? 'text-yellow-500' : 'text-gray-400'}`} />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sync Lock Indicator */}
      <SyncLockIndicator 
        locks={syncLocks}
        currentTable={syncProgress?.currentTable}
        isRunning={isRunning}
      />

      {/* Main Dashboard Tabs */}
      <Tabs defaultValue="overview" className="space-y-4">
        <div className="flex items-center justify-between">
          <TabsList className={`grid w-full ${isQuarterlyMode ? 'max-w-2xl grid-cols-6' : 'max-w-md grid-cols-4'}`}>
            <TabsTrigger value="overview">Genel Bakış</TabsTrigger>
            <TabsTrigger value="tables">Tablolar</TabsTrigger>
            <TabsTrigger value="schedule">Zamanlama</TabsTrigger>
            <TabsTrigger value="logs">Loglar</TabsTrigger>
            {isQuarterlyMode && (
              <>
                <TabsTrigger value="timeline">Zaman Çizelgesi</TabsTrigger>
                <TabsTrigger value="empty-data">Boş Veri</TabsTrigger>
              </>
            )}
          </TabsList>
          
          <div className="flex items-center gap-2">
            {isQuarterlyMode && (
              <Badge variant="outline" className="text-xs">
                <Calendar className="w-3 h-3 mr-1" />
                Çeyreklik Mod
              </Badge>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={isQuarterlyMode ? handleQuarterlyRefresh : handleRefresh}
              disabled={refreshing}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
              {isQuarterlyMode ? 'Çeyreklik Verileri Yenile' : 'Yenile'}
            </Button>
          </div>
        </div>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <SyncProgressPanel 
            syncProgress={syncProgress}
            connectionStatus={connectionStatus}
          />
        </TabsContent>

        {/* Tables Tab */}
        <TabsContent value="tables" className="space-y-4">
          <TableSyncControls 
            tables={TABLES}
            syncProgress={syncProgress}
            locks={syncLocks}
            mode={syncMode}
            onModeChange={setSyncMode}
          />
        </TabsContent>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="space-y-4">
          <SyncScheduleCard 
            syncProgress={syncProgress}
          />
        </TabsContent>

        {/* Timeline Tab - Quarterly Mode Only */}
        {isQuarterlyMode && (
          <TabsContent value="timeline" className="space-y-4">
            <DataAvailabilityTimeline 
              startYear={2007}
              endYear={2025}
              quarterData={quarterlyData}
              currentProcessing={quarterlyProgress ? {
                year: parseInt(quarterlyProgress.currentQuarter.split('Q')[0]),
                quarter: parseInt(quarterlyProgress.currentQuarter.split('Q')[1]),
                tableName: quarterlyProgress.currentTable
              } : undefined}
              onQuarterClick={handleQuarterClick}
              showLegend={true}
            />
          </TabsContent>
        )}
        
        {/* Empty Data Tab - Quarterly Mode Only */}
        {isQuarterlyMode && (
          <TabsContent value="empty-data" className="space-y-4">
            <EmptyDataReport 
              emptyUrls={emptyDataRecords}
              isLoading={refreshing}
              onRefresh={handleQuarterlyRefresh}
              onExport={handleEmptyDataExport}
            />
          </TabsContent>
        )}

        {/* Logs Tab */}
        <TabsContent value="logs" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="w-5 h-5" />
                {isQuarterlyMode ? 'Migrasyon Logları' : 'Sync Logları'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {syncProgress?.errors?.map((error, index) => (
                  <div key={`error-${index}`} className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <Badge variant="destructive" className="mb-2">Hata</Badge>
                    <p className="text-sm text-red-800">{error.message || JSON.stringify(error)}</p>
                    {error.timestamp && (
                      <p className="text-xs text-red-600 mt-1">{new Date(error.timestamp).toLocaleString('tr-TR')}</p>
                    )}
                  </div>
                ))}
                
                {syncProgress?.warnings?.map((warning, index) => (
                  <div key={`warning-${index}`} className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <Badge variant="secondary" className="mb-2">Uyarı</Badge>
                    <p className="text-sm text-yellow-800">{warning.message || JSON.stringify(warning)}</p>
                    {warning.timestamp && (
                      <p className="text-xs text-yellow-600 mt-1">{new Date(warning.timestamp).toLocaleString('tr-TR')}</p>
                    )}
                  </div>
                ))}
                
                {/* Quarterly-specific logs */}
                {isQuarterlyMode && quarterlyProgress && (
                  <div className="space-y-2 pt-4 border-t">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Çeyreklik İstatistikler</h4>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <BarChart3 className="w-4 h-4 text-green-600" />
                          <span className="text-sm font-medium text-green-800">Başarılı Çeyrekler</span>
                        </div>
                        <p className="text-lg font-bold text-green-600">{quarterlyProgress.successfulQuarters}</p>
                        <p className="text-xs text-green-700">
                          {quarterlyProgress.completedQuarters > 0 ? 
                            Math.round((quarterlyProgress.successfulQuarters / quarterlyProgress.completedQuarters) * 100) : 0}% başarı oranı
                        </p>
                      </div>
                      
                      <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <AlertTriangle className="w-4 h-4 text-red-600" />
                          <span className="text-sm font-medium text-red-800">Boş Çeyrekler</span>
                        </div>
                        <p className="text-lg font-bold text-red-600">{quarterlyProgress.emptyQuarters}</p>
                        <p className="text-xs text-red-700">
                          {quarterlyProgress.completedQuarters > 0 ? 
                            Math.round((quarterlyProgress.emptyQuarters / quarterlyProgress.completedQuarters) * 100) : 0}% boş oran
                        </p>
                      </div>
                      
                      <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                        <div className="flex items-center gap-2 mb-1">
                          <Database className="w-4 h-4 text-orange-600" />
                          <span className="text-sm font-medium text-orange-800">Hatalı Çeyrekler</span>
                        </div>
                        <p className="text-lg font-bold text-orange-600">{quarterlyProgress.failedQuarters}</p>
                        <p className="text-xs text-orange-700">
                          {quarterlyProgress.completedQuarters > 0 ? 
                            Math.round((quarterlyProgress.failedQuarters / quarterlyProgress.completedQuarters) * 100) : 0}% hata oranı
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                
                {(!syncProgress?.errors?.length && !syncProgress?.warnings?.length) && (
                  <div className="text-center py-8 text-gray-500">
                    <Settings className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>Henüz log kaydı bulunmuyor</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}