'use client';

import { MainLayout } from '@/components/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StokTableContent } from './components/StokTableContent';
import { CarilerTableContent } from './components/CarilerTableContent';
import { SatislarTableContent } from './components/SatislarTableContent';
import { AlislarTableContent } from './components/AlislarTableContent';
import { EnvanterTableContent } from './components/EnvanterTableContent';

export default function VeriTablolariPage() {
  return (
    <MainLayout>
      <div className="space-y-4">
        <div>
          <h1 className="text-lg font-semibold">Veri Tabloları</h1>
          <p className="text-sm text-muted-foreground">Sistem veri tablolarına erişim ve yönetim</p>
        </div>
        
        <Tabs defaultValue="stoklar" className="w-full">
          <TabsList className="grid w-full grid-cols-5 lg:w-auto lg:grid-cols-5">
            <TabsTrigger value="stoklar" className="text-xs">Stoklar</TabsTrigger>
            <TabsTrigger value="cariler" className="text-xs">Cariler</TabsTrigger>
            <TabsTrigger value="satislar" className="text-xs">Satışlar</TabsTrigger>
            <TabsTrigger value="alislar" className="text-xs">Alışlar</TabsTrigger>
            <TabsTrigger value="envanter" className="text-xs">Envanter</TabsTrigger>
          </TabsList>
          
          <TabsContent value="stoklar" className="mt-4">
            <StokTableContent />
          </TabsContent>
          
          <TabsContent value="cariler" className="mt-4">
            <CarilerTableContent />
          </TabsContent>
          
          <TabsContent value="satislar" className="mt-4">
            <SatislarTableContent />
          </TabsContent>
          
          <TabsContent value="alislar" className="mt-4">
            <AlislarTableContent />
          </TabsContent>
          
          <TabsContent value="envanter" className="mt-4">
            <EnvanterTableContent />
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}