'use client';

import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Activity, Clock, CheckCircle, AlertCircle } from 'lucide-react';

interface SyncProgressProps {
  progress: {
    processed: number;
    total: number;
    percentage: number;
  };
  currentTable?: string;
  stage?: string;
  display?: {
    statusText?: string;
    stageText?: string;
    progressText?: string;
    percentageText?: string;
    durationText?: string;
    currentTableText?: string;
  };
  className?: string;
}

export const SyncProgress = ({
  progress,
  currentTable,
  stage,
  display,
  className = '',
}: SyncProgressProps) => {
  const getStageIcon = (stage?: string) => {
    switch (stage) {
      case 'STARTING':
        return <Activity className="h-4 w-4 animate-pulse" />;
      case 'FETCHING_DATA':
        return <Activity className="h-4 w-4 animate-spin" />;
      case 'PROCESSING_TABLE':
        return <Activity className="h-4 w-4 animate-pulse" />;
      case 'COMPLETING':
        return <CheckCircle className="h-4 w-4" />;
      case 'FAILED':
        return <AlertCircle className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  const getProgressColor = (percentage: number) => {
    if (percentage < 25) return 'bg-blue-500';
    if (percentage < 50) return 'bg-yellow-500';
    if (percentage < 75) return 'bg-orange-500';
    return 'bg-green-500';
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Stage and Status */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {getStageIcon(stage)}
          <span className="font-medium">
            {display?.stageText || stage || 'Hazırlanıyor...'}
          </span>
        </div>
        <Badge variant="secondary">
          {display?.percentageText || `${progress.percentage}%`}
        </Badge>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <Progress
          value={progress.percentage}
          className="h-3"
        />
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            {display?.progressText || 
              `${progress.processed.toLocaleString('tr-TR')} / ${progress.total.toLocaleString('tr-TR')} kayıt`
            }
          </span>
          {display?.durationText && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {display.durationText}
            </span>
          )}
        </div>
      </div>

      {/* Current Table Info */}
      {currentTable && (
        <div className="p-3 bg-muted/50 rounded-lg">
          <div className="flex items-center gap-2 text-sm">
            <Activity className="h-3 w-3" />
            <span className="font-medium">Şu anda işleniyor:</span>
            <code className="bg-background px-2 py-1 rounded text-xs">
              {display?.currentTableText || currentTable}
            </code>
          </div>
        </div>
      )}

      {/* Granular Progress Info */}
      {progress.processed > 0 && progress.total > 0 && (
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="p-2 bg-blue-50 rounded-lg">
            <div className="text-lg font-bold text-blue-600">
              {Math.round((progress.processed / 1500) * 1500).toLocaleString('tr-TR')}
            </div>
            <div className="text-xs text-blue-600">İşlenen Kayıt</div>
          </div>
          <div className="p-2 bg-gray-50 rounded-lg">
            <div className="text-lg font-bold text-gray-600">
              {progress.total.toLocaleString('tr-TR')}
            </div>
            <div className="text-xs text-gray-600">Toplam Kayıt</div>
          </div>
          <div className="p-2 bg-green-50 rounded-lg">
            <div className="text-lg font-bold text-green-600">
              {Math.max(0, progress.total - progress.processed).toLocaleString('tr-TR')}
            </div>
            <div className="text-xs text-green-600">Kalan Kayıt</div>
          </div>
        </div>
      )}
    </div>
  );
};