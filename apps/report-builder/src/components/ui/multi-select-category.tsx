'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search, X } from 'lucide-react';
import { useDebounce } from '@/lib/hooks/use-debounce';
import {
  fetchCategoriesLevel1,
  fetchCategoriesLevel2,
  fetchCategoriesLevel3,
  CategoryFilterItem
} from '@/lib/api-client';
import { cn } from '@/lib/utils';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Brand } from '@/components/ui/multi-select-brand';

// Selected categories state structure
export interface SelectedCategories {
  kategori1?: string[];
  kategori2?: string[];
  kategori3?: string[];
}

interface MultiSelectCategoryProps {
  level: 1 | 2 | 3;
  selectedBrands: Brand[];
  selectedCategories: SelectedCategories;
  onCategoryChange: (level: number, categories: string[]) => void;
  placeholder?: string;
  disabled?: boolean;
  showAllOption?: boolean; // For levels 2&3
  className?: string;
}

export function MultiSelectCategory({
  level,
  selectedBrands,
  selectedCategories,
  onCategoryChange,
  placeholder = "Kategori seçiniz...",
  disabled = false,
  showAllOption = false,
  className
}: MultiSelectCategoryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedForAdd, setSelectedForAdd] = useState<string[]>([]);

  // Debounce search term for API efficiency
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Get current level's selected categories
  const currentLevelSelected = selectedCategories[`kategori${level}` as keyof SelectedCategories] || [];

  // Prepare query parameters based on level and dependencies
  const queryParams = useMemo(() => {
    const brands = selectedBrands.map(b => b.id.toString());
    
    switch (level) {
      case 1:
        return { brands: brands.length > 0 ? brands : undefined };
      case 2:
        const kategori1 = selectedCategories.kategori1?.[0]; // Take first for dependency
        return kategori1 ? { kategori1, brands: brands.length > 0 ? brands : undefined } : null;
      case 3:
        const kat1 = selectedCategories.kategori1?.[0];
        const kat2 = selectedCategories.kategori2?.[0];
        return (kat1 && kat2) ? { kategori1: kat1, kategori2: kat2, brands: brands.length > 0 ? brands : undefined } : null;
      default:
        return null;
    }
  }, [level, selectedBrands, selectedCategories]);

  // Choose the appropriate fetch function based on level
  const fetchFunction = useMemo(() => {
    switch (level) {
      case 1: return fetchCategoriesLevel1;
      case 2: return fetchCategoriesLevel2;
      case 3: return fetchCategoriesLevel3;
      default: return fetchCategoriesLevel1;
    }
  }, [level]);

  // Fetch categories based on level and dependencies
  const { data: categoriesData, isLoading, error } = useQuery({
    queryKey: ['categories', level, debouncedSearchTerm, queryParams],
    queryFn: () => {
      if (!queryParams && level > 1) {
        // Return empty result if dependencies not met
        return { categories: [], total: 0, level, applied_filters: {} };
      }
      return fetchFunction(queryParams || {});
    },
    enabled: level === 1 || queryParams !== null, // Only fetch if dependencies are met
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Filter categories based on search term
  const filteredCategories = useMemo(() => {
    if (!categoriesData?.categories) return [];
    
    if (!debouncedSearchTerm) {
      return categoriesData.categories;
    }
    
    return categoriesData.categories.filter(cat => 
      cat.name.toLowerCase().includes(debouncedSearchTerm.toLowerCase())
    );
  }, [categoriesData?.categories, debouncedSearchTerm]);

  // Add "Tümü" option for levels 2 and 3
  const displayCategories = useMemo(() => {
    const categories = [...filteredCategories];
    
    if (showAllOption && level > 1 && categories.length > 0 && !debouncedSearchTerm) {
      categories.unshift({
        id: 'all',
        name: 'Tümü',
        slug: 'all',
        full_path: 'Tümü',
        record_count: categories.reduce((sum, cat) => sum + cat.record_count, 0),
        parent_id: undefined
      });
    }
    
    return categories;
  }, [filteredCategories, showAllOption, level, debouncedSearchTerm]);

  // Reset search and selections when popover closes
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
      setSelectedForAdd([]);
    }
  }, [isOpen]);

  // Auto-clear cascading: Level 1 change clears Level 2&3
  useEffect(() => {
    if (level === 1) {
      // When level 1 changes, clear level 2 and 3
      const currentSelected = selectedCategories.kategori1 || [];
      if (currentSelected.length === 0) {
        // Level 1 was cleared, clear dependent levels
        if (selectedCategories.kategori2?.length || selectedCategories.kategori3?.length) {
          onCategoryChange(2, []);
          onCategoryChange(3, []);
        }
      }
    } else if (level === 2) {
      // When level 2 changes, clear level 3
      const currentSelected = selectedCategories.kategori2 || [];
      if (currentSelected.length === 0) {
        if (selectedCategories.kategori3?.length) {
          onCategoryChange(3, []);
        }
      }
    }
  }, [selectedCategories, level, onCategoryChange]);

  // Handle category toggle for adding
  const handleCategoryToggle = (categoryId: string) => {
    setSelectedForAdd(current => {
      const exists = current.includes(categoryId);
      if (exists) {
        return current.filter(id => id !== categoryId);
      } else {
        // Handle "Tümü" special case
        if (categoryId === 'all') {
          // If "Tümü" is selected, clear all other selections
          return ['all'];
        } else {
          // If individual category is selected, remove "Tümü" if present
          const newSelection = current.filter(id => id !== 'all');
          return [...newSelection, categoryId];
        }
      }
    });
  };

  // Handle "Tümü" selection - if selected, clear all others
  const handleAllSelection = () => {
    const allSelected = selectedForAdd.includes('all');
    if (allSelected) {
      setSelectedForAdd([]);
    } else {
      setSelectedForAdd(['all']);
    }
  };

  // Add selected categories to the main selection
  const handleAddCategories = () => {
    if (selectedForAdd.length > 0) {
      // Convert selected IDs to names for storage
      const selectedNames = selectedForAdd.map(id => {
        if (id === 'all') return 'Tümü';
        const category = displayCategories.find(cat => cat.id === id);
        return category?.name || id;
      });
      
      onCategoryChange(level, selectedNames);
      setSelectedForAdd([]);
      setIsOpen(false);
    }
  };

  // Remove individual category from selection
  const handleRemoveCategory = (categoryName: string) => {
    const currentSelected = currentLevelSelected.filter(name => name !== categoryName);
    onCategoryChange(level, currentSelected);
  };

  // Clear all selected categories for this level
  const handleClearAll = () => {
    onCategoryChange(level, []);
  };

  // Check if category is disabled (depends on level dependencies)
  const isComponentDisabled = useMemo(() => {
    if (disabled) return true;
    
    // Level 2 disabled if no kategori1 selected
    if (level === 2 && (!selectedCategories.kategori1 || selectedCategories.kategori1.length === 0)) {
      return true;
    }
    
    // Level 3 disabled if no kategori1 or kategori2 selected
    if (level === 3) {
      const hasKat1 = selectedCategories.kategori1 && selectedCategories.kategori1.length > 0;
      const hasKat2 = selectedCategories.kategori2 && selectedCategories.kategori2.length > 0;
      return !hasKat1 || !hasKat2;
    }
    
    return false;
  }, [disabled, level, selectedCategories]);

  // Generate placeholder based on level and dependencies
  const getPlaceholder = () => {
    if (isComponentDisabled) {
      if (level === 2) return "Önce Kategori 1 seçiniz...";
      if (level === 3) return "Önce Kategori 1 ve 2 seçiniz...";
    }
    return placeholder;
  };

  return (
    <div className={cn("space-y-2", className)}>
      {/* Multi-Select Trigger */}
      <Popover open={isOpen && !isComponentDisabled} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            disabled={isComponentDisabled}
            className="w-full justify-between text-left font-normal"
          >
            <span className="truncate">
              {currentLevelSelected.length === 0 
                ? getPlaceholder()
                : `${currentLevelSelected.length} kategori seçildi`
              }
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        
        <PopoverContent className="w-80 p-0" align="start">
          <div className="p-3 border-b">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Kategori ara..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-4"
                autoFocus
              />
            </div>
            
            {/* Level and Dependency Info */}
            <div className="mt-2 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Badge variant="outline" className="h-5 px-1.5 text-xs">
                  Kategori {level}
                </Badge>
                {selectedBrands.length > 0 && (
                  <span>• {selectedBrands.length} marka filtreli</span>
                )}
                {level > 1 && (
                  <span>• Hiyerarşik bağımlı</span>
                )}
              </div>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {/* Loading State */}
            {isLoading && (
              <div className="p-4 text-center text-sm text-muted-foreground">
                Kategoriler yükleniyor...
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="p-4 text-center text-sm text-destructive">
                Hata: Kategoriler yüklenemedi
              </div>
            )}

            {/* No Dependencies Met */}
            {!isLoading && !error && level > 1 && !queryParams && (
              <div className="p-4 text-center text-sm text-muted-foreground">
                {level === 2 ? 'Önce Kategori 1 seçiniz' : 'Önce Kategori 1 ve 2 seçiniz'}
              </div>
            )}

            {/* Category List */}
            {!isLoading && !error && queryParams && (
              <div className="p-2">
                {displayCategories.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    {searchTerm ? 'Arama kriterine uygun kategori bulunamadı' : 'Kategori bulunamadı'}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {displayCategories.map((category) => {
                      const isSelectedForAdd = selectedForAdd.includes(category.id);
                      const isAlreadySelected = currentLevelSelected.includes(category.name);
                      
                      return (
                        <div
                          key={category.id}
                          className={cn(
                            "flex items-center space-x-2 rounded-md px-2 py-1.5 text-sm transition-colors",
                            !isAlreadySelected && "cursor-pointer hover:bg-accent hover:text-accent-foreground",
                            isSelectedForAdd && "bg-accent text-accent-foreground",
                            isAlreadySelected && "opacity-50 cursor-not-allowed"
                          )}
                          onClick={() => !isAlreadySelected && handleCategoryToggle(category.id)}
                        >
                          {/* Checkbox */}
                          <Checkbox
                            checked={isSelectedForAdd}
                            disabled={isAlreadySelected}
                            className="h-4 w-4"
                          />

                          {/* Category Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={cn(
                                "truncate font-medium",
                                category.id === 'all' && "text-primary font-semibold"
                              )}>
                                {category.name}
                              </span>
                              
                              {/* Record count */}
                              <span className="text-xs text-muted-foreground shrink-0">
                                ({category.record_count})
                              </span>
                              
                              {isAlreadySelected && (
                                <Badge variant="default" className="h-4 px-1.5 text-xs">
                                  Seçildi
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          {!isLoading && !error && displayCategories.length > 0 && (
            <div className="border-t p-2">
              <Button
                onClick={handleAddCategories}
                disabled={selectedForAdd.length === 0}
                className="w-full"
                size="sm"
              >
                Ekle ({selectedForAdd.length})
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

    </div>
  );
}