'use client';

import React from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, BarChart3, Settings } from 'lucide-react';

export default function HomePage() {
  const quickActions = [
    {
      title: 'Veri Tabloları',
      description: 'Tüm veri tablolarını görüntüle ve filtrele',
      href: '/data',
      icon: <Table className="h-6 w-6" />
    },
    {
      title: 'Raporlar',
      description: 'İş zekâsı raporlarını görüntüle',
      href: '/reports',
      icon: <BarChart3 className="h-6 w-6" />
    },
    {
      title: 'Ayarlar',
      description: 'Sistem ayarlarını yapılandır',
      href: '/settings',
      icon: <Settings className="h-6 w-6" />
    }
  ];

  return (
    <div className="container mx-auto p-6">
      <div className="space-y-6">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-foreground mb-4">Artsistem Reporter</h1>
          <p className="text-lg text-muted-foreground mb-8">
            İş Zekâsı ve Veri Analiz Platformu
          </p>
          <div className="bg-card border rounded-lg p-6 mb-8">
            <h2 className="text-xl font-semibold mb-4">Dashboard boş bırakıldı</h2>
            <p className="text-muted-foreground">
              Ana dashboard şu anda boş olarak tasarlandı. Veri tablolarına gitmek için aşağıdaki hızlı erişim linklerini kullanın.
            </p>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {quickActions.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className="block group"
            >
              <Card className="h-full transition-all duration-200 hover:shadow-lg hover:scale-105">
                <CardHeader className="text-center">
                  <div className="mx-auto text-4xl mb-4">{action.icon}</div>
                  <CardTitle className="text-xl">{action.title}</CardTitle>
                  <CardDescription>{action.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}