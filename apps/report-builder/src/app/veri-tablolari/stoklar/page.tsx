'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function StoklarPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to main data tables page with stoklar table selected
    router.replace('/veri-tablolari?table=stoklar');
  }, [router]);

  return (
    <div className="flex items-center justify-center h-screen">
      <div className="text-center">
        <p className="text-muted-foreground">Redirecting to Veri Tabloları...</p>
      </div>
    </div>
  );
}