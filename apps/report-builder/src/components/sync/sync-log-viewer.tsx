'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { 
  RefreshCw, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Activity,
  Database,
  Calendar,
  Timer,
  BarChart3,
  Filter,
  X
} from 'lucide-react';

interface SyncLogEntry {
  sessionId: string;
  startTime: string;
  endTime?: string;
  duration?: number;
  status: 'COMPLETED' | 'FAILED' | 'RUNNING' | 'IDLE';
  tablesProcessed: number;
  recordsInserted?: number;
  errors: string[];
  warnings: string[];
  success: boolean;
  statistics?: {
    recordsInserted?: number;
    recordsUpdated?: number;
    recordsDeleted?: number;
    tablesProcessed?: number;
    apiCallsSuccessful?: number;
    apiCallsFailed?: number;
  };
}

interface SyncLogViewerProps {
  tableFilter?: string;
  statusFilter?: 'SUCCESS' | 'FAILED' | null;
  title?: string;
}

export const SyncLogViewer = ({ 
  tableFilter, 
  statusFilter,
  title = "Son 7 Gün"
}: SyncLogViewerProps = {}) => {
  const [logs, setLogs] = useState<SyncLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTable, setSelectedTable] = useState<string>(tableFilter || 'all');
  const [selectedStatus, setSelectedStatus] = useState<string>(statusFilter || 'all');

  useEffect(() => {
    loadSyncLogs();
  }, [selectedTable, selectedStatus]);

  useEffect(() => {
    if (tableFilter) setSelectedTable(tableFilter);
    else setSelectedTable('all');
    if (statusFilter) setSelectedStatus(statusFilter);
    else setSelectedStatus('all');
  }, [tableFilter, statusFilter]);

  const loadSyncLogs = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // Build query parameters for filtering
      const params = new URLSearchParams();
      if (selectedStatus && selectedStatus !== 'all') params.append('status', selectedStatus);
      
      const url = (selectedTable && selectedTable !== 'all')
        ? `/api/sync/table-history/${selectedTable}?${params.toString()}`
        : `/api/sync/logs?${params.toString()}`;
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.success) {
        setLogs(data.data?.logs || []);
      } else {
        setError(data.message || 'Sync logları alınamadı');
      }
    } catch (err) {
      console.error('Sync logs error:', err);
      setError('Sunucu bağlantısı başarısız');
    } finally {
      setLoading(false);
    }
  };

  const formatDuration = (milliseconds?: number): string => {
    if (!milliseconds) return 'Devam ediyor';
    
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}sa ${minutes % 60}dk`;
    } else if (minutes > 0) {
      return `${minutes}dk ${seconds % 60}sn`;
    } else {
      return `${seconds}sn`;
    }
  };

  const getStatusBadge = (status: string, success?: boolean) => {
    switch (status) {
      case 'COMPLETED':
        return (
          <Badge variant={success ? 'default' : 'destructive'}>
            <CheckCircle className="h-3 w-3 mr-1" />
            {success ? 'Başarılı' : 'Tamamlandı'}
          </Badge>
        );
      case 'FAILED':
        return (
          <Badge variant="destructive">
            <AlertCircle className="h-3 w-3 mr-1" />
            Başarısız
          </Badge>
        );
      case 'RUNNING':
        return (
          <Badge variant="secondary">
            <Activity className="h-3 w-3 mr-1 animate-pulse" />
            Çalışıyor
          </Badge>
        );
      default:
        return (
          <Badge variant="outline">
            <Clock className="h-3 w-3 mr-1" />
            Beklemede
          </Badge>
        );
    }
  };

  if (loading) {
    return (
      <Card className="p-6">
        <div className="flex items-center justify-center">
          <RefreshCw className="h-5 w-5 animate-spin mr-2" />
          <span>Sync geçmişi yükleniyor...</span>
        </div>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="p-6 border-red-200 bg-red-50">
        <div className="flex items-center gap-2 text-red-700 mb-4">
          <AlertCircle className="h-4 w-4" />
          <span className="font-medium">Hata:</span>
          <span>{error}</span>
        </div>
        <Button variant="outline" onClick={loadSyncLogs} size="sm">
          <RefreshCw className="h-4 w-4 mr-2" />
          Tekrar Dene
        </Button>
      </Card>
    );
  }

  if (logs.length === 0) {
    return (
      <Card className="p-6">
        <div className="text-center text-muted-foreground">
          <Database className="h-8 w-8 mx-auto mb-2 opacity-50" />
          <p>Henüz sync işlemi kaydı bulunmuyor.</p>
          <p className="text-sm mt-1">İlk sync işlemini başlattığınızda burada görünecek.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-6">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold flex items-center gap-2">
              {title} ({logs.length} işlem)
              {((selectedTable && selectedTable !== 'all') || (selectedStatus && selectedStatus !== 'all')) && (
                <Badge variant="secondary" className="text-xs">
                  <Filter className="h-3 w-3 mr-1" />
                  Filtrelendi
                </Badge>
              )}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {/* Table Filter */}
            <Select value={selectedTable} onValueChange={setSelectedTable}>
              <SelectTrigger className="w-40 h-8 text-xs">
                <SelectValue placeholder="Tablo seç" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm tablolar</SelectItem>
                <SelectItem value="raw_stoklar">Stoklar</SelectItem>
                <SelectItem value="raw_cariler">Cariler</SelectItem>
                <SelectItem value="raw_envanter">Envanter</SelectItem>
                <SelectItem value="raw_satislar">Satışlar</SelectItem>
                <SelectItem value="raw_alislar">Alışlar</SelectItem>
              </SelectContent>
            </Select>

            {/* Status Filter */}
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue placeholder="Durum seç" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tüm durumlar</SelectItem>
                <SelectItem value="SUCCESS">Başarılı</SelectItem>
                <SelectItem value="FAILED">Başarısız</SelectItem>
              </SelectContent>
            </Select>

            {/* Clear Filters */}
            {((selectedTable && selectedTable !== 'all') || (selectedStatus && selectedStatus !== 'all')) && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => {
                  setSelectedTable('all');
                  setSelectedStatus('all');
                }}
                className="h-8 px-2"
              >
                <X className="h-3 w-3" />
              </Button>
            )}

            <Button variant="outline" size="sm" onClick={loadSyncLogs} className="h-8">
              <RefreshCw className="h-4 w-4 mr-2" />
              Yenile
            </Button>
          </div>
        </div>

        <Separator />

        {/* Log Entries */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {logs.map((log, index) => (
            <div
              key={log.sessionId}
              className="p-4 border rounded-lg hover:bg-accent/50 transition-colors"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  {getStatusBadge(log.status, log.success)}
                  <span className="text-sm font-mono text-muted-foreground">
                    {log.sessionId.split('_').slice(-1)[0]}
                  </span>
                </div>
                <div className="text-sm text-muted-foreground">
                  {new Date(log.startTime).toLocaleString('tr-TR')}
                </div>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
                <div className="flex items-center gap-2 text-sm">
                  <Timer className="h-3 w-3 text-blue-500" />
                  <span className="text-muted-foreground">Süre:</span>
                  <span className="font-medium">{formatDuration(log.duration)}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Database className="h-3 w-3 text-green-500" />
                  <span className="text-muted-foreground">Tablolar:</span>
                  <span className="font-medium">{log.tablesProcessed}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <BarChart3 className="h-3 w-3 text-purple-500" />
                  <span className="text-muted-foreground">Kayıtlar:</span>
                  <span className="font-medium">{(log.recordsInserted || log.statistics?.recordsInserted || 0).toLocaleString('tr-TR')}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-3 w-3 text-orange-500" />
                  <span className="text-muted-foreground">Bitiş:</span>
                  <span className="font-medium">
                    {log.endTime ? new Date(log.endTime).toLocaleTimeString('tr-TR') : 'Devam ediyor'}
                  </span>
                </div>
              </div>

              {/* Errors and Warnings */}
              {(log.errors.length > 0 || log.warnings.length > 0) && (
                <div className="space-y-2">
                  {log.errors.length > 0 && (
                    <div className="p-2 bg-red-50 border-l-2 border-red-200 rounded">
                      <div className="text-sm font-medium text-red-800 mb-1">
                        Hatalar ({log.errors.length}):
                      </div>
                      {log.errors.slice(0, 2).map((error, i) => (
                        <div key={i} className="text-xs text-red-700">
                          • {error}
                        </div>
                      ))}
                      {log.errors.length > 2 && (
                        <div className="text-xs text-red-600 italic">
                          +{log.errors.length - 2} daha fazla hata...
                        </div>
                      )}
                    </div>
                  )}

                  {log.warnings.length > 0 && (
                    <div className="p-2 bg-yellow-50 border-l-2 border-yellow-200 rounded">
                      <div className="text-sm font-medium text-yellow-800 mb-1">
                        Uyarılar ({log.warnings.length}):
                      </div>
                      {log.warnings.slice(0, 2).map((warning, i) => (
                        <div key={i} className="text-xs text-yellow-700">
                          • {warning}
                        </div>
                      ))}
                      {log.warnings.length > 2 && (
                        <div className="text-xs text-yellow-600 italic">
                          +{log.warnings.length - 2} daha fazla uyarı...
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer Info */}
        <div className="pt-3 border-t text-xs text-muted-foreground text-center">
          Son 7 günlük sync işlemleri gösteriliyor. Daha eski kayıtlar otomatik olarak temizlenir.
        </div>
      </div>
    </Card>
  );
};