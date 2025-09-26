'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  RefreshCw, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  Clock,
  TrendingUp,
  TrendingDown,
  Activity,
  Database,
  RotateCcw
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';
import type { QuarterlyProgress } from './QuarterlyMigrationPanel';

interface CurrentOperation {
  quarter: string;
  table: 'satislar' | 'alislar';
  progress: number;
  recordCount: number;
  startedAt: Date;
  estimatedDuration?: number;
}

interface QuarterlyProgressTrackerProps {
  progress: QuarterlyProgress;
  currentOperation?: CurrentOperation;
  onRetryFailed?: (year: number, quarter: number, tableName: string) => Promise<void>;
  className?: string;
}

const TABLE_DISPLAY_NAMES = {
  'alislar': 'Alışlar',
  'satislar': 'Satışlar'
};

export function QuarterlyProgressTracker({
  progress,
  currentOperation,
  onRetryFailed,
  className
}: QuarterlyProgressTrackerProps) {
  const [expandedSection, setExpandedSection] = useState<'empty' | 'failed' | null>(null);

  const remainingQuarters = progress.totalQuarters - progress.completedQuarters;
  const successRate = progress.totalQuarters > 0 
    ? Math.round((progress.completedQuarters / progress.totalQuarters) * 100) 
    : 0;

  const formatTimeAgo = (date: Date) => {
    return formatDistanceToNow(date, { locale: tr, addSuffix: true });
  };

  const getSpeedTrend = () => {
    // Simple logic: if speed > 2 quarters/minute, it's good
    if (progress.processingSpeed > 2) return 'good';
    if (progress.processingSpeed > 1) return 'average';
    return 'slow';
  };

  const speedTrend = getSpeedTrend();
  const SpeedIcon = speedTrend === 'good' ? TrendingUp : speedTrend === 'average' ? Activity : TrendingDown;
  const speedColor = speedTrend === 'good' ? 'text-primary' : speedTrend === 'average' ? 'text-accent-foreground' : 'text-destructive';

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Overview Progress Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-primary">
                {progress.completedQuarters}
              </div>
              <div className="text-sm text-muted-foreground">Tamamlanan Çeyrekler</div>
            </div>
            <CheckCircle className="w-8 h-8 text-primary" />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-accent-foreground">
                {progress.emptyQuarters.length}
              </div>
              <div className="text-sm text-muted-foreground">Boş Çeyrekler</div>
            </div>
            <AlertTriangle className="w-8 h-8 text-accent-foreground" />
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-destructive">
                {progress.failedQuarters.length}
              </div>
              <div className="text-sm text-muted-foreground">Başarısız</div>
            </div>
            <XCircle className="w-8 h-8 text-destructive" />
          </div>
        </Card>
      </div>

      {/* Current Operation Detail */}
      {currentOperation && progress.status === 'running' && (
        <Card className="p-4">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <RefreshCw className="w-5 h-5 animate-spin text-primary" />
              Güncel İşlem
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <div className="font-medium text-lg">
                  {currentOperation.quarter}
                </div>
                <div className="text-sm text-muted-foreground">
                  {TABLE_DISPLAY_NAMES[currentOperation.table]} - {currentOperation.recordCount.toLocaleString('tr-TR')} kayıt
                </div>
                <div className="text-xs text-muted-foreground">
                  {formatTimeAgo(currentOperation.startedAt)} başladı
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-primary">
                  {currentOperation.progress}%
                </div>
                {currentOperation.estimatedDuration && (
                  <div className="text-xs text-muted-foreground">
                    ~{Math.round(currentOperation.estimatedDuration / 1000 / 60)} dk
                  </div>
                )}
              </div>
            </div>
            <Progress value={currentOperation.progress} className="h-3" />
          </CardContent>
        </Card>
      )}

      {/* Performance Metrics */}
      <Card className="p-4">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Activity className="w-5 h-5" />
            Performans Metrikleri
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <SpeedIcon className={`w-5 h-5 ${speedColor}`} />
                <div className={`text-xl font-bold ${speedColor}`}>
                  {progress.processingSpeed.toFixed(1)}
                </div>
              </div>
              <div className="text-xs text-muted-foreground">Çeyrek/Dakika</div>
            </div>

            <div className="text-center">
              <div className="text-xl font-bold text-primary">
                {successRate}%
              </div>
              <div className="text-xs text-muted-foreground">Başarı Oranı</div>
            </div>

            <div className="text-center">
              <div className="text-xl font-bold text-foreground">
                {remainingQuarters}
              </div>
              <div className="text-xs text-muted-foreground">Kalan Çeyrek</div>
            </div>

            <div className="text-center">
              <div className="text-xl font-bold text-muted-foreground">
                {progress.estimatedCompletion 
                  ? formatDistanceToNow(progress.estimatedCompletion, { locale: tr })
                  : '--'
                }
              </div>
              <div className="text-xs text-muted-foreground">Tahmini Süre</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Empty Quarters Section */}
      {progress.emptyQuarters.length > 0 && (
        <Card className="p-4">
          <CardHeader className="pb-3">
            <CardTitle 
              className="flex items-center justify-between cursor-pointer text-lg"
              onClick={() => setExpandedSection(expandedSection === 'empty' ? null : 'empty')}
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-accent-foreground" />
                Boş Çeyrekler ({progress.emptyQuarters.length})
              </div>
              <Button variant="ghost" size="sm">
                {expandedSection === 'empty' ? 'Gizle' : 'Göster'}
              </Button>
            </CardTitle>
          </CardHeader>
          {expandedSection === 'empty' && (
            <CardContent>
              <ScrollArea className="h-40">
                <div className="space-y-2">
                  {progress.emptyQuarters.map((quarter, index) => (
                    <div 
                      key={`${quarter.year}-${quarter.quarter}-${quarter.tableName}`}
                      className="flex items-center justify-between p-2 bg-accent rounded-lg border">
                    >
                      <div className="flex items-center gap-3">
                        <Database className="w-4 h-4 text-accent-foreground" />
                        <div>
                          <div className="font-medium text-sm">
                            {quarter.year} Q{quarter.quarter} - {TABLE_DISPLAY_NAMES[quarter.tableName]}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {quarter.recordCount} kayıt bulundu
                          </div>
                        </div>
                      </div>
                      <Badge variant="secondary" className="text-accent-foreground bg-accent/20">
                        Boş
                      </Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          )}
        </Card>
      )}

      {/* Failed Quarters Section */}
      {progress.failedQuarters.length > 0 && (
        <Card className="p-4">
          <CardHeader className="pb-3">
            <CardTitle 
              className="flex items-center justify-between cursor-pointer text-lg"
              onClick={() => setExpandedSection(expandedSection === 'failed' ? null : 'failed')}
            >
              <div className="flex items-center gap-2">
                <XCircle className="w-5 h-5 text-destructive" />
                Başarısız Çeyrekler ({progress.failedQuarters.length})
              </div>
              <Button variant="ghost" size="sm">
                {expandedSection === 'failed' ? 'Gizle' : 'Göster'}
              </Button>
            </CardTitle>
          </CardHeader>
          {expandedSection === 'failed' && (
            <CardContent>
              <ScrollArea className="h-40">
                <div className="space-y-2">
                  {progress.failedQuarters.map((quarter, index) => (
                    <div 
                      key={`${quarter.year}-${quarter.quarter}-${quarter.tableName}`}
                      className="flex items-center justify-between p-3 bg-destructive/5 rounded-lg border">
                    >
                      <div className="flex items-center gap-3 flex-1">
                        <XCircle className="w-4 h-4 text-destructive" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium text-sm">
                            {quarter.year} Q{quarter.quarter} - {TABLE_DISPLAY_NAMES[quarter.tableName]}
                          </div>
                          <div className="text-xs text-destructive/80 truncate">
                            {quarter.error}
                          </div>
                        </div>
                      </div>
                      {onRetryFailed && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => onRetryFailed(quarter.year, quarter.quarter, quarter.tableName)}
                          className="ml-2"
                        >
                          <RotateCcw className="w-3 h-3 mr-1" />
                          Tekrar
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          )}
        </Card>
      )}

      {/* Summary Status */}
      <Card className="p-4 bg-gradient-to-r from-primary/5 to-accent/10">
        <CardContent className="pt-6">
          <div className="text-center space-y-2">
            <div className="text-lg font-medium text-foreground">
              Migration Durumu
            </div>
            <div className="text-3xl font-bold text-primary">
              {progress.completedQuarters} / {progress.totalQuarters}
            </div>
            <Progress value={(progress.completedQuarters / progress.totalQuarters) * 100} className="h-3 mb-2" />
            <div className="text-sm text-muted-foreground">
              {progress.status === 'running' && 'İşlem devam ediyor...'}
              {progress.status === 'paused' && 'İşlem duraklatıldı'}
              {progress.status === 'completed' && 'Migrasyon tamamlandı!'}
              {progress.status === 'failed' && 'İşlem başarısız oldu'}
              {progress.status === 'idle' && 'Migrasyon başlatılmayı bekliyor'}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}