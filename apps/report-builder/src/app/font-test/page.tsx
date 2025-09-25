"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function FontTestPage() {
  const turkishCharacters = ['İ', 'Ğ', 'Ü', 'Ş', 'Ç', 'Ö', 'ı', 'ğ', 'ü', 'ş', 'ç', 'ö'];
  const turkishWords = [
    'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya',
    'Müşteri', 'Tedarikçi', 'Ürün', 'Satış', 'Alış',
    'Güncelle', 'Değiştir', 'Çıkış', 'Giriş', 'Özel'
  ];
  
  const fontWeights = [
    { weight: 'font-light', value: '300', label: 'Light - İkincil Metin' },
    { weight: 'font-normal', value: '400', label: 'Normal - Gövde Metni' },
    { weight: 'font-medium', value: '500', label: 'Medium - Etiketler' },
    { weight: 'font-semibold', value: '600', label: 'SemiBold - Başlıklar' },
    { weight: 'font-bold', value: '700', label: 'Bold - Sayfa Başlıkları' },
  ];

  return (
    <div className="container mx-auto py-8 space-y-8">
      {/* Page Title */}
      <h1 className="text-2xl font-bold">Exo Font Migration Test - Türkçe Karakter Desteği</h1>
      
      {/* Turkish Character Test */}
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold">Türkçe Karakterler</CardTitle>
          <CardDescription className="font-light">
            Tüm Türkçe karakterlerin doğru görüntülendiğini kontrol edin
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {turkishCharacters.map(char => (
              <Badge key={char} variant="outline" className="text-lg px-3 py-1">
                {char}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Font Weight Showcase */}
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold">Font Ağırlıkları</CardTitle>
          <CardDescription className="font-light">
            Exo fontunun farklı ağırlık değerleri
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {fontWeights.map(({ weight, value, label }) => (
            <div key={weight} className="flex items-center gap-4">
              <Badge className="w-16 justify-center">{value}</Badge>
              <p className={`flex-1 ${weight}`}>
                {label}: Çağdaş Türkiye'nin İşletme Yönetimi
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Common Turkish Words */}
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold">Yaygın Türkçe Kelimeler</CardTitle>
          <CardDescription className="font-light">
            İş uygulamalarında sık kullanılan kelimeler
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
            {turkishWords.map(word => (
              <Button key={word} variant="outline" className="font-medium">
                {word}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Table Test */}
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold">Tablo Görünümü</CardTitle>
          <CardDescription className="font-light">
            Tablo başlıkları ve içerikleri
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="font-semibold">Müşteri</TableHead>
                <TableHead className="font-semibold">Şehir</TableHead>
                <TableHead className="font-semibold">Ürün</TableHead>
                <TableHead className="font-semibold">Değer</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-normal">Çağdaş Ticaret</TableCell>
                <TableCell className="font-normal">İstanbul</TableCell>
                <TableCell className="font-normal">Özel Ürün</TableCell>
                <TableCell className="font-medium">₺15.750,50</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-normal">Güneş İşletmesi</TableCell>
                <TableCell className="font-normal">Ankara</TableCell>
                <TableCell className="font-normal">Standart Paket</TableCell>
                <TableCell className="font-medium">₺8.250,00</TableCell>
              </TableRow>
              <TableRow>
                <TableCell className="font-normal">Şimşek AŞ</TableCell>
                <TableCell className="font-normal">İzmir</TableCell>
                <TableCell className="font-normal">Premium Hizmet</TableCell>
                <TableCell className="font-medium">₺22.500,75</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Typography Hierarchy */}
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold">Tipografi Hiyerarşisi</CardTitle>
          <CardDescription className="font-light">
            Başlık seviyeleri ve metin boyutları
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <h1 className="text-2xl font-bold">H1 - Sayfa Başlığı: Çağdaş İşletme Yönetimi</h1>
          <h2 className="text-xl font-semibold">H2 - Bölüm Başlığı: Müşteri İlişkileri</h2>
          <h3 className="text-lg font-semibold">H3 - Alt Başlık: Tedarikçi Yönetimi</h3>
          <p className="text-sm font-normal">
            Normal metin (14px): Türkiye'nin önde gelen işletmeleri, modern yönetim 
            sistemleriyle rekabet güçlerini artırıyor. Özellikle İstanbul, Ankara ve 
            İzmir'deki şirketler, dijital dönüşüm süreçlerini hızlandırıyor.
          </p>
          <p className="text-xs font-light">
            Küçük metin (12px): Açıklama metni veya ikincil bilgiler için kullanılır.
            Şirket politikaları, yasal uyarılar ve dipnotlar bu boyutta görüntülenir.
          </p>
        </CardContent>
      </Card>

      {/* Component Styles */}
      <Card>
        <CardHeader>
          <CardTitle className="font-semibold">Bileşen Stilleri</CardTitle>
          <CardDescription className="font-light">
            UI bileşenlerinde font görünümü
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <Button>Güncelle</Button>
            <Button variant="outline">İptal</Button>
            <Button variant="secondary">Değiştir</Button>
            <Button variant="destructive">Sil</Button>
          </div>
          <div className="flex gap-2">
            <Badge>Yeni</Badge>
            <Badge variant="secondary">Güncel</Badge>
            <Badge variant="outline">Özel</Badge>
            <Badge variant="destructive">Kritik</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}