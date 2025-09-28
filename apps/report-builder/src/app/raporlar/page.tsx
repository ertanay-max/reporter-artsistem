'use client';

import { useState } from 'react';
import { MainLayout } from '@/components/navigation';
import { X } from 'lucide-react';

// Components
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { MultiSelectBrand, Brand } from '@/components/ui/multi-select-brand';
import { MultiSelectCari, Cari } from '@/components/ui/multi-select-cari';
import { MultiDateFilter, DateFilterState } from '@/components/ui/multi-date-filter';
import { MultiSelectCategory, SelectedCategories } from '@/components/ui/multi-select-category';
import { getQuickDateRanges } from '@/lib/date-utils';

export default function RaporlarPage() {
  const [selectedBrands, setSelectedBrands] = useState<Brand[]>([]);
  const [selectedCariler, setSelectedCariler] = useState<Cari[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<SelectedCategories>({
    kategori1: [],
    kategori2: [],
    kategori3: []
  });
  const [dateFilter, setDateFilter] = useState<DateFilterState>({
    mode: 'quick',
    quickRange: 'this_month',
    dateRange: (() => {
      const thisMonth = getQuickDateRanges().find(r => r.key === 'this_month');
      return thisMonth ? { from: thisMonth.start, to: thisMonth.end } : undefined;
    })()
  });

  // Handle category changes with cascading logic
  const handleCategoryChange = (level: number, categories: string[]) => {
    setSelectedCategories(prev => {
      const newState = { ...prev };
      
      // Update the current level
      newState[`kategori${level}` as keyof SelectedCategories] = categories;
      
      // Auto-clear cascading: Level 1 change clears Level 2&3
      if (level === 1) {
        newState.kategori2 = [];
        newState.kategori3 = [];
      }
      
      // Level 2 change clears Level 3
      if (level === 2) {
        newState.kategori3 = [];
      }
      
      return newState;
    });
  };

  // Handle brand changes - clear categories when brands change significantly
  const handleBrandChange = (brands: Brand[]) => {
    setSelectedBrands(brands);
    
    // If brands are cleared completely, optionally clear categories
    // For now, we'll keep categories but they will be filtered by the new brand selection
  };

  // Handle cari changes
  const handleCariChange = (cariler: Cari[]) => {
    setSelectedCariler(cariler);
    // Cariler don't affect category filtering directly, but they are part of the filter context
  };

  // Badge removal handlers
  const handleRemoveBrand = (brandId: number) => {
    setSelectedBrands(prev => prev.filter(brand => brand.id !== brandId));
  };

  const handleRemoveCari = (cariKod: string) => {
    setSelectedCariler(prev => prev.filter(cari => cari.cari_kod !== cariKod));
  };

  const handleRemoveCategory = (level: number, categoryName: string) => {
    setSelectedCategories(prev => {
      const newState = { ...prev };
      const key = `kategori${level}` as keyof SelectedCategories;
      newState[key] = (newState[key] || []).filter(name => name !== categoryName);
      return newState;
    });
  };

  const handleClearDateFilter = () => {
    setDateFilter({
      mode: 'quick',
      quickRange: undefined,
      dateRange: undefined
    });
  };

  // Section clear handlers
  const handleClearBrands = () => {
    setSelectedBrands([]);
  };

  const handleClearCariler = () => {
    setSelectedCariler([]);
  };

  const handleClearAllCategories = () => {
    setSelectedCategories({
      kategori1: [],
      kategori2: [],
      kategori3: []
    });
  };

  const handleClearCategoryLevel = (level: number) => {
    setSelectedCategories(prev => {
      const newState = { ...prev };
      const key = `kategori${level}` as keyof SelectedCategories;
      newState[key] = [];
      return newState;
    });
  };

  // Helper to format transaction count
  const formatTransactionCount = (count?: number) => {
    if (!count) return null;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-lg font-bold text-foreground">Raporlar</h1>
        </div>

        {/* Filter Section - 3 Column Grid Layout */}
        <div className="p-4 border rounded-lg bg-card">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Sol Grid: Marka, Cari, Tarih */}
            <div className="space-y-3 lg:col-span-4 lg:border-r lg:border-muted lg:pr-6">
              {/* Marka Filter */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Marka</label>
                <MultiSelectBrand
                  selectedBrands={selectedBrands}
                  onBrandsChange={handleBrandChange}
                  placeholder="Marka seçiniz..."
                  selectedCategories={selectedCategories}
                />
              </div>

              {/* Cari Filter */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Cari</label>
                <MultiSelectCari
                  selectedCariler={selectedCariler}
                  onCarilerChange={setSelectedCariler}
                  placeholder="Cari seçiniz..."
                />
              </div>

              {/* Tarih Filter */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Tarih</label>
                <MultiDateFilter
                  value={dateFilter}
                  onChange={setDateFilter}
                  className="w-full"
                />
              </div>
            </div>

            {/* Orta Grid: Kategori 1, 2, 3 */}
            <div className="space-y-3 lg:col-span-3 lg:border-r lg:border-muted lg:pr-6 lg:pl-2">
              {/* Kategori 1 Filter */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Kategori 1</label>
                <MultiSelectCategory
                  level={1}
                  selectedBrands={selectedBrands}
                  selectedCategories={selectedCategories}
                  onCategoryChange={handleCategoryChange}
                  placeholder="Kategori 1 seçiniz..."
                />
              </div>

              {/* Kategori 2 Filter */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Kategori 2</label>
                <MultiSelectCategory
                  level={2}
                  selectedBrands={selectedBrands}
                  selectedCategories={selectedCategories}
                  onCategoryChange={handleCategoryChange}
                  placeholder="Kategori 2 seçiniz..."
                />
              </div>

              {/* Kategori 3 Filter */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Kategori 3</label>
                <MultiSelectCategory
                  level={3}
                  selectedBrands={selectedBrands}
                  selectedCategories={selectedCategories}
                  onCategoryChange={handleCategoryChange}
                  placeholder="Kategori 3 seçiniz..."
                />
              </div>
            </div>

            {/* Sağ Grid: Seçili Filtreler */}
            <div className="space-y-3 lg:col-span-5 lg:pl-2">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Seçili Filtreler</label>
                <div className="h-[240px] p-4 border rounded-md bg-muted/50 overflow-y-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                  <div className="space-y-4">
                    {/* Markalar Section */}
                    {selectedBrands.length > 0 && (
                      <div className="filter-section space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">📋 Markalar</span>
                            <Badge variant="secondary" className="h-5 px-2 text-xs">
                              {selectedBrands.length}
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleClearBrands}
                            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            Temizle
                          </Button>
                        </div>
                        <div className="badges-container overflow-x-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                          <div className="flex gap-1.5 min-w-max pb-1">
                            {selectedBrands.map((brand) => (
                              <Badge
                                key={brand.id}
                                variant="default"
                                className="text-xs px-2 py-1 pr-1 flex items-center gap-1 shrink-0"
                              >
                                <span className="whitespace-nowrap">{brand.name}</span>
                                <button
                                  onClick={() => handleRemoveBrand(brand.id)}
                                  className="ml-1 rounded-sm opacity-70 hover:opacity-100 hover:bg-primary-foreground hover:text-primary"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Cariler Section */}
                    {selectedCariler.length > 0 && (
                      <div className="filter-section space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">👥 Cariler</span>
                            <Badge variant="secondary" className="h-5 px-2 text-xs">
                              {selectedCariler.length}
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleClearCariler}
                            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            Temizle
                          </Button>
                        </div>
                        <div className="badges-container overflow-x-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                          <div className="flex gap-1.5 min-w-max pb-1">
                            <TooltipProvider>
                              {selectedCariler.map((cari) => (
                                <Tooltip key={cari.cari_kod}>
                                  <TooltipTrigger asChild>
                                    <Badge
                                      variant="secondary"
                                      className="text-xs px-2 py-1 pr-1 flex items-center gap-1 shrink-0 cursor-help"
                                    >
                                      <span className="whitespace-nowrap">
                                        {cari.cari_unvan.slice(0, 4)}
                                        {cari.cari_unvan.length > 4 ? '...' : ''}
                                      </span>
                                      <button
                                        onClick={() => handleRemoveCari(cari.cari_kod)}
                                        className="ml-1 rounded-sm opacity-70 hover:opacity-100 hover:bg-secondary-foreground hover:text-secondary"
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent side="top" className="max-w-xs">
                                    <div className="space-y-1">
                                      <div className="font-medium">{cari.cari_unvan}</div>
                                      <div className="text-xs opacity-75">
                                        Kod: {cari.cari_kod} • Para: {cari.cari_doviz_cinsi}
                                        {(cari.total_transactions || 0) > 0 && (
                                          <> • İşlem: {formatTransactionCount(cari.total_transactions)}</>
                                        )}
                                      </div>
                                    </div>
                                  </TooltipContent>
                                </Tooltip>
                              ))}
                            </TooltipProvider>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Tarih Section */}
                    {dateFilter.dateRange && (
                      <div className="filter-section space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">📅 Tarih</span>
                            <Badge variant="secondary" className="h-5 px-2 text-xs">
                              1
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleClearDateFilter}
                            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            Temizle
                          </Button>
                        </div>
                        <div className="badges-container overflow-x-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                          <div className="flex gap-1.5 min-w-max pb-1">
                            <Badge
                              variant="outline"
                              className="text-xs px-3 py-1 pr-1 flex items-center gap-1 shrink-0"
                            >
                              <span className="whitespace-nowrap">
                                {dateFilter.mode === 'quick' && dateFilter.quickRange 
                                  ? getQuickDateRanges().find(r => r.key === dateFilter.quickRange)?.label
                                  : `${dateFilter.dateRange.from?.toLocaleDateString('tr-TR')} - ${dateFilter.dateRange.to?.toLocaleDateString('tr-TR')}`
                                }
                              </span>
                              <button
                                onClick={handleClearDateFilter}
                                className="ml-1 rounded-sm opacity-70 hover:opacity-100 hover:bg-muted-foreground hover:text-muted"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Kategori 1 Section */}
                    {selectedCategories.kategori1 && selectedCategories.kategori1.length > 0 && (
                      <div className="filter-section space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">🏷️ Kategori 1</span>
                            <Badge variant="secondary" className="h-5 px-2 text-xs">
                              {selectedCategories.kategori1.length}
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleClearCategoryLevel(1)}
                            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            Temizle
                          </Button>
                        </div>
                        <div className="badges-container overflow-x-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                          <div className="flex gap-1.5 min-w-max pb-1">
                            {selectedCategories.kategori1.map((cat, index) => (
                              <Badge
                                key={index}
                                variant={cat === 'Tümü' ? 'default' : 'secondary'}
                                className="text-xs px-2 py-1 pr-1 flex items-center gap-1 shrink-0"
                              >
                                <span className="whitespace-nowrap">{cat}</span>
                                <button
                                  onClick={() => handleRemoveCategory(1, cat)}
                                  className="ml-1 rounded-sm opacity-70 hover:opacity-100 hover:bg-secondary-foreground hover:text-secondary"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Kategori 2 Section */}
                    {selectedCategories.kategori2 && selectedCategories.kategori2.length > 0 && (
                      <div className="filter-section space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">🏷️ Kategori 2</span>
                            <Badge variant="secondary" className="h-5 px-2 text-xs">
                              {selectedCategories.kategori2.length}
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleClearCategoryLevel(2)}
                            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            Temizle
                          </Button>
                        </div>
                        <div className="badges-container overflow-x-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                          <div className="flex gap-1.5 min-w-max pb-1">
                            {selectedCategories.kategori2.map((cat, index) => (
                              <Badge
                                key={index}
                                variant={cat === 'Tümü' ? 'default' : 'secondary'}
                                className="text-xs px-2 py-1 pr-1 flex items-center gap-1 shrink-0"
                              >
                                <span className="whitespace-nowrap">{cat}</span>
                                <button
                                  onClick={() => handleRemoveCategory(2, cat)}
                                  className="ml-1 rounded-sm opacity-70 hover:opacity-100 hover:bg-secondary-foreground hover:text-secondary"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Kategori 3 Section */}
                    {selectedCategories.kategori3 && selectedCategories.kategori3.length > 0 && (
                      <div className="filter-section space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">🏷️ Kategori 3</span>
                            <Badge variant="secondary" className="h-5 px-2 text-xs">
                              {selectedCategories.kategori3.length}
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleClearCategoryLevel(3)}
                            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            Temizle
                          </Button>
                        </div>
                        <div className="badges-container overflow-x-auto scrollbar-thin scrollbar-thumb-muted scrollbar-track-transparent">
                          <div className="flex gap-1.5 min-w-max pb-1">
                            {selectedCategories.kategori3.map((cat, index) => (
                              <Badge
                                key={index}
                                variant={cat === 'Tümü' ? 'default' : 'secondary'}
                                className="text-xs px-2 py-1 pr-1 flex items-center gap-1 shrink-0"
                              >
                                <span className="whitespace-nowrap">{cat}</span>
                                <button
                                  onClick={() => handleRemoveCategory(3, cat)}
                                  className="ml-1 rounded-sm opacity-70 hover:opacity-100 hover:bg-secondary-foreground hover:text-secondary"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Filtre Özeti */}
                    {(selectedBrands.length > 0 || selectedCariler.length > 0 || dateFilter.dateRange || selectedCategories.kategori1?.length || selectedCategories.kategori2?.length || selectedCategories.kategori3?.length) && (
                      <div className="pt-3 border-t border-border/50">
                        <div className="flex items-center justify-between">
                          <div className="text-xs text-muted-foreground">
                            Toplam filtre: {[
                              selectedBrands.length,
                              selectedCariler.length,
                              (selectedCategories.kategori1?.length || 0),
                              (selectedCategories.kategori2?.length || 0),
                              (selectedCategories.kategori3?.length || 0),
                              (dateFilter.dateRange ? 1 : 0)
                            ].filter(count => count > 0).length} aktif
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedBrands([]);
                              setSelectedCariler([]);
                              setSelectedCategories({ kategori1: [], kategori2: [], kategori3: [] });
                              handleClearDateFilter();
                            }}
                            className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive"
                          >
                            Tüm Filtreleri Temizle
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Boş Durum */}
                    {selectedBrands.length === 0 && selectedCariler.length === 0 && !dateFilter.dateRange && 
                     !selectedCategories.kategori1?.length && !selectedCategories.kategori2?.length && !selectedCategories.kategori3?.length && (
                      <div className="text-center py-12 text-muted-foreground">
                        <div className="text-sm font-medium">Henüz filtre seçilmedi</div>
                        <div className="text-xs mt-2 opacity-75">
                          Sol taraftan marka, cari, kategori ve tarih filtrelerini seçerek başlayın
                        </div>
                        <div className="text-xs mt-1 opacity-60">
                          Seçilen filtreler burada görüntülenecektir
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>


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