'use client';

import { useState, useEffect } from 'react';
import { SyncDashboard } from '@/components/admin/sync/SyncDashboard';
import { WebSocketProvider } from '@/components/sync/websocket-provider';
import { Card } from '@/components/ui/card';
import { Shield, Wifi, WifiOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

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
}

interface ConnectionStatus {
  connected: boolean;
  reconnectAttempts: number;
}

export default function AdminSyncPage() {
  const [syncProgress, setSyncProgress] = useState<SyncProgress | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    connected: false,
    reconnectAttempts: 0,
  });
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true); // Simple auth check - in production, implement proper auth

  // Handle WebSocket sync progress updates
  const handleSyncProgress = (progress: SyncProgress) => {
    console.log('📊 Sync progress update:', progress);
    setSyncProgress(progress);
  };

  // Handle WebSocket status updates
  const handleSyncStatusUpdate = (status: any) => {
    console.log('🔄 Sync status update:', status);
    setSyncProgress(status);
  };

  // Handle WebSocket connection status changes
  const handleConnectionStatusChange = (status: ConnectionStatus) => {
    console.log('🔌 Connection status change:', status);
    setConnectionStatus(status);
  };

  // Handle WebSocket errors
  const handleWebSocketError = (error: any) => {
    console.warn('⚠️ WebSocket error:', error);
  };

  // Basic authentication check (in production, use proper auth)
  useEffect(() => {
    // For demo purposes, always authenticated
    // In production, check JWT token, session, etc.
    setIsAuthenticated(true);
  }, []);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Card className="p-8 max-w-md w-full text-center">
          <Shield className="w-12 h-12 mx-auto mb-4 text-red-500" />
          <h1 className="text-2xl font-semibold mb-2 text-gray-900">Erişim Reddedildi</h1>
          <p className="text-gray-600 mb-6">
            Bu sayfaya erişmek için admin yetkiniz bulunmalıdır.
          </p>
          <Badge variant="destructive">Yetkisiz Erişim</Badge>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <WebSocketProvider
        onSyncProgress={handleSyncProgress}
        onSyncStatusUpdate={handleSyncStatusUpdate}
        onConnectionStatusChange={handleConnectionStatusChange}
        onError={handleWebSocketError}
        autoConnect={true}
        autoSubscribe={true}
      >
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-4 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900 flex items-center gap-2">
                <Shield className="w-6 h-6 text-blue-600" />
                Admin Sync Dashboard
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                Veri senkronizasyon süreçlerini gerçek zamanlı izleyin ve yönetin
              </p>
            </div>
            
            {/* Connection Status Indicator */}
            <div className="flex items-center gap-2">
              {connectionStatus.connected ? (
                <Badge variant="default" className="bg-green-100 text-green-800 border-green-200">
                  <Wifi className="w-3 h-3 mr-1" />
                  Bağlı
                </Badge>
              ) : (
                <Badge variant="secondary" className="bg-orange-100 text-orange-800 border-orange-200">
                  <WifiOff className="w-3 h-3 mr-1" />
                  Bağlantı Yok
                </Badge>
              )}
              
              {!connectionStatus.connected && connectionStatus.reconnectAttempts > 0 && (
                <Badge variant="outline" className="text-xs">
                  {connectionStatus.reconnectAttempts} deneme
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 py-6">
          <SyncDashboard 
            syncProgress={syncProgress}
            connectionStatus={connectionStatus}
          />
        </div>
      </WebSocketProvider>
    </div>
  );
}