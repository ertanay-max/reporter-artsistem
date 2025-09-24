import { MainLayout } from '@/components/navigation';
import { Card } from '@/components/ui/card';
import Link from 'next/link';

const tables = [
  { 
    name: 'Stoklar', 
    href: '/veri-tablolari/stoklar', 
    description: 'Stok yönetimi ve envanter bilgileri',
    active: true 
  },
  { 
    name: 'Cariler', 
    href: '/veri-tablolari/cariler', 
    description: 'Müşteri ve tedarikçi bilgileri',
    active: false 
  },
  { 
    name: 'Satislar', 
    href: '/veri-tablolari/satislar', 
    description: 'Satış işlemleri ve faturaları',
    active: false 
  },
  { 
    name: 'Alislar', 
    href: '/veri-tablolari/alislar', 
    description: 'Alış işlemleri ve faturalar',
    active: false 
  },
  { 
    name: 'Envanter', 
    href: '/veri-tablolari/envanter', 
    description: 'Envanter sayım ve kontrol',
    active: false 
  }
];

export default function VeriTablolariPage() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Veri Tabloları</h1>
          <p className="text-muted-foreground">Sistem veri tablolarına erişim ve yönetim</p>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tables.map((table) => (
            <Card key={table.name} className="p-4 transition-all duration-200 ease-in-out hover:scale-[1.02] hover:-translate-y-1 hover:shadow-lg">
              <Link href={table.href} className="block">
                <div className="space-y-2">
                  <h3 className={`text-lg font-semibold ${table.active ? 'text-primary' : 'text-foreground'}`}>
                    {table.name}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {table.description}
                  </p>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      table.active 
                        ? 'bg-primary/10 text-primary' 
                        : 'bg-muted text-muted-foreground'
                    }`}>
                      {table.active ? 'Aktif' : 'Geliştiriliyor'}
                    </span>
                    <svg 
                      className="w-4 h-4 text-muted-foreground" 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </div>
                </div>
              </Link>
            </Card>
          ))}
        </div>
        
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Veri Tabloları Hakkında</h3>
          <p className="text-muted-foreground mb-3">
            Bu bölümde sistemdeki tüm veri tablolarına erişebilir, verileri görüntüleyebilir ve yönetebilirsiniz.
          </p>
          <ul className="text-sm text-muted-foreground space-y-1">
            <li>• Tablolar arası ilişkiler otomatik olarak yönetilir</li>
            <li>• Veriler gerçek zamanlı olarak güncellenir</li>
            <li>• Filtreleme ve sıralama özellikleri mevcuttur</li>
            <li>• Export ve import işlemleri desteklenir</li>
          </ul>
        </Card>
      </div>
    </MainLayout>
  );
}