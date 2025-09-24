'use client';

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function DataManagementPage() {
  return (
    <div className="container mx-auto p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Veri Yönetimi</h1>
          <p className="text-muted-foreground mt-2">
            Veri kaynakları ve senkronizasyon ayarları
          </p>
        </div>

        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto text-6xl mb-4">🚧</div>
            <div className="flex items-center justify-center gap-2 mb-4">
              <CardTitle className="text-2xl">Under Construction</CardTitle>
              <Badge variant="secondary">Geliştiriliyor</Badge>
            </div>
            <CardDescription className="text-lg">
              Veri yönetimi modülü geliştirilme aşamasında
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">
              Bu bölümde şu özellikler yer alacak:
            </p>
            <ul className="text-left max-w-md mx-auto space-y-2 text-muted-foreground">
              <li>• API bağlantı ayarları</li>
              <li>• Senkronizasyon zamanlaması</li>
              <li>• Veri kaynak yönetimi</li>
              <li>• Yedekleme ayarları</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}