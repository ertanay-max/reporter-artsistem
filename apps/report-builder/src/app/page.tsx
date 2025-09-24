import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';

export default function Home() {
  return (
    <MainLayout>
      <div className="space-y-8">
        {/* Hero Section */}
        <div className="text-center space-y-4">
          <h1 className="text-4xl font-bold">Reporter Artsistem</h1>
          <p className="text-xl text-muted-foreground">
            Modern React tabanlı veri yönetim sistemi
          </p>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            Stoklar, satışlar, alışlar ve envanter verilerinizi kolayca yönetin. 
            Hızlı erişim, güçlü filtreleme ve gerçek zamanlı güncelleme özellikleri.
          </p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold">Dashboard</h3>
            <p className="text-sm text-muted-foreground">
              Sistem genel bakış ve özet bilgiler
            </p>
            <Button asChild className="w-full">
              <Link href="/dashboard">Görüntüle</Link>
            </Button>
          </Card>

          <Card className="p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2V7zm0 0a2 2 0 012-2h4l2 2h4a2 2 0 012 2v2M9 22h6" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold">Veri Tabloları</h3>
            <p className="text-sm text-muted-foreground">
              Stoklar, satışlar, alışlar ve envanter verilerine erişim
            </p>
            <Button asChild className="w-full">
              <Link href="/veri-tablolari">Erişim</Link>
            </Button>
          </Card>

          <Card className="p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto">
              <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold">Ayarlar</h3>
            <p className="text-sm text-muted-foreground">
              Sistem konfigürasyonları ve kullanıcı tercihleri
            </p>
            <Button asChild className="w-full">
              <Link href="/ayarlar">Ayarlar</Link>
            </Button>
          </Card>
        </div>

        {/* Features */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Sistem Özellikleri</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <h4 className="font-medium">Veri Yönetimi</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Stok, satış ve alış verilerini yönetme</li>
                <li>• Envanter takibi ve kontrol</li>
                <li>• Güçlü arama ve filtreleme</li>
                <li>• Gerçek zamanlı veri güncelleme</li>
              </ul>
            </div>
            <div className="space-y-2">
              <h4 className="font-medium">Performans ve Güvenlik</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Modern React ve Next.js mimarisi</li>
                <li>• Hızlı veri erişimi ve sayfalama</li>
                <li>• Responsive tasarım</li>
                <li>• Turkish dil desteği</li>
              </ul>
            </div>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
