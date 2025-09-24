'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const mainNavigationItems = [
  { title: 'Dashboard', href: '/dashboard' },
  { title: 'Veri Tabloları', href: '/veri-tablolari' },
  { title: 'Ayarlar', href: '/ayarlar' }
];

const dataTableItems = [
  { title: 'Stoklar', href: '/veri-tablolari/stoklar' },
  { title: 'Cariler', href: '/veri-tablolari/cariler' },
  { title: 'Satislar', href: '/veri-tablolari/satislar' },
  { title: 'Alislar', href: '/veri-tablolari/alislar' },
  { title: 'Envanter', href: '/veri-tablolari/envanter' }
];

export function MainNavigation() {
  const pathname = usePathname();

  return (
    <nav className="border-b bg-card">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between py-3">
          <Link href="/" className="text-lg font-semibold text-foreground hover:text-primary">
            Reporter Artsistem
          </Link>
          <div className="flex space-x-1">
            {mainNavigationItems.map((item) => {
              const isActive = pathname === item.href || (item.href === '/veri-tablolari' && pathname.startsWith('/veri-tablolari'));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "px-4 py-2 text-sm font-medium rounded-md transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  )}
                >
                  {item.title}
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
}

export function DataTableNavigation() {
  const pathname = usePathname();

  return (
    <nav className="border-b bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="flex items-center space-x-1 py-2">
          {dataTableItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3 py-1.5 text-xs font-medium rounded-md transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent"
                )}
              >
                {item.title}
              </Link>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

export function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <MainNavigation />
      <main className="container mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}

export function DataTableLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <MainNavigation />
      <DataTableNavigation />
      <main className="container mx-auto px-4 py-4">
        {children}
      </main>
    </div>
  );
}