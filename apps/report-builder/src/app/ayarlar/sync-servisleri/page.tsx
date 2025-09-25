'use client';

import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  RefreshCw, 
  Database, 
  AlertCircle,
  CheckCircle,
  Clock,
  Activity,
  Wifi,
  WifiOff,
  Server,
  BarChart3,
  Users,
  Package,
  ShoppingCart,
  TrendingUp
} from 'lucide-react';
import Link from 'next/link';

// Import WebSocket provider and sync components
import { WebSocketProvider } from '@/components/sync/websocket-provider';
import { SyncProgress } from '@/components/sync/sync-progress';
import { SyncStatusCard } from '@/components/sync/sync-status-card';
import { SyncLogViewer } from '@/components/sync/sync-log-viewer';
import { TableSyncStatusDashboard } from '@/components/sync/table-sync-status-dashboard';

// Table definitions with icons and Turkish names
const SYNC_TABLES = [
  {
    key: 'raw_stoklar',
    name: 'Stoklar',
    description: 'Ürün stoklarının senkronizasyonu',
    icon: Package,
    estimatedRecords: '5,000+',
    syncType: 'Tam Yenileme'
  },
  {
    key: 'raw_cariler',
    name: 'Cariler',
    description: 'Müşteri ve tedarikçi bilgileri',
    icon: Users,
    estimatedRecords: '2,500+',
    syncType: 'Tam Yenileme'
  },
  {
    key: 'raw_envanter',
    name: 'Envanter',
    description: 'Stok envanter durumu',
    icon: BarChart3,
    estimatedRecords: '5,000+',
    syncType: 'Tam Yenileme'
  },
  {
    key: 'raw_satislar',
    name: 'Satışlar',
    description: 'Son 3 aylık satış verileri',
    icon: TrendingUp,
    estimatedRecords: '15,000+',
    syncType: 'Tarih Bazlı'
  },
  {
    key: 'raw_alislar',
    name: 'Alışlar',
    description: 'Son 3 aylık alış verileri',
    icon: ShoppingCart,
    estimatedRecords: '10,000+',
    syncType: 'Tarih Bazlı'
  }
];

export default function SyncServisleriPage() {
  const [syncStatus, setSyncStatus] = useState<any>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load initial sync status
  useEffect(() => {
    loadSyncStatus();
  }, []);

  const loadSyncStatus = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/sync/status');
      const data = await response.json();
      
      if (data.success) {
        setSyncStatus(data.data);
      } else {
        setError(data.message || 'Sync durumu alınamadı');
      }
    } catch (err) {
      console.error('Sync status error:', err);
      setError('Sunucu bağlantısı başarısız');
    } finally {
      setLoading(false);
    }
  };

  const startManualSync = async () => {
    try {
      setError(null);
      
      const response = await fetch('/api/sync/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const data = await response.json();
      
      if (!data.success) {
        if (data.error === 'RATE_LIMITED') {
          setError(`Rate limiti aşıldı. ${Math.ceil(data.remainingTime / 1000 / 60)} dakika bekleyiniz.`);
        } else if (data.error === 'SYNC_IN_PROGRESS') {
          setError('Zaten bir sync işlemi devam ediyor');
        } else if (data.error === 'API_UNAVAILABLE') {
          setError('Dış API erişilemez durumda. Lütfen daha sonra tekrar deneyin.');
        } else {
          setError(data.message || 'Sync başlatılamadı');
        }
      } else {
        // Sync started successfully - status will update via WebSocket
        await loadSyncStatus();
      }
    } catch (err) {
      console.error('Start sync error:', err);
      setError('Sync başlatılırken hata oluştu');
    }
  };

  // WebSocket event handlers
  const handleSyncProgress = (progress: any) => {
    setSyncStatus(prev => prev ? { ...prev, sync: progress } : null);
  };

  const handleSyncStatusUpdate = (status: any) => {
    setSyncStatus(prev => prev ? { ...prev, sync: { ...prev.sync, ...status } } : null);
  };

  const handleConnectionStatusChange = (status: any) => {
    setConnectionStatus(status.connected ? 'connected' : 'disconnected');
  };

  const handleError = (error: any) => {
    setError(error.error || 'WebSocket hatası');
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="flex items-center gap-3">
            <RefreshCw className="h-5 w-5 animate-spin" />
            <span>Sync durumu yükleniyor...</span>
          </div>
        </div>
      </MainLayout>
    );
  }

  const isRunning = syncStatus?.sync?.status === 'RUNNING';
  const currentTable = syncStatus?.sync?.currentTable;
  const overallProgress = syncStatus?.sync?.overallProgress || { percentage: 0 };

  return (
    <WebSocketProvider
      onSyncProgress={handleSyncProgress}
      onSyncStatusUpdate={handleSyncStatusUpdate}
      onConnectionStatusChange={handleConnectionStatusChange}
      onError={handleError}
      autoConnect={false}
      autoSubscribe={false}
    >
      <MainLayout>
        <div className="space-y-6">
          {/* Ayarlar Submenu */}
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <h2 className="text-sm font-semibold text-muted-foreground">Ayarlar Menüsü:</h2>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" asChild>
                  <Link href="/ayarlar">
                    <Database className="h-4 w-4 mr-2" />
                    Veritabanı
                  </Link>
                </Button>
                <Button variant="default" size="sm" asChild>
                  <Link href="/ayarlar/sync-servisleri">
                    <Activity className="h-4 w-4 mr-2" />
                    Sync Servisleri
                  </Link>
                </Button>
              </div>
            </div>
          </Card>

          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Database className="h-6 w-6" />
                Sync Servisleri
              </h1>
              <p className="text-muted-foreground">
                Veri senkronizasyonu yönetimi ve takibi
              </p>
            </div>
            
            {/* Connection Status */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                {connectionStatus === 'connected' ? (
                  <>
                    <Wifi className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-green-600">Bağlı</span>
                  </>
                ) : connectionStatus === 'connecting' ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin text-yellow-500" />
                    <span className="text-sm text-yellow-600">
                      {isRunning && currentTable ? 
                        `${currentTable} işleniyor...` : 
                        'WebSocket bağlantısı kuruluyor...'
                      }
                    </span>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-4 w-4 text-red-500" />
                    <span className="text-sm text-red-600">Bağlantı Yok</span>
                  </>
                )}
              </div>
              
              <Button
                variant="outline"
                size="sm"
                onClick={loadSyncStatus}
                disabled={loading}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                Yenile
              </Button>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <Card className="p-4 border-red-200 bg-red-50">
              <div className="flex items-center gap-2 text-red-700">
                <AlertCircle className="h-4 w-4" />
                <span className="font-medium">Hata:</span>
                <span>{error}</span>
              </div>
            </Card>
          )}

          {/* Overall Progress Card */}
          {isRunning && (
            <Card className="p-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold flex items-center gap-2">
                    <Activity className="h-5 w-5" />
                    Genel İlerleme
                  </h3>
                  <Badge variant="default">
                    <Clock className="h-3 w-3 mr-1" />
                    Çalışıyor
                  </Badge>
                </div>
                
                <SyncProgress
                  progress={overallProgress}
                  currentTable={currentTable}
                  stage={syncStatus?.sync?.stage}
                  display={syncStatus?.sync?.display}
                />
              </div>
            </Card>
          )}


          {/* Enhanced Table Sync Status Dashboard */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Tablo Sync Durumu</h2>
            <TableSyncStatusDashboard onManualSync={startManualSync} />
          </div>

          <Separator />

          {/* Sync History */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Server className="h-5 w-5" />
              Sync Geçmişi
            </h2>
            <SyncLogViewer />
          </div>

          {/* System Info */}
          <Card className="p-4 border-primary/20 bg-primary/5">
            <div className="flex items-start gap-3">
              <div className="bg-primary text-primary-foreground rounded-full p-1">
                <Database className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <h4 className="text-sm font-semibold mb-1">Sistem Bilgileri</h4>
                <p className="text-xs text-muted-foreground mb-2">
                  Sync servisleri gerçek zamanlı veri senkronizasyonu sağlar.
                </p>
                <ul className="text-xs text-muted-foreground space-y-1">
                  <li>• Tüm sync işlemleri transaction ile korunur</li>
                  <li>• Hata durumunda otomatik geri alma yapılır</li>
                  <li>• Rate limiting: 5 dakikada 1 sync</li>
                  <li>• WebSocket ile gerçek zamanlı ilerleme takibi</li>
                  <li>• Son 7 günlük sync geçmişi saklanır</li>
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </MainLayout>
    </WebSocketProvider>
  );
}