'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search, Plus, X } from 'lucide-react';
import { useDebounce } from '@/lib/hooks/use-debounce';
import { fetchBrands, BrandItem } from '@/lib/api-client';
import { cn } from '@/lib/utils';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

export interface Brand {
  id: number;
  name: string;
  is_active: boolean;
}

interface MultiSelectBrandProps {
  selectedBrands: Brand[];
  onBrandsChange: (brands: Brand[]) => void;
  className?: string;
  placeholder?: string;
}

export function MultiSelectBrand({
  selectedBrands,
  onBrandsChange,
  className,
  placeholder = "Marka seçiniz..."
}: MultiSelectBrandProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedForAdd, setSelectedForAdd] = useState<Brand[]>([]);

  // Debounce search term for API efficiency
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Fetch brands with search
  const { data: brandsData, isLoading, error } = useQuery({
    queryKey: ['brands', debouncedSearchTerm],
    queryFn: () => fetchBrands({ 
      search: debouncedSearchTerm || undefined,
      limit: 50 
    }),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Convert API brands to component Brand interface
  const availableBrands: Brand[] = useMemo(() => {
    if (!brandsData?.brands) return [];
    
    return brandsData.brands.map((brand: BrandItem): Brand => ({
      id: brand.id,
      name: brand.name,
      is_active: brand.is_active
    })).filter(brand => 
      // Filter out already selected brands
      !selectedBrands.find(selected => selected.id === brand.id)
    );
  }, [brandsData?.brands, selectedBrands]);

  // Reset search when popover closes
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
      setSelectedForAdd([]);
    }
  }, [isOpen]);

  // Handle individual brand selection for adding
  const handleBrandToggle = (brand: Brand) => {
    setSelectedForAdd(current => {
      const exists = current.find(b => b.id === brand.id);
      if (exists) {
        return current.filter(b => b.id !== brand.id);
      } else {
        return [...current, brand];
      }
    });
  };

  // Add selected brands to the main selection
  const handleAddBrands = () => {
    if (selectedForAdd.length > 0) {
      // Prevent duplicates by filtering
      const newBrands = selectedForAdd.filter(
        brand => !selectedBrands.find(selected => selected.id === brand.id)
      );
      onBrandsChange([...selectedBrands, ...newBrands]);
      setSelectedForAdd([]);
      setIsOpen(false);
    }
  };

  // Remove individual brand from selection
  const handleRemoveBrand = (brandId: number) => {
    onBrandsChange(selectedBrands.filter(brand => brand.id !== brandId));
  };

  // Clear all selected brands
  const handleClearAll = () => {
    onBrandsChange([]);
  };

  return (
    <div className={cn("space-y-2", className)}>
      {/* Multi-Select Trigger */}
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            className="w-44 justify-between text-left font-normal"
          >
            <span className="truncate">
              {selectedBrands.length === 0 
                ? placeholder
                : `${selectedBrands.length} marka seçildi`
              }
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        
        <PopoverContent className="w-44 p-0" align="start">
          <div className="p-3 border-b">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Marka ara..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4"
                autoFocus
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {/* Loading State */}
            {isLoading && (
              <div className="p-4 text-center text-sm text-muted-foreground">
                Markalar yükleniyor...
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="p-4 text-center text-sm text-destructive">
                Hata: Markalar yüklenemedi
              </div>
            )}

            {/* Brand List */}
            {!isLoading && !error && (
              <div className="p-2">
                {availableBrands.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    {searchTerm ? 'Arama kriterine uygun marka bulunamadı' : 'Tüm markalar seçilmiş'}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {availableBrands.map((brand) => {
                      const isSelectedForAdd = selectedForAdd.find(b => b.id === brand.id);
                      return (
                        <div
                          key={brand.id}
                          onClick={() => handleBrandToggle(brand)}
                          className={cn(
                            "flex items-center space-x-2 rounded-md px-2 py-1.5 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground transition-colors",
                            isSelectedForAdd && "bg-accent text-accent-foreground"
                          )}
                        >
                          <div className={cn(
                            "flex h-4 w-4 items-center justify-center rounded-sm border border-primary",
                            isSelectedForAdd 
                              ? "bg-primary text-primary-foreground" 
                              : "border-muted-foreground"
                          )}>
                            {isSelectedForAdd && (
                              <div className="h-2 w-2 bg-primary-foreground rounded-xs" />
                            )}
                          </div>
                          <span className="flex-1 truncate">{brand.name}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          {!isLoading && !error && availableBrands.length > 0 && (
            <div className="border-t p-2">
              <Button
                onClick={handleAddBrands}
                disabled={selectedForAdd.length === 0}
                className="w-full"
                size="sm"
              >
                <Plus className="mr-2 h-4 w-4" />
                Ekle ({selectedForAdd.length})
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Selected Brands Display */}
      {selectedBrands.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              Seçili Markalar ({selectedBrands.length})
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearAll}
              className="h-auto p-0 text-xs text-muted-foreground hover:text-destructive"
            >
              Tümünü Temizle
            </Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {selectedBrands.map((brand) => (
              <Badge
                key={brand.id}
                variant="secondary"
                className="text-xs px-2 py-1 pr-1 flex items-center gap-1 max-w-40"
              >
                <span className="truncate">{brand.name}</span>
                <button
                  onClick={() => handleRemoveBrand(brand.id)}
                  className="ml-1 rounded-sm opacity-70 hover:opacity-100 hover:bg-secondary-foreground hover:text-secondary"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}