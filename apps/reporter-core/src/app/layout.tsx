/**
 * Root Layout for Turkish Business Reporter
 * Enhanced with navigation and real-time status indicators
 */

import type { Metadata } from 'next'
import { Open_Sans } from 'next/font/google'
import Link from 'next/link'
import { QueryProvider } from '@/components/providers/query-provider'
import './globals.css'

const openSans = Open_Sans({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Artsistem Reporter',
  description: 'API Veri Entegrasyonu ve İş Zekası Platformu',
  keywords: ['ERP Entegrasyonu', 'İş Zekası', 'KDV', 'VKN', 'Gerçek Zamanlı Veri'],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="tr" dir="ltr">
      <body className={openSans.className}>
        <QueryProvider>
          <div className="min-h-screen bg-background">
            {/* Header with Navigation */}
            <header className="border-b bg-card">
              <div className="container mx-auto px-4 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-8">
                    <Link href="/" className="flex items-center space-x-2">
                      <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                        <span className="text-primary-foreground font-bold text-sm">AR</span>
                      </div>
                      <h1 className="text-xl font-bold text-foreground">Artsistem Reporter</h1>
                    </Link>
                    
                    {/* Navigation Menu */}
                    <nav className="hidden md:flex items-center space-x-6">
                      <Link 
                        href="/" 
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Ana Sayfa
                      </Link>
                      <Link 
                        href="/data" 
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Veri Tabloları
                      </Link>
                      <Link 
                        href="/reports" 
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Raporlar
                      </Link>
                      <Link 
                        href="/settings" 
                        className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                      >
                        Ayarlar
                      </Link>
                    </nav>
                  </div>

                  {/* System Status Indicator */}
                  <div className="flex items-center space-x-2">
                    <div className="hidden sm:flex items-center space-x-2 text-xs">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="text-muted-foreground">Sistem Aktif</span>
                    </div>
                  </div>
                </div>
              </div>
            </header>

            {/* Main Content */}
            <main className="flex-1">
              {children}
            </main>

            {/* Footer */}
            <footer className="border-t bg-card mt-auto">
              <div className="container mx-auto px-4 py-6">
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <div>
                    <p>&copy; 2024 Artsistem Reporter. Tüm hakları saklıdır.</p>
                  </div>
                  <div className="flex items-center space-x-4">
                    <span>İş Zekası Platformu</span>
                    <div className="flex items-center space-x-1">
                      <div className="w-1.5 h-1.5 bg-primary rounded-full"></div>
                      <span className="text-xs">v1.0.0</span>
                    </div>
                  </div>
                </div>
              </div>
            </footer>
          </div>
        </QueryProvider>
      </body>
    </html>
  )
}