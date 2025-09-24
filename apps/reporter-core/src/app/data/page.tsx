'use client';

import React from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, TrendingUp, ShoppingCart, Package, Warehouse } from 'lucide-react';

export default function DataTablesPage() {
  const dataTables = [
    {
      title: 'Cari Verileri (raw_cariler)',
      description: '36,876 cari kaydını görüntüle ve filtrele',
      href: '/data/customers',
      icon: Users,
      count: '36,876',
      status: 'Aktif'
    },
    {
      title: 'Satış Verileri (raw_satislar)',
      description: '2,116,538 satış kaydını görüntüle ve analiz et (2007-2025)',
      href: '/data/sales',
      icon: TrendingUp,
      count: '2.1M+',
      status: 'Aktif'
    },
    {
      title: 'Alış Verileri (raw_alislar)',
      description: '119,596 alış kaydını takip et (2021-2025)',
      href: '/data/purchases',
      icon: ShoppingCart,
      count: '119K+',
      status: 'Aktif'
    },
    {
      title: 'Stoklar (raw_stoklar)',
      description: '5,311 stok bilgisini görüntüle',
      href: '/data/stoklar',
      icon: Package,
      count: '5,311',
      status: 'Aktif'
    },
    {
      title: 'Envanter (raw_envanter)',
      description: '2,178 envanter kaydının durumunu görüntüle',
      href: '/data/inventory',
      icon: Warehouse,
      count: '2,178',
      status: 'Aktif'
    }
  ];

  return (
    <div className="container mx-auto p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Veri Tabloları</h1>
          <p className="text-muted-foreground mt-2">
            Toplam 2,236,134 kayıt - Tüm veri tablolarını görüntüle, filtrele ve Excel'e aktar
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {dataTables.map((table) => (
            <Link
              key={table.href}
              href={table.href}
              className="block group"
            >
              <Card className="h-full transition-all duration-200 hover:shadow-lg hover:scale-105">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <table.icon className="h-8 w-8 text-primary" />
                    <Badge variant="outline" className="text-xs">
                      {table.status}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg">{table.title}</CardTitle>
                  <CardDescription>{table.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <span className="text-2xl font-bold text-primary">
                      {table.count}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      kayıt
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}