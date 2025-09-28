/**
 * Sync Page Redirect
 * Redirects to the new location in Ayarlar
 */

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { RefreshCw } from 'lucide-react';

export default function SyncPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to the new location
    const timeout = setTimeout(() => {
      router.replace('/ayarlar?section=sync');
    }, 2000);

    return () => clearTimeout(timeout);
  }, [router]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <Card className="p-8 max-w-md">
        <div className="flex flex-col items-center text-center space-y-4">
          <RefreshCw className="h-12 w-12 text-primary animate-spin" />
          <h1 className="text-xl font-semibold">Yönlendiriliyor...</h1>
          <p className="text-sm text-muted-foreground">
            Sync servisleri artık Ayarlar sayfasında bulunmaktadır.
            Otomatik olarak yönlendirileceksiniz.
          </p>
          <a
            href="/ayarlar?section=sync"
            className="text-sm text-primary underline hover:no-underline"
          >
            Hemen git →
          </a>
        </div>
      </Card>
    </div>
  );
}