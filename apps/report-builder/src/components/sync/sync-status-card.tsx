'use client';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Play, 
  Pause, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Activity,
  LucideIcon 
} from 'lucide-react';

interface SyncTable {
  key: string;
  name: string;
  description: string;
  icon: LucideIcon;
  estimatedRecords: string;
  syncType: string;
}

interface SyncStatusCardProps {
  table: SyncTable;
  syncStatus: any;
  currentTable?: string;
  onStartSync: () => void;
  disabled?: boolean;
}

export const SyncStatusCard = ({
  table,
  syncStatus,
  currentTable,
  onStartSync,
  disabled = false,
}: SyncStatusCardProps) => {
  const isCurrentTable = currentTable === table.key;
  const isRunning = syncStatus?.sync?.status === 'RUNNING';
  const currentProgress = isCurrentTable ? syncStatus?.sync?.currentTableProgress : null;
  const overallProgress = syncStatus?.sync?.overallProgress;

  // Determine table status
  const getTableStatus = () => {
    if (isRunning && isCurrentTable) {
      return {
        status: 'running',
        text: 'İşleniyor',
        color: 'bg-blue-500',
        icon: Activity,
        variant: 'default' as const
      };
    } else if (isRunning) {
      return {
        status: 'waiting',
        text: 'Bekliyor',
        color: 'bg-yellow-500',
        icon: Clock,
        variant: 'secondary' as const
      };
    } else if (syncStatus?.sync?.status === 'COMPLETED') {
      return {
        status: 'completed',
        text: 'Tamamlandı',
        color: 'bg-green-500',
        icon: CheckCircle,
        variant: 'success' as const
      };
    } else if (syncStatus?.sync?.status === 'FAILED') {
      return {
        status: 'failed',
        text: 'Başarısız',
        color: 'bg-red-500',
        icon: AlertCircle,
        variant: 'destructive' as const
      };
    } else {
      return {
        status: 'idle',
        text: 'Beklemede',
        color: 'bg-gray-500',
        icon: Pause,
        variant: 'outline' as const
      };
    }
  };

  const tableStatus = getTableStatus();
  const IconComponent = table.icon;
  const StatusIconComponent = tableStatus.icon;

  return (
    <Card className={`p-4 transition-all hover:shadow-md ${isCurrentTable ? 'ring-2 ring-blue-500' : ''}`}>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <IconComponent className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold">{table.name}</h3>
              <p className="text-xs text-muted-foreground">{table.description}</p>
            </div>
          </div>
          
          <Badge variant={tableStatus.variant}>
            <StatusIconComponent className="h-3 w-3 mr-1" />
            {tableStatus.text}
          </Badge>
        </div>

        {/* Progress Bar (if running) */}
        {isCurrentTable && currentProgress && (
          <div className="space-y-2">
            <Progress value={currentProgress.percentage} className="h-2" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {currentProgress.processed.toLocaleString('tr-TR')} / {currentProgress.total.toLocaleString('tr-TR')} kayıt
              </span>
              <span>{currentProgress.percentage}%</span>
            </div>
          </div>
        )}

        {/* Table Info */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Tahmini Kayıt:</span>
            <span className="font-medium">{table.estimatedRecords}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Sync Türü:</span>
            <span className="font-medium">{table.syncType}</span>
          </div>
        </div>

        {/* Last Sync Info */}
        {!isRunning && (
          <div className="p-2 bg-muted/30 rounded text-xs text-muted-foreground">
            Son sync: {syncStatus?.sync?.endTime ? 
              new Date(syncStatus.sync.endTime).toLocaleString('tr-TR') : 
              'Henüz sync yapılmadı'
            }
          </div>
        )}

        {/* Manual Sync Button (for individual table) */}
        <Button
          onClick={onStartSync}
          disabled={disabled || isRunning}
          variant={isCurrentTable ? "default" : "outline"}
          size="sm"
          className="w-full"
        >
          {isRunning ? (
            <>
              <Activity className="h-3 w-3 mr-2 animate-pulse" />
              {isCurrentTable ? 'İşleniyor...' : 'Sırada'}
            </>
          ) : (
            <>
              <Play className="h-3 w-3 mr-2" />
              Sync Başlat
            </>
          )}
        </Button>
      </div>
    </Card>
  );
};