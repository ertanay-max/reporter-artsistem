'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  Calendar, 
  RefreshCw, 
  Play, 
  Pause, 
  Square, 
  AlertTriangle,
  TrendingUp,
  Clock,
  Database
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { tr } from 'date-fns/locale';

export interface QuarterlyProgress {
  totalQuarters: 144;
  completedQuarters: number;
  currentQuarter: string | null; // "2024 Q3"
  currentTable: 'satislar' | 'alislar' | null;
  emptyQuarters: Array<{
    year: number;
    quarter: number;
    tableName: string;
    recordCount: number;
  }>;
  processingSpeed: number; // quarters per minute
  estimatedCompletion: Date | null;
  status: 'idle' | 'running' | 'paused' | 'completed' | 'failed';
  failedQuarters: Array<{
    year: number;
    quarter: number;
    tableName: string;
    error: string;
  }>;
  processingDetails?: {
    startTime: Date;
    currentQuarterStartTime: Date;
    totalRecordsProcessed: number;
  };
}

export interface QuarterlyMigrationPanelProps {
  progress: QuarterlyProgress;
  onStartMigration: () => Promise<void>;
  onPauseMigration: () => Promise<void>;
  onResumeMigration: () => Promise<void>;
  onStopMigration: () => Promise<void>;
  loading?: boolean;
}

const STATUS_CONFIG = {
  idle: {
    color: 'bg-muted text-muted-foreground',
    icon: Database,
    label: 'Hazır'
  },
  running: {
    color: 'bg-primary/10 text-primary',
    icon: RefreshCw,
    label: 'İşleniyor'
  },
  paused: {
    color: 'bg-accent text-accent-foreground',
    icon: Pause,
    label: 'Duraklatıldı'
  },
  completed: {
    color: 'bg-primary/20 text-primary',
    icon: TrendingUp,
    label: 'Tamamlandı'
  },
  failed: {
    color: 'bg-destructive/10 text-destructive',
    icon: AlertTriangle,
    label: 'Başarısız'
  }
};

export function QuarterlyMigrationPanel({
  progress,
  onStartMigration,
  onPauseMigration,
  onResumeMigration,
  onStopMigration,
  loading = false
}: QuarterlyMigrationPanelProps) {
  const [isProcessing, setIsProcessing] = useState(false);

  const progressPercent = Math.round((progress.completedQuarters / progress.totalQuarters) * 100);
  const statusConfig = STATUS_CONFIG[progress.status];
  const StatusIcon = statusConfig.icon;

  const handleStartMigration = async () => {
    setIsProcessing(true);
    try {
      await onStartMigration();
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePauseMigration = async () => {
    setIsProcessing(true);
    try {
      await onPauseMigration();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResumeMigration = async () => {
    setIsProcessing(true);
    try {
      await onResumeMigration();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleStopMigration = async () => {
    setIsProcessing(true);
    try {
      await onStopMigration();
    } finally {
      setIsProcessing(false);
    }
  };

  const formatElapsedTime = () => {
    if (!progress.processingDetails?.startTime) return null;
    return formatDistanceToNow(progress.processingDetails.startTime, { 
      locale: tr,
      addSuffix: true 
    });
  };

  const formatEstimatedTime = () => {
    if (!progress.estimatedCompletion) return '--';
    return formatDistanceToNow(progress.estimatedCompletion, { locale: tr });
  };

  return (
    <Card className="p-6">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Çeyreklik Veri Migrasyonu (2007-2025)
          </div>
          <Badge className={statusConfig.color}>
            <StatusIcon className={`w-4 h-4 mr-1 ${progress.status === 'running' ? 'animate-spin' : ''}`} />
            {statusConfig.label}
          </Badge>
        </CardTitle>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Main Progress Section */}
        <div className="text-center space-y-4">
          {progress.status === 'idle' && (
            <Button 
              size="lg" 
              onClick={handleStartMigration}
              disabled={loading || isProcessing}
              className="px-8 py-4 text-lg"
            >
              <Play className="w-5 h-5 mr-2" />
              🚀 Başlat Çeyreklik Göç
            </Button>
          )}

          <div className="space-y-2">
            <Progress value={progressPercent} className="w-full h-4" />
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">
                {progress.completedQuarters}/144 Çeyrek
              </div>
              <div className="text-sm text-muted-foreground">
                %{progressPercent} Tamamlandı
              </div>
            </div>
          </div>
        </div>

        {/* Current Operation */}
        {progress.currentQuarter && progress.status === 'running' && (
          <div className="bg-primary/5 p-4 rounded-lg border-l-4 border-primary">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <RefreshCw className="w-5 h-5 animate-spin text-primary" />
                <div>
                  <div className="font-medium text-foreground">
                    {progress.currentQuarter} {progress.currentTable === 'satislar' ? 'Satışlar' : 'Alışlar'} işleniyor...
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {formatElapsedTime() && `Başladı: ${formatElapsedTime()}`}
                  </div>
                </div>
              </div>
              {progress.processingSpeed > 0 && (
                <div className="text-right">
                  <div className="text-sm font-medium text-primary">
                    {progress.processingSpeed.toFixed(1)} çeyrek/dk
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Statistics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-primary/5 rounded-lg border">
            <div className="text-2xl font-bold text-primary">
              {progress.completedQuarters}
            </div>
            <div className="text-xs text-primary font-medium">Tamamlanan</div>
          </div>
          
          <div className="text-center p-4 bg-accent rounded-lg border">
            <div className="text-2xl font-bold text-accent-foreground">
              {progress.emptyQuarters.length}
            </div>
            <div className="text-xs text-accent-foreground font-medium">Boş Dönem</div>
          </div>
          
          <div className="text-center p-4 bg-primary/5 rounded-lg border">
            <div className="text-2xl font-bold text-primary">
              {progress.processingSpeed.toFixed(1)}
            </div>
            <div className="text-xs text-primary font-medium">Çeyrek/Dakika</div>
          </div>
          
          <div className="text-center p-4 bg-muted rounded-lg border">
            <div className="text-lg font-bold text-foreground">
              {formatEstimatedTime()}
            </div>
            <div className="text-xs text-muted-foreground font-medium">Tahmini Süre</div>
          </div>
        </div>

        {/* Error Summary */}
        {progress.failedQuarters.length > 0 && (
          <div className="bg-destructive/5 p-4 rounded-lg border-l-4 border-destructive">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              <span className="font-medium text-destructive">
                {progress.failedQuarters.length} Çeyrek Başarısız
              </span>
            </div>
            <div className="text-sm text-destructive/80">
              Son hata: {progress.failedQuarters[progress.failedQuarters.length - 1]?.error}
            </div>
          </div>
        )}

        {/* Control Buttons */}
        <div className="flex gap-3 justify-center">
          {progress.status === 'running' && (
            <>
              <Button 
                variant="outline" 
                onClick={handlePauseMigration}
                disabled={isProcessing}
              >
                <Pause className="w-4 h-4 mr-2" />
                Duraklat
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleStopMigration}
                disabled={isProcessing}
              >
                <Square className="w-4 h-4 mr-2" />
                Durdur
              </Button>
            </>
          )}
          
          {progress.status === 'paused' && (
            <>
              <Button 
                onClick={handleResumeMigration}
                disabled={isProcessing}
              >
                <Play className="w-4 h-4 mr-2" />
                Devam Et
              </Button>
              <Button 
                variant="destructive" 
                onClick={handleStopMigration}
                disabled={isProcessing}
              >
                <Square className="w-4 h-4 mr-2" />
                Durdur
              </Button>
            </>
          )}

          {(progress.status === 'completed' || progress.status === 'failed') && (
            <Button 
              onClick={handleStartMigration}
              disabled={isProcessing}
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Yeniden Başlat
            </Button>
          )}
        </div>

        {/* Performance Metrics (when running) */}
        {progress.status === 'running' && progress.processingDetails && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
            <div className="text-center">
              <div className="text-lg font-semibold text-foreground">
                {formatElapsedTime()}
              </div>
              <div className="text-xs text-muted-foreground">Toplam Süre</div>
            </div>
            
            <div className="text-center">
              <div className="text-lg font-semibold text-foreground">
                {progress.processingDetails.totalRecordsProcessed.toLocaleString('tr-TR')}
              </div>
              <div className="text-xs text-muted-foreground">İşlenen Kayıt</div>
            </div>
            
            <div className="text-center">
              <div className="text-lg font-semibold text-foreground">
                {Math.round((progress.totalQuarters - progress.completedQuarters) / (progress.processingSpeed || 1))} dk
              </div>
              <div className="text-xs text-muted-foreground">Kalan Süre</div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}