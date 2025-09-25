'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search, Plus, X, TrendingUp, Activity } from 'lucide-react';
import { useDebounce } from '@/lib/hooks/use-debounce';
import { fetchCarilerFilter, CariFilterItem } from '@/lib/api-client';
import { cn } from '@/lib/utils';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

export interface Cari {
  cari_kod: string;
  cari_unvan: string;
  cari_doviz_cinsi: string;
  // Transaction stats from enhanced API
  total_transactions?: number;
  last_3_months_count?: number;
  last_transaction_date?: string;
}

interface MultiSelectCariProps {
  selectedCariler: Cari[];
  onCarilerChange: (cariler: Cari[]) => void;
  className?: string;
  placeholder?: string;
}

export function MultiSelectCari({
  selectedCariler,
  onCarilerChange,
  className,
  placeholder = "Cari seçiniz..."
}: MultiSelectCariProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedForAdd, setSelectedForAdd] = useState<Cari[]>([]);
  const [persistentSearchTerm, setPersistentSearchTerm] = useState(''); // Persist search across selections
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Debounce search term for API efficiency
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Fetch cariler with search and transaction stats
  const { data: carilerData, isLoading, error } = useQuery({
    queryKey: ['cariler-filter', debouncedSearchTerm],
    queryFn: () => fetchCarilerFilter({ 
      search: debouncedSearchTerm || undefined,
      limit: 50 
    }),
    staleTime: 3 * 60 * 1000, // 3 minutes (matching backend cache)
    gcTime: 10 * 60 * 1000, // 10 minutes
  });

  // Convert API cariler to component Cari interface with transaction stats
  const availableCariler: Cari[] = useMemo(() => {
    if (!carilerData?.cariler) return [];
    
    return carilerData.cariler.map((cari: CariFilterItem): Cari => ({
      cari_kod: cari.cari_kod,
      cari_unvan: cari.cari_unvan,
      cari_doviz_cinsi: cari.cari_doviz_cinsi,
      total_transactions: cari.total_transactions,
      last_3_months_count: cari.last_3_months_count,
      last_transaction_date: cari.last_transaction_date
    })).filter(cari => 
      // Filter out already selected cariler
      !selectedCariler.find(selected => selected.cari_kod === cari.cari_kod)
    );
  }, [carilerData?.cariler, selectedCariler]);

  // Improved search persistence - don't reset on selection
  useEffect(() => {
    if (!isOpen) {
      // Clear temporary selections but keep search term for next interaction
      setSelectedForAdd([]);
      // Only clear search if user closed without selecting anything
      if (persistentSearchTerm && selectedForAdd.length === 0) {
        setPersistentSearchTerm('');
        setSearchTerm('');
      }
    } else {
      // Restore persistent search term when opening
      if (persistentSearchTerm) {
        setSearchTerm(persistentSearchTerm);
      }
      // Auto-focus search input
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  // Handle individual cari selection for adding
  const handleCariToggle = (cari: Cari) => {
    setSelectedForAdd(current => {
      const exists = current.find(c => c.cari_kod === cari.cari_kod);
      if (exists) {
        return current.filter(c => c.cari_kod !== cari.cari_kod);
      } else {
        return [...current, cari];
      }
    });
  };

  // Enhanced add handler - maintains search for multi-selection workflow
  const handleAddCariler = () => {
    if (selectedForAdd.length > 0) {
      // Prevent duplicates by filtering
      const newCariler = selectedForAdd.filter(
        cari => !selectedCariler.find(selected => selected.cari_kod === cari.cari_kod)
      );
      onCarilerChange([...selectedCariler, ...newCariler]);
      setSelectedForAdd([]);
      // Keep search term for continued selection
      setPersistentSearchTerm(searchTerm);
      // Don't close popover - allow continued selection
      // User can close manually or by clicking outside
    }
  };

  // Remove individual cari from selection
  const handleRemoveCari = (cariKod: string) => {
    onCarilerChange(selectedCariler.filter(cari => cari.cari_kod !== cariKod));
  };

  // Clear all selected cariler
  const handleClearAll = () => {
    onCarilerChange([]);
  };

  // Format transaction count for display
  const formatTransactionCount = (count?: number) => {
    if (!count) return null;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
    return count.toString();
  };

  // Format date for display
  const formatLastTransaction = (dateStr?: string) => {
    if (!dateStr) return null;
    const date = new Date(dateStr);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffDays === 0) return 'Bugün';
    if (diffDays === 1) return 'Dün';
    if (diffDays < 7) return `${diffDays} gün önce`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} hafta önce`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} ay önce`;
    return `${Math.floor(diffDays / 365)} yıl önce`;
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
            className="w-full justify-between text-left font-normal"
          >
            <span className="truncate">
              {selectedCariler.length === 0 
                ? placeholder
                : `${selectedCariler.length} cari seçildi`
              }
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        
        <PopoverContent className="w-96 p-0" align="start">
          <div className="p-3 border-b">
            {/* Enhanced Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                placeholder="Cari ara... (kod veya unvan)"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPersistentSearchTerm(e.target.value);
                }}
                className="pl-9 pr-4"
                autoFocus
              />
            </div>
            {/* Search hint */}
            {searchTerm && (
              <div className="mt-2 text-xs text-muted-foreground">
                Aramaya devam edebilir veya mevcut sonuçlardan seçim yapabilirsiniz
              </div>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {/* Loading State */}
            {isLoading && (
              <div className="p-4 text-center text-sm text-muted-foreground">
                Cariler yükleniyor...
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="p-4 text-center text-sm text-destructive">
                Hata: Cariler yüklenemedi
              </div>
            )}

            {/* Cari List with Transaction Stats */}
            {!isLoading && !error && (
              <div className="p-2">
                {availableCariler.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    {searchTerm ? 'Cari bulunamadı' : 'Tüm cariler seçilmiş'}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {availableCariler.map((cari) => {
                      const isSelectedForAdd = selectedForAdd.find(c => c.cari_kod === cari.cari_kod);
                      const hasRecentActivity = (cari.last_3_months_count || 0) > 0;
                      const isHighVolume = (cari.total_transactions || 0) > 100;
                      
                      return (
                        <div
                          key={cari.cari_kod}
                          onClick={() => handleCariToggle(cari)}
                          className={cn(
                            "flex items-center space-x-2 rounded-md px-2 py-2 text-sm cursor-pointer hover:bg-accent hover:text-accent-foreground transition-colors",
                            isSelectedForAdd && "bg-accent text-accent-foreground"
                          )}
                        >
                          <div className={cn(
                            "flex h-4 w-4 items-center justify-center rounded-sm border border-primary shrink-0",
                            isSelectedForAdd 
                              ? "bg-primary text-primary-foreground" 
                              : "border-muted-foreground"
                          )}>
                            {isSelectedForAdd && (
                              <div className="h-2 w-2 bg-primary-foreground rounded-xs" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-medium">{cari.cari_unvan}</span>
                              {/* Currency badge */}
                              <Badge 
                                variant={cari.cari_doviz_cinsi === 'USD' ? 'default' : cari.cari_doviz_cinsi === 'EUR' ? 'secondary' : 'outline'}
                                className="h-5 px-1.5 text-xs shrink-0"
                              >
                                {cari.cari_doviz_cinsi}
                              </Badge>
                              {/* Transaction activity badges */}
                              {hasRecentActivity && (
                                <Badge variant="secondary" className="h-5 px-1.5 text-xs">
                                  <TrendingUp className="h-3 w-3 mr-0.5" />
                                  Aktif
                                </Badge>
                              )}
                              {isHighVolume && (
                                <Badge variant="outline" className="h-5 px-1.5 text-xs">
                                  <Activity className="h-3 w-3 mr-0.5" />
                                  {formatTransactionCount(cari.total_transactions)}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span>{cari.cari_kod}</span>
                              <span>•</span>
                              <span>{cari.cari_doviz_cinsi}</span>
                              {cari.last_transaction_date && (
                                <>
                                  <span>•</span>
                                  <span className="text-xs">
                                    Son: {formatLastTransaction(cari.last_transaction_date)}
                                  </span>
                                </>
                              )}
                            </div>
                            {/* Transaction stats line */}
                            {(cari.total_transactions || 0) > 0 && (
                              <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                                <span>Toplam: {formatTransactionCount(cari.total_transactions)} işlem</span>
                                {(cari.last_3_months_count || 0) > 0 && (
                                  <span className="text-green-600 dark:text-green-400">
                                    Son 3 ay: {formatTransactionCount(cari.last_3_months_count)}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Enhanced Actions - Show selected count */}
          {!isLoading && !error && (availableCariler.length > 0 || selectedForAdd.length > 0) && (
            <div className="border-t p-2 space-y-2">
              {selectedForAdd.length > 0 && (
                <div className="text-xs text-muted-foreground px-2">
                  {selectedForAdd.length} cari seçildi
                </div>
              )}
              <Button
                onClick={handleAddCariler}
                disabled={selectedForAdd.length === 0}
                className="w-full"
                size="sm"
              >
                <Plus className="mr-2 h-4 w-4" />
                Seçilenleri Ekle ({selectedForAdd.length})
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>

      {/* Enhanced Selected Cariler Display with Transaction Info */}
      {selectedCariler.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              Seçili Cariler ({selectedCariler.length})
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
            {selectedCariler.map((cari) => (
              <Badge
                key={cari.cari_kod}
                variant="secondary"
                className="text-xs px-2 py-1 pr-1 flex items-center gap-1 max-w-80"
              >
                <span className="truncate flex items-center gap-1">
                  {cari.cari_unvan}
                  <Badge 
                    variant={cari.cari_doviz_cinsi === 'USD' ? 'default' : cari.cari_doviz_cinsi === 'EUR' ? 'secondary' : 'outline'}
                    className="h-4 px-1 text-xs shrink-0"
                  >
                    {cari.cari_doviz_cinsi}
                  </Badge>
                  {(cari.total_transactions || 0) > 100 && (
                    <span className="text-xs opacity-70">
                      ({formatTransactionCount(cari.total_transactions)})
                    </span>
                  )}
                  <span className="text-xs opacity-60">
                    • {cari.cari_kod}
                  </span>
                </span>
                <button
                  onClick={() => handleRemoveCari(cari.cari_kod)}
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