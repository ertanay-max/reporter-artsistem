'use client';

import { useState } from 'react';
import { MainLayout } from '@/components/navigation';

// Components
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MultiSelectBrand, Brand } from '@/components/ui/multi-select-brand';
import { MultiSelectCari, Cari } from '@/components/ui/multi-select-cari';
import { MultiDateFilter, DateFilterState } from '@/components/ui/multi-date-filter';
import { getQuickDateRanges } from '@/lib/date-utils';

export default function RaporlarPage() {
  const [selectedBrands, setSelectedBrands] = useState<Brand[]>([]);
  const [selectedCariler, setSelectedCariler] = useState<Cari[]>([]);
  const [dateFilter, setDateFilter] = useState<DateFilterState>({
    mode: 'quick',
    quickRange: 'this_month',
    dateRange: (() => {
      const thisMonth = getQuickDateRanges().find(r => r.key === 'this_month');
      return thisMonth ? { from: thisMonth.start, to: thisMonth.end } : undefined;
    })()
  });

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Raporlar</h1>
        </div>

        {/* Filter Section - 2 Row Layout */}
        <div className="space-y-4 p-4 border rounded-lg bg-card">
          {/* Row 1: Marka + Cari + Tarih */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Marka Filter - Multi-select component */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Marka</label>
              <MultiSelectBrand
                selectedBrands={selectedBrands}
                onBrandsChange={setSelectedBrands}
                placeholder="Marka seçiniz..."
              />
            </div>

            {/* Cari Filter - Multi-select component */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Cari</label>
              <MultiSelectCari
                selectedCariler={selectedCariler}
                onCarilerChange={setSelectedCariler}
                placeholder="Cari seçiniz..."
              />
            </div>

            {/* Tarih Filter - Multi-mode Date Filter */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Tarih</label>
              <MultiDateFilter
                value={dateFilter}
                onChange={setDateFilter}
                className="w-full"
              />
            </div>
          </div>

          {/* Row 2: Kategori 1 + Kategori 2 + Kategori 3 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Kategori 1 Filter - Placeholder */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Kategori 1</label>
              <Select>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Kategori 1 seçiniz..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="placeholder">Gelecek aşamalarda</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Kategori 2 Filter - Placeholder */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Kategori 2</label>
              <Select>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Kategori 2 seçiniz..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="placeholder">Gelecek aşamalarda</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Kategori 3 Filter - Placeholder */}
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Kategori 3</label>
              <Select>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Kategori 3 seçiniz..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="placeholder">Gelecek aşamalarda</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Filter Summary Display */}
        {(selectedBrands.length > 0 || selectedCariler.length > 0 || dateFilter.dateRange) && (
          <div className="p-4 border rounded-lg bg-accent/50">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm text-foreground">
                <span className="font-medium">Aktif Filtreler:</span>
                <div className="flex items-center gap-4 text-muted-foreground">
                  {selectedBrands.length > 0 && (
                    <span>{selectedBrands.length} marka seçili</span>
                  )}
                  {selectedCariler.length > 0 && (
                    <span>{selectedCariler.length} cari seçili</span>
                  )}
                </div>
              </div>
              {dateFilter.dateRange && (
                <div className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Tarih Aralığı:</span> {
                    dateFilter.mode === 'quick' && dateFilter.quickRange 
                      ? getQuickDateRanges().find(r => r.key === dateFilter.quickRange)?.label
                      : `${dateFilter.dateRange.from?.toLocaleDateString('tr-TR')} - ${dateFilter.dateRange.to?.toLocaleDateString('tr-TR')}`
                  }
                </div>
              )}
            </div>
          </div>
        )}

        {/* Main Report Area */}
        <div className="p-8 border-2 border-dashed border-muted-foreground/25 rounded-lg bg-muted/10">
          <div className="text-center space-y-4">
            <div className="text-4xl text-muted-foreground/50">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold text-muted-foreground">Rapor Alanı</h2>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Bu alan gelecek aşamalarda rapor görselleştirmeleri ve veri analizi 
              bileşenleriyle doldurulacaktır.
            </p>
            <div className="pt-4">
              <Button variant="outline" disabled>
                Rapor Oluştur (Yakında)
              </Button>
            </div>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}