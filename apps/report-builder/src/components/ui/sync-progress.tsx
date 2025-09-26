'use client';

import { Progress } from '@/components/ui/progress';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  RefreshCw, 
  CheckCircle, 
  XCircle, 
  Clock,
  Activity 
} from 'lucide-react';
import { SyncProgress } from '@/hooks/useTableSync';

interface SyncProgressCardProps {
  progress: SyncProgress;
  tableName: string;
  displayName: string;
}

export function SyncProgressCard({ progress, tableName, displayName }: SyncProgressCardProps) {
  const getStatusIcon = () => {
    switch (progress.status) {
      case 'starting':
        return <Clock className="h-4 w-4 text-orange-500" />;
      case 'running':
        return <RefreshCw className="h-4 w-4 text-blue-500 animate-spin" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  const getStatusText = () => {
    switch (progress.status) {
      case 'starting':
        return 'Başlatılıyor...';
      case 'running':
        return 'Senkronize ediliyor...';
      case 'completed':
        return 'Tamamlandı';
      case 'error':
        return 'Hata oluştu';
      default:
        return 'Bilinmiyor';
    }
  };

  const getStatusBadgeVariant = () => {
    switch (progress.status) {
      case 'starting':
        return 'outline';
      case 'running':
        return 'default';
      case 'completed':
        return 'outline';
      case 'error':
        return 'destructive';
      default:
        return 'outline';
    }
  };

  const getBadgeClassName = () => {
    switch (progress.status) {
      case 'starting':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      case 'running':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'completed':
        return 'bg-green-50 text-green-700 border-green-200';
      case 'error':
        return 'bg-red-50 text-red-700 border-red-200';
      default:
        return 'bg-gray-50 text-gray-700 border-gray-200';
    }
  };

  return (
    <Card className="p-4 border-primary/20 bg-primary/5">
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {getStatusIcon()}
            <span className="font-medium">{displayName}</span>
          </div>
          <Badge 
            variant={getStatusBadgeVariant()}
            className={getBadgeClassName()}
          >
            {getStatusText()}
          </Badge>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <Progress value={progress.progress} className="h-2" />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{Math.round(progress.progress)}% tamamlandı</span>
            {progress.currentRecord && progress.totalRecords && (
              <span>
                {progress.currentRecord.toLocaleString()} / {progress.totalRecords.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        {/* Message */}
        {progress.message && (
          <p className="text-sm text-muted-foreground">
            {progress.message}
          </p>
        )}

        {/* Error */}
        {progress.error && (
          <div className="p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
            <div className="flex items-start gap-2">
              <XCircle className="h-3 w-3 mt-0.5 flex-shrink-0" />
              <span>{progress.error}</span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

interface TableSyncProgressProps {
  progress: Map<string, SyncProgress>;
  tableDisplayNames: Record<string, string>;
}

export function TableSyncProgress({ progress, tableDisplayNames }: TableSyncProgressProps) {
  if (progress.size === 0) return null;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <Activity className="h-5 w-5" />
        Aktif Senkronizasyonlar
      </h3>
      
      <div className="grid gap-3">
        {Array.from(progress.entries()).map(([tableName, progressData]) => (
          <SyncProgressCard
            key={tableName}
            progress={progressData}
            tableName={tableName}
            displayName={tableDisplayNames[tableName] || tableName}
          />
        ))}
      </div>
    </div>
  );
}