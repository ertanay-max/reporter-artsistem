'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Clock, Calendar, Play, Pause, Settings2 } from 'lucide-react';
import { useState } from 'react';

interface SyncProgress {
  sessionId: string;
  status: string;
  stage: string;
  startTime: string;
  endTime?: string;
  currentTable?: string;
  totalTables: number;
  completedTables: number;
}

interface SyncScheduleCardProps {
  syncProgress: SyncProgress | null;
}

export function SyncScheduleCard({ syncProgress }: SyncScheduleCardProps) {
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false);
  const [syncInterval, setSyncInterval] = useState('1'); // hours
  const [syncTime, setSyncTime] = useState('02:00'); // 02:00 AM
  const [nextSyncCalculated, setNextSyncCalculated] = useState<Date | null>(null);

  // Calculate next sync time based on settings
  const calculateNextSync = () => {
    if (!autoSyncEnabled) return null;
    
    const now = new Date();
    const [hours, minutes] = syncTime.split(':').map(Number);
    const nextSync = new Date();
    
    nextSync.setHours(hours, minutes, 0, 0);
    
    // If the time has passed today, schedule for tomorrow
    if (nextSync <= now) {
      nextSync.setDate(nextSync.getDate() + 1);
    }
    
    return nextSync;
  };

  const nextSync = calculateNextSync();
  const isRunning = syncProgress?.status === 'RUNNING';

  // Format duration until next sync
  const getTimeUntilSync = (nextSyncTime: Date) => {
    const now = new Date();
    const diff = nextSyncTime.getTime() - now.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}sa ${minutes}dk`;
  };

  const handleManualSync = async () => {
    try {
      const response = await fetch('/api/sync/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          trigger: 'MANUAL',
          source: 'admin-dashboard',
        }),
      });

      if (response.ok) {
        console.log('✅ Manual sync started');
      } else {
        console.error('❌ Failed to start manual sync');
      }
    } catch (error) {
      console.error('❌ Manual sync error:', error);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Current Status */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Mevcut Durum
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isRunning ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="default" className="bg-blue-100 text-blue-800">
                  <Play className="w-3 h-3 mr-1" />
                  Çalışıyor
                </Badge>
                <span className="text-sm text-gray-600">
                  {syncProgress.stage || 'İşlem devam ediyor'}
                </span>
              </div>
              
              <div className="bg-blue-50 p-3 rounded-lg">
                <p className="text-sm font-medium text-blue-900">Aktif Sync Oturumu</p>
                <p className="text-xs text-blue-700 mt-1">
                  Oturum ID: {syncProgress.sessionId.slice(0, 8)}...
                </p>
                <p className="text-xs text-blue-700">
                  Başlama: {new Date(syncProgress.startTime).toLocaleString('tr-TR')}
                </p>
                <p className="text-xs text-blue-700">
                  Tablo: {syncProgress.currentTable || 'Hazırlanıyor'}
                </p>
                <p className="text-xs text-blue-700">
                  İlerleme: {syncProgress.completedTables}/{syncProgress.totalTables}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  <Pause className="w-3 h-3 mr-1" />
                  Beklemede
                </Badge>
                <span className="text-sm text-gray-600">Sync işlemi bekleniyor</span>
              </div>
              
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-sm font-medium text-gray-900">Son Sync</p>
                <p className="text-xs text-gray-600 mt-1">
                  {syncProgress?.endTime ? (
                    `${new Date(syncProgress.endTime).toLocaleString('tr-TR')} tarihinde tamamlandı`
                  ) : (
                    'Henüz sync işlemi gerçekleştirilmedi'
                  )}
                </p>
              </div>

              <Button 
                onClick={handleManualSync}
                disabled={isRunning}
                className="w-full"
              >
                <Play className="w-4 h-4 mr-2" />
                Manuel Sync Başlat
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Schedule Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Otomatik Zamanlama
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Auto Sync Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium">Otomatik Sync</p>
              <p className="text-xs text-gray-600">Belirli aralıklarla otomatik senkronizasyon</p>
            </div>
            <Switch
              checked={autoSyncEnabled}
              onCheckedChange={setAutoSyncEnabled}
            />
          </div>

          {autoSyncEnabled && (
            <div className="space-y-4 pt-2 border-t">
              {/* Sync Interval */}
              <div>
                <label className="text-sm font-medium text-gray-700">Sync Aralığı</label>
                <Select value={syncInterval} onValueChange={setSyncInterval}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0.5">30 dakikada bir</SelectItem>
                    <SelectItem value="1">Saatte bir</SelectItem>
                    <SelectItem value="2">2 saatte bir</SelectItem>
                    <SelectItem value="4">4 saatte bir</SelectItem>
                    <SelectItem value="6">6 saatte bir</SelectItem>
                    <SelectItem value="12">12 saatte bir</SelectItem>
                    <SelectItem value="24">Günde bir</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Daily Sync Time */}
              {syncInterval === '24' && (
                <div>
                  <label className="text-sm font-medium text-gray-700">Günlük Sync Saati</label>
                  <Input
                    type="time"
                    value={syncTime}
                    onChange={(e) => setSyncTime(e.target.value)}
                    className="mt-1"
                  />
                </div>
              )}

              {/* Next Sync Info */}
              {nextSync && (
                <div className="bg-green-50 p-3 rounded-lg">
                  <p className="text-sm font-medium text-green-900">Bir Sonraki Sync</p>
                  <p className="text-xs text-green-700 mt-1">
                    {nextSync.toLocaleDateString('tr-TR', {
                      weekday: 'long',
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                  <p className="text-xs text-green-600">
                    ({getTimeUntilSync(nextSync)} sonra)
                  </p>
                </div>
              )}
            </div>
          )}

          {!autoSyncEnabled && (
            <div className="bg-gray-50 p-3 rounded-lg">
              <p className="text-sm text-gray-600">
                Otomatik sync devre dışı. Sync işlemleri sadece manuel olarak başlatılabilir.
              </p>
            </div>
          )}

          {/* Advanced Settings Button */}
          <Button variant="outline" size="sm" className="w-full">
            <Settings2 className="w-4 h-4 mr-2" />
            Gelişmiş Ayarlar
          </Button>
        </CardContent>
      </Card>

      {/* Schedule Summary */}
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Zamanlama Özeti</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center p-4 bg-blue-50 rounded-lg">
              <Clock className="w-8 h-8 mx-auto mb-2 text-blue-600" />
              <p className="text-sm font-medium text-blue-900">Sync Durumu</p>
              <p className="text-xs text-blue-700 mt-1">
                {isRunning ? 'Aktif sync devam ediyor' : 'Hazır - beklemede'}
              </p>
            </div>
            
            <div className="text-center p-4 bg-green-50 rounded-lg">
              <Calendar className="w-8 h-8 mx-auto mb-2 text-green-600" />
              <p className="text-sm font-medium text-green-900">Otomatik Sync</p>
              <p className="text-xs text-green-700 mt-1">
                {autoSyncEnabled ? `${syncInterval}sa aralıklarla` : 'Devre dışı'}
              </p>
            </div>
            
            <div className="text-center p-4 bg-purple-50 rounded-lg">
              <Settings2 className="w-8 h-8 mx-auto mb-2 text-purple-600" />
              <p className="text-sm font-medium text-purple-900">Sonraki Sync</p>
              <p className="text-xs text-purple-700 mt-1">
                {nextSync ? getTimeUntilSync(nextSync) + ' sonra' : 'Zamanlanmamış'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}