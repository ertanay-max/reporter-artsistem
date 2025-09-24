'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3 } from 'lucide-react';

export default function ReportsPage() {
  return (
    <div className="container mx-auto p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Raporlar</h1>
          <p className="text-muted-foreground mt-2">
            İş zekası raporları ve analizler
          </p>
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto mb-4">
              <BarChart3 className="h-16 w-16 text-primary mx-auto" />
            </div>
            <CardTitle className="text-2xl">Raporlar Bölümü Boş</CardTitle>
            <CardDescription className="text-lg">
              Rapor modülü şu anda geliştirilme aşamasında
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <p className="text-muted-foreground">
              İş zekası raporları ve detaylı analizler yakında bu sayfada görüntülenecek.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}