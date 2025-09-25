'use client';

import { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search, Plus, X, TreePine, ChevronRight } from 'lucide-react';
import { useDebounce } from '@/lib/hooks/use-debounce';
import { fetchCategories, fetchCategoriesFiltered, CategoryItem, Brand, Cari } from '@/lib/api-client';
import { cn } from '@/lib/utils';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

export interface Category {
  id: string;
  name: string;
  level: 1 | 2 | 3;
  parent_id?: string;
  full_path?: string;
  is_available: boolean;
  product_count: number;
}

interface MultiSelectCategoryProps {
  selectedCategories: Category[];
  onCategoriesChange: (categories: Category[]) => void;
  selectedBrands?: Brand[];
  selectedCariler?: Cari[];
  className?: string;
  placeholder?: string;
  disabled?: boolean;
}

export function MultiSelectCategory({
  selectedCategories,
  onCategoriesChange,
  selectedBrands = [],
  selectedCariler = [],
  className,
  placeholder = "Kategori seçiniz...",
  disabled = false
}: MultiSelectCategoryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedForAdd, setSelectedForAdd] = useState<Category[]>([]);
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  // Debounce search term for API efficiency
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Determine if we should use filtered API (when brands or cariler are selected)
  const hasFilters = selectedBrands.length > 0 || selectedCariler.length > 0;

  // Fetch categories with hierarchical structure
  const { data: categoriesData, isLoading, error } = useQuery({
    queryKey: ['categories', debouncedSearchTerm, hasFilters, selectedBrands.map(b => b.id), selectedCariler.map(c => c.cari_kod)],
    queryFn: () => {
      if (hasFilters) {
        // Use filtered categories API
        return fetchCategoriesFiltered({ 
          search: debouncedSearchTerm || undefined,
          limit: 500,
          flat: false,
          brands: selectedBrands.map(b => b.id.toString()),
          cariler: selectedCariler.map(c => c.cari_kod)
        });
      } else {
        // Use regular categories API
        return fetchCategories({ 
          search: debouncedSearchTerm || undefined,
          limit: 500,
          flat: false,
          includeCount: true
        });
      }
    },
    staleTime: hasFilters ? 1 * 60 * 1000 : 5 * 60 * 1000, // Shorter cache for filtered results
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Convert hierarchical API categories to flat list for selection
  const availableCategories: Category[] = useMemo(() => {
    if (!categoriesData?.hierarchical) return [];
    
    const flattenCategories = (cats: CategoryItem[], parentPath = ''): Category[] => {
      const result: Category[] = [];
      
      cats.forEach(cat => {
        const currentPath = parentPath ? `${parentPath} > ${cat.name}` : cat.name;
        
        // Add current category
        const category: Category = {
          id: cat.id,
          name: cat.name,
          level: cat.level,
          parent_id: cat.parent_id,
          full_path: currentPath,
          is_available: cat.is_available,
          product_count: 'product_count' in cat ? cat.product_count : ('filtered_count' in cat ? cat.filtered_count : 0)
        };
        
        // Only add if not already selected
        if (!selectedCategories.find(selected => selected.id === category.id)) {
          result.push(category);
        }
        
        // Recursively add children
        if (cat.children && cat.children.length > 0) {
          result.push(...flattenCategories(cat.children, currentPath));
        }
      });
      
      return result;
    };
    
    return flattenCategories(categoriesData.hierarchical);
  }, [categoriesData?.hierarchical, selectedCategories]);

  // Hierarchical categories for display
  const hierarchicalCategories: CategoryItem[] = useMemo(() => {
    return categoriesData?.hierarchical || [];
  }, [categoriesData?.hierarchical]);

  // Reset search when popover closes
  useEffect(() => {
    if (!isOpen) {
      setSearchTerm('');
      setSelectedForAdd([]);
    }
  }, [isOpen]);

  // Clear selected categories when filter dependencies change significantly
  useEffect(() => {
    // Only clear if we have selected categories and filters changed
    if (selectedCategories.length > 0 && hasFilters) {
      // Note: In a production app, you might want to be smarter about this
      // For now, we let the user manually manage their selections
    }
  }, [selectedBrands, selectedCariler]); // Don't include selectedCategories to avoid infinite loops

  // Handle category toggle for adding
  const handleCategoryToggle = (category: Category) => {
    setSelectedForAdd(current => {
      const exists = current.find(c => c.id === category.id);
      if (exists) {
        return current.filter(c => c.id !== category.id);
      } else {
        // Smart selection: If parent is selected, also include relevant children
        const newSelection = [...current, category];
        
        // If this is a parent category (level 1 or 2), optionally include children
        // For now, just select the individual category
        return newSelection;
      }
    });
  };

  // Handle category expansion in hierarchical view
  const handleCategoryExpand = (categoryId: string) => {
    setExpandedCategories(current => {
      const newSet = new Set(current);
      if (newSet.has(categoryId)) {
        newSet.delete(categoryId);
      } else {
        newSet.add(categoryId);
      }
      return newSet;
    });
  };

  // Add selected categories to the main selection
  const handleAddCategories = () => {
    if (selectedForAdd.length > 0) {
      // Prevent duplicates
      const newCategories = selectedForAdd.filter(
        category => !selectedCategories.find(selected => selected.id === category.id)
      );
      onCategoriesChange([...selectedCategories, ...newCategories]);
      setSelectedForAdd([]);
      setIsOpen(false);
    }
  };

  // Remove individual category from selection
  const handleRemoveCategory = (categoryId: string) => {
    onCategoriesChange(selectedCategories.filter(category => category.id !== categoryId));
  };

  // Clear all selected categories
  const handleClearAll = () => {
    onCategoriesChange([]);
  };

  // Render hierarchical category tree
  const renderCategoryTree = (categories: CategoryItem[], level = 0) => {
    return categories.map((category) => {
      const isSelectedForAdd = selectedForAdd.find(c => c.id === category.id);
      const hasChildren = category.children && category.children.length > 0;
      const isExpanded = expandedCategories.has(category.id);
      const isAlreadySelected = selectedCategories.find(c => c.id === category.id);
      
      const categoryItem: Category = {
        id: category.id,
        name: category.name,
        level: category.level,
        parent_id: category.parent_id,
        is_available: category.is_available,
        product_count: 'product_count' in category ? category.product_count : ('filtered_count' in category ? category.filtered_count : 0)
      };

      return (
        <div key={category.id} className="space-y-1">
          <div
            className={cn(
              "flex items-center space-x-2 rounded-md px-2 py-1.5 text-sm transition-colors",
              level > 0 && "ml-4",
              !isAlreadySelected && "cursor-pointer hover:bg-accent hover:text-accent-foreground",
              isSelectedForAdd && "bg-accent text-accent-foreground",
              isAlreadySelected && "opacity-50 cursor-not-allowed",
              !category.is_available && "opacity-40"
            )}
          >
            {/* Expand/Collapse Button */}
            {hasChildren && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleCategoryExpand(category.id);
                }}
                className="p-0.5 rounded hover:bg-muted"
              >
                <ChevronRight 
                  className={cn(
                    "h-3 w-3 transition-transform",
                    isExpanded && "rotate-90"
                  )} 
                />
              </button>
            )}
            {!hasChildren && <div className="w-4" />}

            {/* Checkbox */}
            {!isAlreadySelected && (
              <div 
                onClick={() => !isAlreadySelected && handleCategoryToggle(categoryItem)}
                className={cn(
                  "flex h-4 w-4 items-center justify-center rounded-sm border border-primary shrink-0",
                  isSelectedForAdd 
                    ? "bg-primary text-primary-foreground" 
                    : "border-muted-foreground",
                  !category.is_available && "opacity-40"
                )}
              >
                {isSelectedForAdd && (
                  <div className="h-2 w-2 bg-primary-foreground rounded-xs" />
                )}
              </div>
            )}

            {/* Category Info */}
            <div 
              className="flex-1 min-w-0"
              onClick={() => !isAlreadySelected && hasChildren && handleCategoryExpand(category.id)}
            >
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">
                  {category.name}
                </span>
                
                {/* Level badge */}
                <Badge 
                  variant={category.level === 1 ? 'default' : category.level === 2 ? 'secondary' : 'outline'}
                  className="h-4 px-1.5 text-xs shrink-0"
                >
                  {category.level === 1 ? 'Kat1' : category.level === 2 ? 'Kat2' : 'Kat3'}
                </Badge>

                {/* Product count */}
                <span className="text-xs text-muted-foreground shrink-0">
                  ({category.product_count})
                </span>
                
                {isAlreadySelected && (
                  <Badge variant="default" className="h-4 px-1.5 text-xs">
                    Seçildi
                  </Badge>
                )}
              </div>
            </div>
          </div>

          {/* Children */}
          {hasChildren && isExpanded && (
            <div className="ml-2">
              {renderCategoryTree(category.children!, level + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className={cn("space-y-2", className)}>
      {/* Multi-Select Trigger */}
      <Popover open={isOpen && !disabled} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={isOpen}
            disabled={disabled}
            className="w-full justify-between text-left font-normal"
          >
            <span className="truncate">
              {selectedCategories.length === 0 
                ? placeholder
                : `${selectedCategories.length} kategori seçildi`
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
            
            {/* Filter Status */}
            {hasFilters && (
              <div className="mt-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                    Dinamik
                  </Badge>
                  <span>
                    {selectedBrands.length > 0 && `${selectedBrands.length} marka`}
                    {selectedBrands.length > 0 && selectedCariler.length > 0 && ', '}
                    {selectedCariler.length > 0 && `${selectedCariler.length} cari`}
                    {' '}bazlı filtreleme aktif
                  </span>
                </div>
              </div>
            )}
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

            {/* Category Tree */}
            {!isLoading && !error && (
              <div className="p-2">
                {hierarchicalCategories.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    {searchTerm ? 'Arama kriterine uygun kategori bulunamadı' : 'Kategori bulunamadı'}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {renderCategoryTree(hierarchicalCategories)}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          {!isLoading && !error && hierarchicalCategories.length > 0 && (
            <div className="border-t p-2">
              <Button
                onClick={handleAddCategories}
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

      {/* Selected Categories Display */}
      {selectedCategories.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              Seçili Kategoriler ({selectedCategories.length})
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
            {selectedCategories.map((category) => (
              <Badge
                key={category.id}
                variant="secondary"
                className="text-xs px-2 py-1 pr-1 flex items-center gap-1 max-w-48"
              >
                <span className="truncate flex items-center gap-1">
                  <TreePine className="h-3 w-3" />
                  {category.name}
                  <Badge 
                    variant={category.level === 1 ? 'default' : category.level === 2 ? 'secondary' : 'outline'}
                    className="h-4 px-1 text-xs shrink-0"
                  >
                    {category.level === 1 ? 'K1' : category.level === 2 ? 'K2' : 'K3'}
                  </Badge>
                  <span className="text-xs opacity-60">
                    ({category.product_count})
                  </span>
                </span>
                <button
                  onClick={() => handleRemoveCategory(category.id)}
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