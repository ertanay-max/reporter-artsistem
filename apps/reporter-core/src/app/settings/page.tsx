'use client';

import React from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { User, Database } from 'lucide-react';

export default function SettingsPage() {
  const settingsPages = [
    {
      title: 'Kullanıcı Yönetimi',
      description: 'Sistem kullanıcılarını yönet',
      href: '/settings/user-management',
      icon: <User className="h-6 w-6" />,
      status: 'Geliştiriliyor'
    },
    {
      title: 'Veri Yönetimi',
      description: 'Veri kaynakları ve senkronizasyon ayarları',
      href: '/settings/data-management',
      icon: <Database className="h-6 w-6" />,
      status: 'Geliştiriliyor'
    }
  ];

  return (
    <div className="container mx-auto p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Ayarlar</h1>
          <p className="text-muted-foreground mt-2">
            Sistem ayarlarını yönet ve yapılandır
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {settingsPages.map((setting) => (
            <Link
              key={setting.href}
              href={setting.href}
              className="block group"
            >
              <Card className="h-full transition-all duration-200 hover:shadow-lg hover:scale-105">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="text-3xl">{setting.icon}</span>
                    <Badge 
                      variant={setting.status === 'Geliştiriliyor' ? 'secondary' : 'outline'} 
                      className="text-xs"
                    >
                      {setting.status}
                    </Badge>
                  </div>
                  <CardTitle className="text-lg">{setting.title}</CardTitle>
                  <CardDescription>{setting.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}