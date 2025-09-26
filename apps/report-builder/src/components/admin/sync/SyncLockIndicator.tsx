'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Lock, Unlock, Activity, Database, AlertCircle } from 'lucide-react';

interface SyncLockIndicatorProps {
  locks: Record<string, boolean>;
  currentTable?: string;
  isRunning: boolean;
}

const TABLE_DISPLAY_NAMES: Record<string, string> = {
  'alislar': 'Alışlar',
  'satislar': 'Satışlar', 
  'cariler': 'Cariler',
  'stoklar': 'Stoklar',
  'envanter': 'Envanter'
};

export function SyncLockIndicator({ locks, currentTable, isRunning }: SyncLockIndicatorProps) {
  const lockedTables = Object.entries(locks).filter(([_, isLocked]) => isLocked);
  const unlockedTables = Object.keys(TABLE_DISPLAY_NAMES).filter(table => !locks[table]);

  if (!isRunning && lockedTables.length === 0) {
    return (
      <Card className="border-green-200 bg-green-50">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-full">
              <Unlock className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <p className="font-medium text-green-900">Tüm Tablolar Erişilebilir</p>
              <p className="text-sm text-green-700">Herhangi bir tablo üzerinde manual sync işlemi başlatabilirsiniz</p>
            </div>
            <Badge variant="default" className="ml-auto bg-green-100 text-green-800">
              Kilitsiz
            </Badge>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Active Sync Warning */}
      {isRunning && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-100 rounded-full">
                <AlertCircle className="w-5 h-5 text-orange-600" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-orange-900">Aktif Sync İşlemi</p>
                <p className="text-sm text-orange-700">
                  Global sync işlemi devam ediyor. Tablolar geçici olarak manual sync için kullanılamaz.
                </p>
              </div>
              <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                <Activity className="w-3 h-3 mr-1 animate-spin" />
                Çalışıyor
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Lock Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Tablo Kilit Durumu
            <Badge variant="secondary" className="ml-auto">
              {lockedTables.length}/{Object.keys(TABLE_DISPLAY_NAMES).length} kilitli
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {Object.entries(TABLE_DISPLAY_NAMES).map(([tableName, displayName]) => {
              const isLocked = locks[tableName];
              const isCurrent = currentTable === tableName;

              return (
                <div
                  key={tableName}
                  className={`
                    p-3 rounded-lg border-2 transition-all duration-200
                    ${isCurrent 
                      ? 'border-blue-300 bg-blue-50 ring-2 ring-blue-200' 
                      : isLocked 
                        ? 'border-red-200 bg-red-50' 
                        : 'border-green-200 bg-green-50'
                    }
                  `}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Database className="w-4 h-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-900">{displayName}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    {isCurrent ? (
                      <Badge variant="default" className="bg-blue-100 text-blue-800 text-xs">
                        <Activity className="w-3 h-3 mr-1 animate-spin" />
                        İşlemde
                      </Badge>
                    ) : isLocked ? (
                      <Badge variant="secondary" className="bg-red-100 text-red-800 text-xs">
                        <Lock className="w-3 h-3 mr-1" />
                        Kilitli
                      </Badge>
                    ) : (
                      <Badge variant="default" className="bg-green-100 text-green-800 text-xs">
                        <Unlock className="w-3 h-3 mr-1" />
                        Erişilebilir
                      </Badge>
                    )}
                  </div>

                  {isCurrent && (
                    <div className="mt-2 text-xs text-blue-700">
                      Aktif sync hedefi
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Summary Information */}
          <div className="mt-4 pt-4 border-t">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
              <div className="p-3 bg-blue-50 rounded-lg">
                <p className="text-lg font-semibold text-blue-900">
                  {currentTable ? 1 : 0}
                </p>
                <p className="text-xs text-blue-700">Aktif İşlem</p>
              </div>
              
              <div className="p-3 bg-red-50 rounded-lg">
                <p className="text-lg font-semibold text-red-900">
                  {lockedTables.length - (currentTable ? 1 : 0)}
                </p>
                <p className="text-xs text-red-700">Kilitli</p>
              </div>
              
              <div className="p-3 bg-green-50 rounded-lg">
                <p className="text-lg font-semibold text-green-900">
                  {unlockedTables.length}
                </p>
                <p className="text-xs text-green-700">Erişilebilir</p>
              </div>
            </div>
          </div>

          {/* Lock Explanation */}
          {lockedTables.length > 0 && (
            <div className="mt-4 p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-700">
                <Lock className="w-3 h-3 inline mr-1" />
                <strong>Kilit Bilgisi:</strong> Global sync işlemi sırasında tablolar kilitlenir ve manuel sync başlatılamaz. 
                Bu, veri bütünlüğünü korumak ve çakışmaları önlemek için gereklidir.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}