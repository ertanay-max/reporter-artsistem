/**
 * Real-time Sync Status Indicator Component
 * shadcn/ui compliant component for monitoring sync operations
 */

'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './card';
import { Button } from './button';
import { Badge } from './badge';
import { Progress } from './progress';
import { Alert, AlertDescription } from './alert';
import { cn } from '@/lib/utils';
import { useSyncManagement, useSystemHealth } from '@/lib/hooks';
import { DataEndpoint, SyncRequest } from '@/lib/types';

// Icons
const SyncIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
);

const CheckIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
  </svg>
);

const XIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const DatabaseIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
  </svg>
);

const ApiIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
  </svg>
);

interface SyncStatusIndicatorProps {
  className?: string;
  showHealthStatus?: boolean;
  showIndividualEndpoints?: boolean;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

export function SyncStatusIndicator({
  className,
  showHealthStatus = true,
  showIndividualEndpoints = true,
  autoRefresh = true,
  refreshInterval = 30000, // 30 seconds
}: SyncStatusIndicatorProps) {
  const {
    status: globalSyncStatus,
    lastSync,
    progress,
    sync: syncAll,
    cancel: cancelSync,
    syncEndpoint,
    getAllSyncStatus,
    syncStatuses,
  } = useSyncManagement();

  const {
    healthData,
    isHealthy,
    lastCheck,
    checkHealth,
  } = useSystemHealth();

  const [selectedEndpoint, setSelectedEndpoint] = useState<DataEndpoint | null>(null);

  // Auto-refresh sync status
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        getAllSyncStatus();
      }, refreshInterval);

      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval, getAllSyncStatus]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'syncing':
        return 'bg-blue-500';
      case 'success':
        return 'bg-green-500';
      case 'error':
        return 'bg-red-500';
      default:
        return 'bg-gray-400';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'syncing':
        return 'Senkronize ediliyor';
      case 'success':
        return 'Başarılı';
      case 'error':
        return 'Hata';
      default:
        return 'Hazır';
    }
  };

  const getEndpointDisplayName = (endpoint: DataEndpoint): string => {
    const names = {
      sales: 'Satışlar',
      purchases: 'Alışlar',
      inventory: 'Envanter',
      'stock-master': 'Stok Kartı',
      customers: 'Cariler',
    };
    return names[endpoint] || endpoint;
  };

  const handleSyncAll = async () => {
    try {
      await syncAll({ force: true });
    } catch (error) {
      console.error('Sync all failed:', error);
    }
  };

  const handleSyncEndpoint = async (endpoint: DataEndpoint) => {
    try {
      await syncEndpoint(endpoint, { force: true });
    } catch (error) {
      console.error(`Sync ${endpoint} failed:`, error);
    }
  };

  const endpoints: DataEndpoint[] = ['sales', 'purchases', 'inventory', 'stock-master', 'customers'];

  return (
    <div className={cn("space-y-4", className)}>
      {/* System Health Status */}
      {showHealthStatus && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Sistem Durumu</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={checkHealth}
                className="h-8 px-2"
              >
                <SyncIcon className={cn("w-4 h-4", isHealthy ? "" : "animate-spin")} />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {/* Overall Health */}
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Genel Durum</span>
                <Badge variant={isHealthy ? "default" : "destructive"}>
                  {isHealthy ? (
                    <>
                      <CheckIcon className="w-3 h-3 mr-1" />
                      Sağlıklı
                    </>
                  ) : (
                    <>
                      <XIcon className="w-3 h-3 mr-1" />
                      Sorunlu
                    </>
                  )}
                </Badge>
              </div>

              {/* Individual Services */}
              {healthData && (
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center">
                      <DatabaseIcon className="w-3 h-3 mr-1" />
                      Veritabanı
                    </span>
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      healthData.database ? "bg-green-500" : "bg-red-500"
                    )} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center">
                      <ApiIcon className="w-3 h-3 mr-1" />
                      API
                    </span>
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      healthData.api ? "bg-green-500" : "bg-red-500"
                    )} />
                  </div>
                </div>
              )}

              {lastCheck && (
                <p className="text-xs text-muted-foreground">
                  Son kontrol: {new Date(lastCheck).toLocaleTimeString('tr-TR')}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Global Sync Status */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Senkronizasyon Durumu</CardTitle>
            <div className="flex items-center space-x-2">
              {globalSyncStatus === 'syncing' && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={cancelSync}
                  className="h-8 px-2"
                >
                  İptal
                </Button>
              )}
              <Button
                onClick={handleSyncAll}
                disabled={globalSyncStatus === 'syncing'}
                size="sm"
                className="h-8"
              >
                {globalSyncStatus === 'syncing' ? (
                  <>
                    <div className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin mr-1" />
                    Senkronize ediliyor
                  </>
                ) : (
                  <>
                    <SyncIcon className="w-3 h-3 mr-1" />
                    Tümünü Senkronize Et
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {/* Global Progress */}
            {globalSyncStatus === 'syncing' && (
              <div>
                <Progress value={progress} className="h-2" />
                <p className="text-sm text-muted-foreground mt-1">
                  %{Math.round(progress)} tamamlandı
                </p>
              </div>
            )}

            {/* Last Sync */}
            {lastSync && (
              <p className="text-sm text-muted-foreground">
                Son senkronizasyon: {new Date(lastSync).toLocaleString('tr-TR')}
              </p>
            )}

            {/* Global Status */}
            <div className="flex items-center space-x-2">
              <div className={cn("w-3 h-3 rounded-full", getStatusColor(globalSyncStatus))} />
              <span className="text-sm font-medium">
                {getStatusText(globalSyncStatus)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Individual Endpoint Status */}
      {showIndividualEndpoints && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">Veri Kaynaklarının Durumu</CardTitle>
            <CardDescription>
              Her veri kaynağının senkronizasyon durumunu görüntüleyin
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {endpoints.map((endpoint) => {
                const status = syncStatuses[endpoint] || 'idle';
                return (
                  <div
                    key={endpoint}
                    className="flex items-center justify-between p-3 rounded-lg border bg-card"
                  >
                    <div className="flex items-center space-x-3">
                      <div className={cn("w-2 h-2 rounded-full", getStatusColor(status))} />
                      <span className="font-medium">
                        {getEndpointDisplayName(endpoint)}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {getStatusText(status)}
                      </Badge>
                    </div>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleSyncEndpoint(endpoint)}
                      disabled={status === 'syncing' || globalSyncStatus === 'syncing'}
                      className="h-8 px-2"
                    >
                      {status === 'syncing' ? (
                        <div className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <SyncIcon className="w-3 h-3" />
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Error Display */}
      {globalSyncStatus === 'error' && (
        <Alert variant="destructive">
          <XIcon className="h-4 w-4" />
          <AlertDescription>
            Senkronizasyon sırasında bir hata oluştu. Lütfen tekrar deneyin veya sistem yöneticisine başvurun.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}

export default SyncStatusIndicator;