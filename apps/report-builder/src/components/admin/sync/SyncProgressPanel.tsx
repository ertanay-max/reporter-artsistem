'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Button } from '@/components/ui/button';
import { 
  Activity, 
  Database, 
  Clock, 
  TrendingUp, 
  Zap, 
  CheckCircle, 
  AlertTriangle,
  Wifi,
  WifiOff,
  Server,
  Globe,
  Calendar,
  BarChart3,
  Timer,
  Target
} from 'lucide-react';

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
  currentBatch?: {
    year: number;
    startQuarter: number;
    endQuarter: number;
    strategy: 'DROP' | 'REPLACE';
  };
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
  statistics?: {
    totalRecordsProcessed: number;
    averageProcessingRate: number;
    estimatedCompletion?: string;
  };
  quarterly?: QuarterlyProgress;
}

interface ConnectionStatus {
  connected: boolean;
  reconnectAttempts: number;
}

interface SyncProgressPanelProps {
  syncProgress: SyncProgress | null;
  connectionStatus: ConnectionStatus;
}

export function SyncProgressPanel({ syncProgress, connectionStatus }: SyncProgressPanelProps) {
  const isRunning = syncProgress?.status === 'RUNNING';
  const hasErrors = syncProgress?.errors && syncProgress.errors.length > 0;
  const hasWarnings = syncProgress?.warnings && syncProgress.warnings.length > 0;
  const isQuarterlyMode = Boolean(syncProgress?.quarterly);
  const quarterlyProgress = syncProgress?.quarterly;
  
  const TABLE_DISPLAY_NAMES = {
    'alislar': 'Alışlar',
    'satislar': 'Satışlar'
  };

  // Calculate performance metrics
  const getPerformanceMetrics = () => {
    if (!syncProgress || !isRunning) return null;

    const duration = Date.now() - new Date(syncProgress.startTime).getTime();
    const durationInSeconds = duration / 1000;
    const processedRecords = syncProgress.overallProgress.processed;
    const recordsPerSecond = durationInSeconds > 0 ? processedRecords / durationInSeconds : 0;
    const recordsPerMinute = recordsPerSecond * 60;

    return {
      duration: durationInSeconds,
      recordsPerSecond: recordsPerSecond.toFixed(1),
      recordsPerMinute: Math.round(recordsPerMinute),
      estimatedRemaining: syncProgress.overallProgress.percentage > 0 ? 
        ((100 - syncProgress.overallProgress.percentage) / syncProgress.overallProgress.percentage) * durationInSeconds : 0
    };
  };

  const performanceMetrics = getPerformanceMetrics();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Main Progress Card */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              {isQuarterlyMode ? (
                <Calendar className={`w-5 h-5 ${isRunning ? 'animate-pulse text-blue-600' : 'text-gray-500'}`} />
              ) : (
                <Activity className={`w-5 h-5 ${isRunning ? 'animate-pulse text-blue-600' : 'text-gray-500'}`} />
              )}
              {isQuarterlyMode ? 'Çeyreklik Migrasyon Durumu' : 'Sync İlerleme Durumu'}
            </span>
            {isQuarterlyMode && quarterlyProgress && (
              <Badge variant="outline" className="text-sm">
                {quarterlyProgress.currentBatch?.strategy} Stratejisi - {quarterlyProgress.currentBatch?.year}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {isRunning ? (
            <div className="space-y-4">
              {isQuarterlyMode && quarterlyProgress ? (
                <>
                  {/* Quarterly Overall Progress */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">Çeyreklik İlerleme</span>
                      <span className="text-sm text-gray-600">
                        {Math.round((quarterlyProgress.completedQuarters / quarterlyProgress.totalQuarters) * 100)}%
                      </span>
                    </div>
                    <Progress value={(quarterlyProgress.completedQuarters / quarterlyProgress.totalQuarters) * 100} className="h-3" />
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>{quarterlyProgress.completedQuarters} / {quarterlyProgress.totalQuarters} çeyrek</span>
                      <span>{syncProgress.display.durationText}</span>
                    </div>
                  </div>

                  {/* Current Quarter Progress */}
                  <div className="space-y-2 pt-2 border-t">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">
                        Mevcut: {quarterlyProgress.currentQuarter} - {TABLE_DISPLAY_NAMES[quarterlyProgress.currentTable]}
                      </span>
                      <span className="text-sm text-gray-600">
                        {quarterlyProgress.processingSpeed.toFixed(1)} çeyrek/dk
                      </span>
                    </div>
                    {quarterlyProgress.estimatedCompletion && (
                      <div className="text-xs text-gray-600 flex items-center gap-1">
                        <Timer className="w-3 h-3" />
                        Tahmini bitiş: {new Date(quarterlyProgress.estimatedCompletion).toLocaleString('tr-TR')}
                      </div>
                    )}
                  </div>

                  {/* Quarterly Statistics */}
                  <div className="grid grid-cols-4 gap-4 pt-2 border-t">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">{quarterlyProgress.successfulQuarters}</p>
                      <p className="text-xs text-gray-600">Başarılı</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-red-600">{quarterlyProgress.emptyQuarters}</p>
                      <p className="text-xs text-gray-600">Boş</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-orange-600">{quarterlyProgress.failedQuarters}</p>
                      <p className="text-xs text-gray-600">Hata</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-600">
                        {quarterlyProgress.totalQuarters - quarterlyProgress.completedQuarters}
                      </p>
                      <p className="text-xs text-gray-600">Kalan</p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  {/* Standard Overall Progress */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">Genel İlerleme</span>
                      <span className="text-sm text-gray-600">
                        {syncProgress.display.percentageText}
                      </span>
                    </div>
                    <Progress value={syncProgress.overallProgress.percentage} className="h-3" />
                    <div className="flex justify-between text-xs text-gray-600">
                      <span>{syncProgress.display.progressText}</span>
                      <span>{syncProgress.display.durationText}</span>
                    </div>
                  </div>

                  {/* Current Table Progress */}
                  {syncProgress.currentTable && syncProgress.currentTableProgress.total > 0 && (
                    <div className="space-y-2 pt-2 border-t">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">
                          Mevcut Tablo: {syncProgress.currentTable}
                        </span>
                        <span className="text-sm text-gray-600">
                          {syncProgress.currentTableProgress.percentage}%
                        </span>
                      </div>
                      <Progress value={syncProgress.currentTableProgress.percentage} className="h-2" />
                      <div className="text-xs text-gray-600">
                        {syncProgress.currentTableProgress.processed.toLocaleString('tr-TR')} / {syncProgress.currentTableProgress.total.toLocaleString('tr-TR')} kayıt
                      </div>
                    </div>
                  )}

                  {/* Tables Progress */}
                  <div className="grid grid-cols-3 gap-4 pt-2 border-t">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">{syncProgress.completedTables}</p>
                      <p className="text-xs text-gray-600">Tamamlandı</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-blue-600">
                        {syncProgress.currentTable ? 1 : 0}
                      </p>
                      <p className="text-xs text-gray-600">İşlemde</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-600">
                        {syncProgress.totalTables - syncProgress.completedTables - (syncProgress.currentTable ? 1 : 0)}
                      </p>
                      <p className="text-xs text-gray-600">Beklemede</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="text-center py-8">
              {isQuarterlyMode ? (
                <Calendar className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              ) : (
                <Database className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              )}
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                {isQuarterlyMode ? 'Çeyreklik Migrasyon Bekleniyor' : 'Sync İşlemi Bekleniyor'}
              </h3>
              <p className="text-gray-600 mb-4">
                {syncProgress?.display?.statusText || 
                  (isQuarterlyMode ? 'Henüz bir çeyreklik migrasyon başlatılmamış' : 'Henüz bir sync işlemi başlatılmamış')}
              </p>
              {syncProgress?.endTime && (
                <p className="text-sm text-gray-500">
                  Son {isQuarterlyMode ? 'migrasyon' : 'sync'}: {new Date(syncProgress.endTime).toLocaleString('tr-TR')}
                </p>
              )}
              {isQuarterlyMode && quarterlyProgress && (
                <div className="mt-4 p-4 bg-gray-50 rounded-lg max-w-md mx-auto">
                  <p className="text-sm text-gray-700 mb-2">Son çeyreklik migrasyon özeti:</p>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="text-center">
                      <div className="font-semibold text-green-600">{quarterlyProgress.successfulQuarters}</div>
                      <div className="text-gray-600">Başarılı</div>
                    </div>
                    <div className="text-center">
                      <div className="font-semibold text-red-600">{quarterlyProgress.emptyQuarters}</div>
                      <div className="text-gray-600">Boş</div>
                    </div>
                    <div className="text-center">
                      <div className="font-semibold text-orange-600">{quarterlyProgress.failedQuarters}</div>
                      <div className="text-gray-600">Hata</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Performance Metrics */}
      {isRunning && performanceMetrics && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              {isQuarterlyMode ? 'Çeyreklik Performans' : 'Performans Metrikleri'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isQuarterlyMode && quarterlyProgress ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-blue-50 rounded-lg">
                    <BarChart3 className="w-6 h-6 mx-auto mb-2 text-blue-600" />
                    <p className="text-lg font-semibold text-blue-900">
                      {quarterlyProgress.processingSpeed.toFixed(1)}
                    </p>
                    <p className="text-xs text-blue-700">çeyrek/dakika</p>
                  </div>
                  
                  <div className="text-center p-3 bg-green-50 rounded-lg">
                    <Target className="w-6 h-6 mx-auto mb-2 text-green-600" />
                    <p className="text-lg font-semibold text-green-900">
                      {quarterlyProgress.successfulQuarters > 0 ? 
                        Math.round((quarterlyProgress.successfulQuarters / quarterlyProgress.completedQuarters) * 100) : 0}%
                    </p>
                    <p className="text-xs text-green-700">başarı oranı</p>
                  </div>
                </div>

                <div className="pt-2 border-t text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Toplam süre:</span>
                    <span className="font-medium">{syncProgress.display.durationText}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Kalan çeyrek:</span>
                    <span className="font-medium">{quarterlyProgress.totalQuarters - quarterlyProgress.completedQuarters}</span>
                  </div>
                  {quarterlyProgress.estimatedCompletion && (
                    <div className="flex justify-between">
                      <span className="text-gray-600">Tahmini bitiş:</span>
                      <span className="font-medium">{new Date(quarterlyProgress.estimatedCompletion).toLocaleTimeString('tr-TR')}</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-3 bg-blue-50 rounded-lg">
                    <Zap className="w-6 h-6 mx-auto mb-2 text-blue-600" />
                    <p className="text-lg font-semibold text-blue-900">
                      {performanceMetrics.recordsPerSecond}
                    </p>
                    <p className="text-xs text-blue-700">kayıt/saniye</p>
                  </div>
                  
                  <div className="text-center p-3 bg-green-50 rounded-lg">
                    <Clock className="w-6 h-6 mx-auto mb-2 text-green-600" />
                    <p className="text-lg font-semibold text-green-900">
                      {Math.floor(performanceMetrics.estimatedRemaining / 60)}dk
                    </p>
                    <p className="text-xs text-green-700">tahmini kalan</p>
                  </div>
                </div>

                <div className="pt-2 border-t text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Toplam süre:</span>
                    <span className="font-medium">{syncProgress.display.durationText}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Dakikada kayıt:</span>
                    <span className="font-medium">{performanceMetrics.recordsPerMinute.toLocaleString('tr-TR')}</span>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Connection Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {connectionStatus.connected ? (
              <Wifi className="w-5 h-5 text-green-600" />
            ) : (
              <WifiOff className="w-5 h-5 text-red-600" />
            )}
            Bağlantı Durumu
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            {/* WebSocket Status */}
            <div className="flex items-center justify-between">
              <span className="text-sm">WebSocket</span>
              <Badge variant={connectionStatus.connected ? "default" : "secondary"} 
                     className={connectionStatus.connected ? "bg-green-100 text-green-800" : ""}>
                {connectionStatus.connected ? 'Bağlı' : 'Bağlantısız'}
              </Badge>
            </div>

            {/* Reconnection Attempts */}
            {!connectionStatus.connected && connectionStatus.reconnectAttempts > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-sm">Yeniden bağlanma</span>
                <Badge variant="outline" className="text-orange-600">
                  {connectionStatus.reconnectAttempts} deneme
                </Badge>
              </div>
            )}

            {/* Real-time Updates */}
            <div className="pt-2 border-t">
              <div className="flex items-center gap-2 text-sm">
                {connectionStatus.connected ? (
                  <>
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="text-green-800">Gerçek zamanlı güncellemeler aktif</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-orange-600" />
                    <span className="text-orange-800">Manuel yenileme gerekli</span>
                  </>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* System Status */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Server className="w-5 h-5" />
            Sistem Durumu
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Sync Service */}
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              {isQuarterlyMode ? (
                <Calendar className="w-8 h-8 mx-auto mb-2 text-blue-600" />
              ) : (
                <Activity className="w-8 h-8 mx-auto mb-2 text-blue-600" />
              )}
              <p className="text-sm font-medium text-blue-900">
                {isQuarterlyMode ? 'Migration Service' : 'Sync Service'}
              </p>
              <Badge variant="default" className="bg-blue-100 text-blue-800 mt-1">
                {isRunning ? 'Aktif' : 'Hazır'}
              </Badge>
            </div>

            {/* Database */}
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <Database className="w-8 h-8 mx-auto mb-2 text-green-600" />
              <p className="text-sm font-medium text-green-900">Database</p>
              <Badge variant="default" className="bg-green-100 text-green-800 mt-1">
                Bağlı
              </Badge>
            </div>

            {/* External API */}
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <Globe className="w-8 h-8 mx-auto mb-2 text-purple-600" />
              <p className="text-sm font-medium text-purple-900">External API</p>
              <Badge variant="default" className="bg-purple-100 text-purple-800 mt-1">
                Erişilebilir
              </Badge>
            </div>
          </div>

          {/* Issues Summary */}
          {(hasErrors || hasWarnings) && (
            <div className="mt-4 pt-4 border-t">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Aktif Durumlar</span>
                <div className="flex gap-2">
                  {hasErrors && (
                    <Badge variant="destructive">{syncProgress!.errors.length} Hata</Badge>
                  )}
                  {hasWarnings && (
                    <Badge variant="secondary">{syncProgress!.warnings.length} Uyarı</Badge>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}