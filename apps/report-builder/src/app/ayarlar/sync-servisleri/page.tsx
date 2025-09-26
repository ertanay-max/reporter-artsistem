'use client';

import { useState } from 'react';
import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  RefreshCw, 
  Database, 
  Activity,
  BarChart3,
  Calendar,
  Settings
} from 'lucide-react';
import Link from 'next/link';
import UnifiedSyncDashboard from '@/components/sync/UnifiedSyncDashboard';


export default function SyncServisleriPage() {
  const [viewMode, setViewMode] = useState<'unified' | 'legacy'>('unified');


  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header with View Mode Selector */}
        <Card className="p-4">
          <div className="flex items-center justify-between">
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
            
            {/* View Mode Toggle */}
            <Tabs value={viewMode} onValueChange={(value) => setViewMode(value as typeof viewMode)}>
              <TabsList className="grid w-fit grid-cols-2">
                <TabsTrigger value="unified" className="flex items-center gap-2">
                  <BarChart3 className="h-3 w-3" />
                  Gelişmiş Dashboard
                </TabsTrigger>
                <TabsTrigger value="legacy" className="flex items-center gap-2">
                  <Settings className="h-3 w-3" />
                  Klasik Görünüm
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </Card>

        {/* Main Content */}
        {viewMode === 'unified' ? (
          <UnifiedSyncDashboard />
        ) : (
          <div className="space-y-6">
            <Card className="p-6 text-center">
              <h2 className="text-xl font-semibold mb-2">Klasik Görünüm</h2>
              <p className="text-muted-foreground mb-4">
                Klasik sync servisleri görünümü henüz geliştirilmemiştir.
              </p>
              <Button 
                onClick={() => setViewMode('unified')} 
                className="flex items-center gap-2"
              >
                <BarChart3 className="h-4 w-4" />
                Gelişmiş Dashboard'a Geç
              </Button>
            </Card>
          </div>
        )}
      </div>
    </MainLayout>
  );
}