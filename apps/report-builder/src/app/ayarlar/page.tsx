import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';

export default function AyarlarPage() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Ayarlar</h1>
          <p className="text-muted-foreground">Sistem ayarları ve konfigürasyonlar</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-2">Veritabanı Ayarları</h3>
            <p className="text-muted-foreground text-sm">
              Veritabanı bağlantı ve performans ayarları
            </p>
          </Card>
          
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-2">Kullanıcı Tercihleri</h3>
            <p className="text-muted-foreground text-sm">
              Arayüz dili, tema ve görünüm ayarları
            </p>
          </Card>
          
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-2">Sistem Bilgileri</h3>
            <p className="text-muted-foreground text-sm">
              Uygulama versiyonu ve sistem durumu
            </p>
          </Card>
          
          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-2">Yedekleme</h3>
            <p className="text-muted-foreground text-sm">
              Veri yedekleme ve geri yükleme işlemleri
            </p>
          </Card>
        </div>
        
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Bilgi</h3>
          <p className="text-muted-foreground">
            Bu sayfa geliştirilme aşamasındadır. Sistem ayarları ve konfigürasyonlar burada yer alacaktır.
          </p>
        </Card>
      </div>
    </MainLayout>
  );
}