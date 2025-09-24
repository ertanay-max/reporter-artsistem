import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';

export default function DashboardPage() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Sistem genel bakış ve özet bilgiler</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-2">Veri Tabloları</h3>
            <p className="text-muted-foreground text-sm">
              Sistem veri tablolarına hızlı erişim
            </p>
          </Card>
          
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-2">Sistem Durumu</h3>
            <p className="text-muted-foreground text-sm">
              Veritabanı ve sistem performans bilgileri
            </p>
          </Card>
          
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-2">Son Güncellemeler</h3>
            <p className="text-muted-foreground text-sm">
              Sistem ve veri güncellemelerinin özeti
            </p>
          </Card>
        </div>
        
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Hoş Geldiniz</h3>
          <p className="text-muted-foreground">
            Reporter Artsistem veri yönetim sistemine hoş geldiniz. 
            Veri tablolarına erişmek için yukarıdaki menüden "Veri Tabloları" seçeneğini kullanabilirsiniz.
          </p>
        </Card>
      </div>
    </MainLayout>
  );
}