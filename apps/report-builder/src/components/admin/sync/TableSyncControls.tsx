'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { 
  Database, 
  Play, 
  Square, 
  RotateCcw, 
  CheckCircle, 
  AlertCircle,
  Lock,
  Unlock,
  Activity,
  Clock,
  Zap,
  Calendar,
  History,
  Pause,
  SkipForward,
  BarChart3,
  Settings
} from 'lucide-react';

interface QuarterlyProgress {
  totalQuarters: 144;
  completedQuarters: number;
  currentQuarter: string; // "2025Q3"
  currentTable: 'satislar' | 'alislar';
  emptyQuarters: number;
  successfulQuarters: number;
  failedQuarters: number;
  processingSpeed: number; // quarters per minute
  estimatedCompletion?: string;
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
  quarterly?: QuarterlyProgress;
}

type SyncMode = 'standard' | 'quarterly-historical' | 'quarterly-current';

interface TableSyncControlsProps {
  tables: string[];
  syncProgress: SyncProgress | null;
  locks: Record<string, boolean>;
  mode?: SyncMode;
  onModeChange?: (mode: SyncMode) => void;
}

interface TableStatus {
  name: string;
  displayName: string;
  status: 'idle' | 'running' | 'completed' | 'error';
  progress: number;
  lastSync?: Date;
  recordCount?: number;
  enabled: boolean;
}

const TABLE_DISPLAY_NAMES: Record<string, string> = {
  'alislar': 'Alışlar',
  'satislar': 'Satışlar', 
  'cariler': 'Cariler',
  'stoklar': 'Stoklar',
  'envanter': 'Envanter'
};

export function TableSyncControls({ tables, syncProgress, locks, mode = 'standard', onModeChange }: TableSyncControlsProps) {
  const [tableStatuses, setTableStatuses] = useState<TableStatus[]>(
    tables.map(table => ({
      name: table,
      displayName: TABLE_DISPLAY_NAMES[table] || table,
      status: 'idle' as const,
      progress: 0,
      enabled: true,
      lastSync: new Date(Date.now() - Math.random() * 86400000), // Random last sync within 24h
      recordCount: Math.floor(Math.random() * 10000) + 1000, // Random record count
    }))
  );

  const [bulkActionEnabled, setBulkActionEnabled] = useState(false);
  const [pauseRequested, setPauseRequested] = useState(false);
  const [skipEmptyQuarters, setSkipEmptyQuarters] = useState(true);

  // Update table statuses based on current sync progress
  const getTableStatus = (tableName: string): TableStatus => {
    const baseStatus = tableStatuses.find(t => t.name === tableName) || {
      name: tableName,
      displayName: TABLE_DISPLAY_NAMES[tableName] || tableName,
      status: 'idle' as const,
      progress: 0,
      enabled: true,
    };

    if (syncProgress) {
      if (syncProgress.currentTable === tableName) {
        return {
          ...baseStatus,
          status: 'running',
          progress: syncProgress.currentTableProgress.percentage,
        };
      } else if (syncProgress.completedTables > 0) {
        // Check if this table was completed (simplified logic)
        const tableIndex = tables.indexOf(tableName);
        if (tableIndex < syncProgress.completedTables) {
          return {
            ...baseStatus,
            status: 'completed',
            progress: 100,
          };
        }
      }
    }

    return baseStatus;
  };

  // Handle individual table sync
  const handleTableSync = async (tableName: string) => {
    if (locks[tableName]) return;

    try {
      const response = await fetch('/api/sync/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          trigger: 'MANUAL',
          source: 'admin-dashboard',
          tables: [tableName], // Single table sync
        }),
      });

      if (response.ok) {
        console.log(`✅ Table sync started for ${tableName}`);
      } else {
        console.error(`❌ Failed to start sync for ${tableName}`);
      }
    } catch (error) {
      console.error(`❌ Table sync error for ${tableName}:`, error);
    }
  };

  // Handle stopping table sync
  const handleStopTableSync = async (tableName: string) => {
    // In a real implementation, this would call an API to stop individual table sync
    console.log(`🛑 Stopping sync for table: ${tableName}`);
  };

  // Handle bulk actions
  const handleBulkSync = async () => {
    const enabledTables = tableStatuses.filter(t => t.enabled).map(t => t.name);
    
    try {
      const response = await fetch('/api/sync/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          trigger: 'MANUAL',
          source: 'admin-dashboard-bulk',
          tables: enabledTables,
          mode: mode,
          options: {
            skipEmptyQuarters,
            yearRange: mode === 'quarterly-historical' ? { start: 2007, end: 2024 } : { start: 2024, end: 2025 }
          }
        }),
      });

      if (response.ok) {
        console.log(`✅ ${isQuarterlyMode ? 'Quarterly' : 'Bulk'} sync started for enabled tables`);
      } else {
        console.error(`❌ Failed to start ${isQuarterlyMode ? 'quarterly' : 'bulk'} sync`);
      }
    } catch (error) {
      console.error(`❌ ${isQuarterlyMode ? 'Quarterly' : 'Bulk'} sync error:`, error);
    }
  };
  
  // Handle quarterly control actions
  const handleQuarterlyAction = async (action: 'pause' | 'resume' | 'stop' | 'skip-empty') => {
    try {
      const response = await fetch('/api/sync/quarterly/control', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action,
          sessionId: syncProgress?.sessionId,
          skipEmptyQuarters: action === 'skip-empty' ? !skipEmptyQuarters : skipEmptyQuarters
        }),
      });

      if (response.ok) {
        if (action === 'pause') setPauseRequested(true);
        if (action === 'resume') setPauseRequested(false);
        if (action === 'skip-empty') setSkipEmptyQuarters(!skipEmptyQuarters);
        console.log(`✅ Quarterly ${action} action executed`);
      } else {
        console.error(`❌ Failed to execute quarterly ${action}`);
      }
    } catch (error) {
      console.error(`❌ Quarterly ${action} error:`, error);
    }
  };
  
  // Handle historical migration
  const handleHistoricalMigration = () => {
    if (onModeChange) onModeChange('quarterly-historical');
    setTimeout(() => handleBulkSync(), 100);
  };
  
  // Handle current year sync
  const handleCurrentYearSync = () => {
    if (onModeChange) onModeChange('quarterly-current');
    setTimeout(() => handleBulkSync(), 100);
  };

  // Toggle table enabled status
  const toggleTableEnabled = (tableName: string) => {
    setTableStatuses(prev => 
      prev.map(t => 
        t.name === tableName ? { ...t, enabled: !t.enabled } : t
      )
    );
  };

  const isGlobalSyncRunning = syncProgress?.status === 'RUNNING';
  const enabledTablesCount = tableStatuses.filter(t => t.enabled).length;
  const isQuarterlyMode = mode !== 'standard';
  const quarterlyProgress = syncProgress?.quarterly;
  
  // Calculate quarterly metrics
  const getQuarterlyMetrics = () => {
    if (!quarterlyProgress) return null;
    
    const completionRate = (quarterlyProgress.completedQuarters / quarterlyProgress.totalQuarters) * 100;
    const successRate = quarterlyProgress.completedQuarters > 0 ? 
      (quarterlyProgress.successfulQuarters / quarterlyProgress.completedQuarters) * 100 : 0;
    
    return {
      completionRate: Math.round(completionRate),
      successRate: Math.round(successRate),
      remainingQuarters: quarterlyProgress.totalQuarters - quarterlyProgress.completedQuarters,
      estimatedMinutes: quarterlyProgress.processingSpeed > 0 ? 
        Math.round((quarterlyProgress.totalQuarters - quarterlyProgress.completedQuarters) / quarterlyProgress.processingSpeed) : 0
    };
  };
  
  const quarterlyMetrics = getQuarterlyMetrics();

  return (
    <div className="space-y-6">
      {/* Mode Selection and Quarterly Controls */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              {isQuarterlyMode ? <Calendar className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
              {isQuarterlyMode ? 'Çeyreklik Veri Migrasyonu' : 'Toplu İşlemler'}
            </span>
            <div className="flex items-center gap-2">
              <Select value={mode} onValueChange={onModeChange}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standart Sync</SelectItem>
                  <SelectItem value="quarterly-historical">Tarihsel Migrasyon (2007-2024)</SelectItem>
                  <SelectItem value="quarterly-current">Güncel Yıl (Son 2 Çeyrek)</SelectItem>
                </SelectContent>
              </Select>
              <Badge variant="secondary">
                {enabledTablesCount}/{tables.length} tablo aktif
              </Badge>
              
              {/* Mobile quarterly controls */}
              {isQuarterlyMode && (
                <Sheet>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="sm" className="md:hidden">
                      <Settings className="w-4 h-4 mr-2" />
                      Çeyreklik Ayarlar
                    </Button>
                  </SheetTrigger>
                  <SheetContent>
                    <SheetHeader>
                      <SheetTitle>Çeyreklik Migrasyon Ayarları</SheetTitle>
                      <SheetDescription>
                        Çeyreklik veri migrasyonu için ayarları yapılandırın ve işlemi kontrol edin.
                      </SheetDescription>
                    </SheetHeader>
                    
                    <div className="space-y-6 mt-6">
                      {/* Quarterly Progress in Mobile */}
                      {quarterlyProgress && isGlobalSyncRunning && (
                        <div className="space-y-4 p-4 bg-blue-50 rounded-lg">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-blue-600">
                              {quarterlyProgress.completedQuarters}/{quarterlyProgress.totalQuarters}
                            </div>
                            <div className="text-sm text-blue-800">Çeyrek Tamamlandı</div>
                            <div className="text-xs text-gray-600">({quarterlyMetrics?.completionRate}%)</div>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-3 text-center">
                            <div>
                              <div className="text-lg font-semibold text-green-600">
                                {quarterlyProgress.currentQuarter}
                              </div>
                              <div className="text-xs text-green-800">Mevcut Çeyrek</div>
                            </div>
                            
                            <div>
                              <div className="text-lg font-semibold text-orange-600">
                                {quarterlyProgress.processingSpeed.toFixed(1)}
                              </div>
                              <div className="text-xs text-orange-800">Çeyrek/Dakika</div>
                            </div>
                          </div>
                          
                          <div className="text-center">
                            <div className="flex justify-center gap-2 mb-1">
                              <div className="text-sm font-medium text-green-600">{quarterlyProgress.successfulQuarters}</div>
                              <div className="text-sm font-medium text-red-600">{quarterlyProgress.emptyQuarters}</div>
                              <div className="text-sm font-medium text-orange-600">{quarterlyProgress.failedQuarters}</div>
                            </div>
                            <div className="text-xs text-gray-800">Başarılı / Boş / Hata</div>
                          </div>
                        </div>
                      )}
                      
                      {/* Mobile Controls */}
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Boş çeyrekleri atla</span>
                          <Switch
                            checked={skipEmptyQuarters}
                            onCheckedChange={() => handleQuarterlyAction('skip-empty')}
                            disabled={isGlobalSyncRunning}
                          />
                        </div>
                        
                        <div className="space-y-2">
                          {!isGlobalSyncRunning ? (
                            <>
                              <Button
                                variant="default"
                                size="default"
                                onClick={handleHistoricalMigration}
                                disabled={enabledTablesCount === 0}
                                className="w-full"
                              >
                                <History className="w-4 h-4 mr-2" />
                                Tarihsel Migrasyon Başlat
                              </Button>
                              
                              <Button
                                variant="outline"
                                size="default"
                                onClick={handleCurrentYearSync}
                                disabled={enabledTablesCount === 0}
                                className="w-full"
                              >
                                <Calendar className="w-4 h-4 mr-2" />
                                Güncel Yıl Sync
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button
                                variant={pauseRequested ? "default" : "secondary"}
                                size="default"
                                onClick={() => handleQuarterlyAction(pauseRequested ? 'resume' : 'pause')}
                                className="w-full"
                              >
                                {pauseRequested ? (
                                  <>
                                    <Play className="w-4 h-4 mr-2" />
                                    Devam Et
                                  </>
                                ) : (
                                  <>
                                    <Pause className="w-4 h-4 mr-2" />
                                    Duraklat
                                  </>
                                )}
                              </Button>
                              
                              <Button
                                variant="destructive"
                                size="default"
                                onClick={() => handleQuarterlyAction('stop')}
                                className="w-full"
                              >
                                <Square className="w-4 h-4 mr-2" />
                                Durdur ve İptal Et
                              </Button>
                              
                              <Button
                                variant="outline"
                                size="default"
                                onClick={() => console.log('Show empty data report')}
                                className="w-full"
                              >
                                <BarChart3 className="w-4 h-4 mr-2" />
                                Boş Veri Raporu
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </SheetContent>
                </Sheet>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={isQuarterlyMode ? 'quarterly' : 'standard'} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="standard">Standart Sync</TabsTrigger>
              <TabsTrigger value="quarterly">Çeyreklik Migrasyon</TabsTrigger>
            </TabsList>
            
            <TabsContent value="standard" className="space-y-4 mt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={bulkActionEnabled}
                      onCheckedChange={setBulkActionEnabled}
                    />
                    <span className="text-sm font-medium">Toplu işlem modu</span>
                  </div>
                  
                  {bulkActionEnabled && (
                    <Badge variant="outline" className="text-xs">
                      Seçili tablolar üzerinde toplu işlem yapılabilir
                    </Badge>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="default"
                    size="sm"
                    onClick={handleBulkSync}
                    disabled={!bulkActionEnabled || isGlobalSyncRunning || enabledTablesCount === 0}
                  >
                    <Play className="w-4 h-4 mr-2" />
                    Hepsini Başlat ({enabledTablesCount})
                  </Button>
                  
                  {isGlobalSyncRunning && (
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={!bulkActionEnabled}
                    >
                      <Square className="w-4 h-4 mr-2" />
                      Durdur
                    </Button>
                  )}
                </div>
              </div>
            </TabsContent>
            
            <TabsContent value="quarterly" className="space-y-4 mt-4">
              {/* Quarterly Progress Display */}
              {quarterlyProgress && isGlobalSyncRunning && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4 bg-blue-50 rounded-lg">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {quarterlyProgress.completedQuarters}/{quarterlyProgress.totalQuarters}
                    </div>
                    <div className="text-xs text-blue-800">Çeyrek Tamamlandı</div>
                    <div className="text-xs text-gray-600">({quarterlyMetrics?.completionRate}%)</div>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-lg font-semibold text-green-600">
                      {quarterlyProgress.currentQuarter}
                    </div>
                    <div className="text-xs text-green-800">Mevcut Çeyrek</div>
                    <div className="text-xs text-gray-600">{TABLE_DISPLAY_NAMES[quarterlyProgress.currentTable]}</div>
                  </div>
                  
                  <div className="text-center">
                    <div className="text-lg font-semibold text-orange-600">
                      {quarterlyProgress.processingSpeed.toFixed(1)}
                    </div>
                    <div className="text-xs text-orange-800">Çeyrek/Dakika</div>
                    <div className="text-xs text-gray-600">ETA: {quarterlyMetrics?.estimatedMinutes}dk</div>
                  </div>
                  
                  <div className="text-center">
                    <div className="flex justify-center gap-1 mb-1">
                      <div className="text-sm font-medium text-green-600">{quarterlyProgress.successfulQuarters}</div>
                      <div className="text-sm font-medium text-red-600">{quarterlyProgress.emptyQuarters}</div>
                      <div className="text-sm font-medium text-orange-600">{quarterlyProgress.failedQuarters}</div>
                    </div>
                    <div className="text-xs text-gray-800">Başarılı/Boş/Hata</div>
                    <div className="text-xs text-gray-600">Başarı: {quarterlyMetrics?.successRate}%</div>
                  </div>
                </div>
              )}
              
              {/* Quarterly Controls */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={skipEmptyQuarters}
                        onCheckedChange={() => handleQuarterlyAction('skip-empty')}
                        disabled={isGlobalSyncRunning}
                      />
                      <span className="text-sm font-medium">Boş çeyrekleri atla</span>
                    </div>
                    
                    <Badge variant="outline" className="text-xs">
                      144 çeyrek işlenecek (2007-2025)
                    </Badge>
                  </div>
                </div>
                
                <div className="flex flex-wrap gap-2">
                  {!isGlobalSyncRunning ? (
                    <>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={handleHistoricalMigration}
                        disabled={enabledTablesCount === 0}
                      >
                        <History className="w-4 h-4 mr-2" />
                        Tarihsel Migrasyon Başlat (2007-2024)
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleCurrentYearSync}
                        disabled={enabledTablesCount === 0}
                      >
                        <Calendar className="w-4 h-4 mr-2" />
                        Güncel Yıl Sync (Son 2 Çeyrek)
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        variant={pauseRequested ? "default" : "secondary"}
                        size="sm"
                        onClick={() => handleQuarterlyAction(pauseRequested ? 'resume' : 'pause')}
                      >
                        {pauseRequested ? (
                          <>
                            <Play className="w-4 h-4 mr-2" />
                            Devam Et
                          </>
                        ) : (
                          <>
                            <Pause className="w-4 h-4 mr-2" />
                            Duraklat
                          </>
                        )}
                      </Button>
                      
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleQuarterlyAction('stop')}
                      >
                        <Square className="w-4 h-4 mr-2" />
                        Durdur ve İptal Et
                      </Button>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => console.log('Show empty data report')}
                      >
                        <BarChart3 className="w-4 h-4 mr-2" />
                        Boş Veri Raporu
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Table Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {tables.map(tableName => {
          const tableStatus = getTableStatus(tableName);
          const isLocked = locks[tableName];
          const isCurrentTable = syncProgress?.currentTable === tableName;

          return (
            <Card 
              key={tableName}
              className={`relative transition-all duration-200 ${
                isCurrentTable ? 'ring-2 ring-blue-500 shadow-lg' : ''
              } ${
                !tableStatus.enabled ? 'opacity-60' : ''
              }`}
            >
              {/* Lock indicator overlay */}
              {isLocked && (
                <div className="absolute top-2 right-2 z-10">
                  <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                    <Lock className="w-3 h-3 mr-1" />
                    Kilitli
                  </Badge>
                </div>
              )}

              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-base">
                  <span className="flex items-center gap-2">
                    <Database className="w-4 h-4" />
                    {tableStatus.displayName}
                  </span>
                  
                  {bulkActionEnabled && (
                    <Switch
                      checked={tableStatus.enabled}
                      onCheckedChange={() => toggleTableEnabled(tableName)}
                      size="sm"
                    />
                  )}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Status Badge */}
                <div className="flex items-center gap-2">
                  {tableStatus.status === 'running' && (
                    <Badge variant="default" className="bg-blue-100 text-blue-800">
                      <Activity className="w-3 h-3 mr-1 animate-spin" />
                      Çalışıyor
                    </Badge>
                  )}
                  {tableStatus.status === 'completed' && (
                    <Badge variant="default" className="bg-green-100 text-green-800">
                      <CheckCircle className="w-3 h-3 mr-1" />
                      Tamamlandı
                    </Badge>
                  )}
                  {tableStatus.status === 'error' && (
                    <Badge variant="destructive">
                      <AlertCircle className="w-3 h-3 mr-1" />
                      Hata
                    </Badge>
                  )}
                  {tableStatus.status === 'idle' && (
                    <Badge variant="secondary">
                      <Clock className="w-3 h-3 mr-1" />
                      Beklemede
                    </Badge>
                  )}
                </div>

                {/* Progress Bar */}
                {tableStatus.status === 'running' && tableStatus.progress > 0 && (
                  <div className="space-y-2">
                    <Progress value={tableStatus.progress} className="h-2" />
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>
                        {syncProgress?.currentTableProgress?.processed.toLocaleString('tr-TR') || 0} / {syncProgress?.currentTableProgress?.total.toLocaleString('tr-TR') || 0}
                      </span>
                      <span>{tableStatus.progress}%</span>
                    </div>
                  </div>
                )}

                {/* Table Info */}
                <div className="text-xs text-gray-600 space-y-1">
                  {tableStatus.recordCount && (
                    <p>Toplam kayıt: {tableStatus.recordCount.toLocaleString('tr-TR')}</p>
                  )}
                  {tableStatus.lastSync && tableStatus.status !== 'running' && (
                    <p>Son sync: {tableStatus.lastSync.toLocaleTimeString('tr-TR')}</p>
                  )}
                </div>

                {/* Controls */}
                <div className="flex gap-2">
                  {tableStatus.status === 'running' ? (
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleStopTableSync(tableName)}
                      disabled={!isCurrentTable} // Only allow stopping current table
                      className="flex-1"
                    >
                      <Square className="w-3 h-3 mr-2" />
                      Durdur
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTableSync(tableName)}
                      disabled={isLocked || !tableStatus.enabled || isGlobalSyncRunning}
                      className="flex-1"
                    >
                      <Play className="w-3 h-3 mr-2" />
                      Başlat
                    </Button>
                  )}

                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={isLocked || tableStatus.status === 'running'}
                    title="Tabloyu yeniden sync et"
                  >
                    <RotateCcw className="w-3 h-3" />
                  </Button>
                </div>

                {/* Lock Status */}
                {isLocked && (
                  <div className="text-xs text-orange-600 bg-orange-50 p-2 rounded">
                    <Lock className="w-3 h-3 inline mr-1" />
                    {isCurrentTable 
                      ? 'Aktif olarak sync ediliyor'
                      : 'Diğer sync işlemi nedeniyle kilitli'
                    }
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle>Tablo Özeti</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-2xl font-bold text-blue-600">
                {tableStatuses.filter(t => t.status === 'running').length}
              </p>
              <p className="text-sm text-gray-600">Çalışıyor</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600">
                {tableStatuses.filter(t => t.status === 'completed').length}
              </p>
              <p className="text-sm text-gray-600">Tamamlandı</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-600">
                {tableStatuses.filter(t => t.status === 'idle').length}
              </p>
              <p className="text-sm text-gray-600">Beklemede</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600">
                {tableStatuses.filter(t => t.status === 'error').length}
              </p>
              <p className="text-sm text-gray-600">Hata</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}