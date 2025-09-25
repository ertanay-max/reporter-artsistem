'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ChevronDown, Filter, Search } from 'lucide-react';

export interface FilterOption {
  label: string;
  value: string;
  checked: boolean;
}

interface ColumnFilterProps {
  columnName: string;
  filterType: 'text' | 'select';
  options?: FilterOption[];
  onFilterChange: (filters: FilterOption[]) => void;
  className?: string;
}

export function ColumnFilter({ 
  columnName, 
  filterType, 
  options = [], 
  onFilterChange, 
  className = "" 
}: ColumnFilterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterOptions, setFilterOptions] = useState<FilterOption[]>(options);

  useEffect(() => {
    setFilterOptions(options);
  }, [options]);

  const handleOptionToggle = (index: number) => {
    const newOptions = filterOptions.map((option, i) => 
      i === index ? { ...option, checked: !option.checked } : option
    );
    setFilterOptions(newOptions);
    onFilterChange(newOptions);
  };

  const handleSelectAll = () => {
    const newOptions = filterOptions.map(option => ({ ...option, checked: true }));
    setFilterOptions(newOptions);
    onFilterChange(newOptions);
  };

  const handleClearAll = () => {
    const newOptions = filterOptions.map(option => ({ ...option, checked: false }));
    setFilterOptions(newOptions);
    onFilterChange(newOptions);
  };

  const filteredOptions = filterOptions.filter(option =>
    option.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const checkedCount = filterOptions.filter(option => option.checked).length;
  const hasActiveFilter = checkedCount > 0 && checkedCount < filterOptions.length;

  if (filterType === 'text') {
    return (
      <div className={`relative ${className}`}>
        <div className="flex items-center gap-1">
          <Input
            placeholder={`${columnName} ara...`}
            className="h-6 text-xs"
            onChange={(e) => {
              const value = e.target.value;
              const newOptions = value 
                ? [{ label: value, value: value, checked: true }]
                : [];
              onFilterChange(newOptions);
            }}
          />
          <Filter className={`h-3 w-3 ${hasActiveFilter ? 'text-primary' : 'text-muted-foreground'}`} />
        </div>
      </div>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={`h-6 px-2 text-xs justify-between ${className} ${
            hasActiveFilter ? 'border-primary text-primary' : ''
          }`}
        >
          <Filter className="h-3 w-3" />
          <ChevronDown className="h-3 w-3" />
          {hasActiveFilter && (
            <span className="ml-1 bg-primary text-primary-foreground rounded-full px-1 text-xs">
              {checkedCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <div className="space-y-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              placeholder="Ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8 h-7 text-xs"
            />
          </div>

          {/* Select All / Clear All */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSelectAll}
              className="flex-1 h-6 text-xs"
            >
              Tümünü Seç
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleClearAll}
              className="flex-1 h-6 text-xs"
            >
              Temizle
            </Button>
          </div>

          {/* Options */}
          <div className="max-h-48 overflow-y-auto space-y-1">
            {filteredOptions.length === 0 ? (
              <div className="text-xs text-muted-foreground text-center py-2">
                Sonuç bulunamadı
              </div>
            ) : (
              filteredOptions.map((option, index) => {
                const originalIndex = filterOptions.findIndex(o => o.value === option.value);
                return (
                  <label
                    key={option.value}
                    className="flex items-center space-x-2 cursor-pointer hover:bg-accent rounded px-2 py-1"
                  >
                    <input
                      type="checkbox"
                      checked={option.checked}
                      onChange={() => handleOptionToggle(originalIndex)}
                      className="h-3 w-3"
                    />
                    <span className="text-xs flex-1 truncate">{option.label}</span>
                  </label>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="pt-2 border-t text-xs text-muted-foreground">
            {checkedCount} / {filterOptions.length} seçili
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default ColumnFilter;