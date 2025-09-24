/**
 * High-Performance Virtualized Table Component
 * Optimized for large datasets (2M+ records) with 50+ columns
 */

'use client';

import React, { useMemo, useCallback, memo, useState, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { Input } from './input';
import { Badge } from './badge';
import CurrencyFormatter from '@/lib/currency-formatter';
import { EnhancedPagination } from './enhanced-pagination';
import { DataLoading } from './data-loading';

// Types
interface VirtualizedTableColumn<T = any> {
  key: string;
  title: string;
  width: number;
  minWidth?: number;
  maxWidth?: number;
  sortable?: boolean;
  filterable?: boolean;
  align?: 'left' | 'center' | 'right';
  render?: (value: any, record: T, index: number) => React.ReactNode;
  priority?: 'high' | 'medium' | 'low'; // For progressive loading
}

interface VirtualizedTableProps<T = any> {
  data: T[];
  columns: VirtualizedTableColumn<T>[];
  loading?: boolean;
  height?: number;
  itemHeight?: number;
  overscan?: number;
  pagination?: {
    currentPage: number;
    totalPages: number;
    pageSize: number;
    totalRecords: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  onColumnVisibilityChange?: (visibleColumns: string[]) => void;
  title?: string;
  searchable?: boolean;
  onSearch?: (query: string) => void;
  className?: string;
}

// Memoized Cell Component for Performance
const VirtualizedCell = memo<{
  column: VirtualizedTableColumn;
  value: any;
  record: any;
  index: number;
}>(({ column, value, record, index }) => {
  const content = useMemo(() => {
    if (column.render) {
      return column.render(value, record, index);
    }
    
    // Default formatters based on column type
    if (typeof value === 'number' && column.key.includes('tutar')) {
      return CurrencyFormatter.formatCurrency(value, { currency: 'USD' });
    }
    
    if (column.key === 'tarih' && value) {
      return new Date(value).toLocaleDateString('tr-TR');
    }
    
    return value || '-';
  }, [column, value, record, index]);

  return (
    <div
      className={cn(
        "px-4 py-2 border-r border-border truncate",
        column.align === 'right' && "text-right",
        column.align === 'center' && "text-center"
      )}
      style={{ 
        width: column.width,
        minWidth: column.minWidth || column.width,
        maxWidth: column.maxWidth || column.width 
      }}
      title={typeof content === 'string' ? content : ''}
    >
      {content}
    </div>
  );
});

VirtualizedCell.displayName = 'VirtualizedCell';

// Memoized Row Component
const VirtualizedRow = memo<{
  index: number;
  data: any[];
  columns: VirtualizedTableColumn[];
  style: React.CSSProperties;
}>(({ index, data, columns, style }) => {
  const record = data[index];
  
  return (
    <div 
      className={cn(
        "flex border-b border-border hover:bg-muted/50 transition-colors",
        index % 2 === 0 ? "bg-background" : "bg-muted/20"
      )}
      style={style}
    >
      {columns.map((column) => (
        <VirtualizedCell
          key={column.key}
          column={column}
          value={record?.[column.key]}
          record={record}
          index={index}
        />
      ))}
    </div>
  );
});

VirtualizedRow.displayName = 'VirtualizedRow';

// Column Visibility Manager
const ColumnVisibilityPanel = memo<{
  columns: VirtualizedTableColumn[];
  visibleColumns: string[];
  onToggle: (columnKey: string) => void;
  onPreset: (preset: 'essential' | 'financial' | 'detailed' | 'all') => void;
}>(({ columns, visibleColumns, onToggle, onPreset }) => {
  const presets = {
    essential: ['seri', 'tarih', 'carI_KODU', 'carI_UNVANI', 'stoK_KODU', 'miktar', 'satiS_TUTAR'],
    financial: ['seri', 'tarih', 'miktar', 'alis', 'satis', 'usD_ALIS', 'usD_SATIS', 'satiS_TUTAR', 'b_KAR', 'toplaM_KAR'],
    detailed: columns.filter(col => col.priority !== 'low').map(col => col.key),
    all: columns.map(col => col.key)
  };

  return (
    <div className="space-y-4 p-4 border rounded-lg bg-card">
      <div className="flex items-center justify-between">
        <h3 className="font-medium">Sütun Görünürlüğü</h3>
        <Badge variant="outline">{visibleColumns.length}/{columns.length}</Badge>
      </div>
      
      <div className="flex gap-2 flex-wrap">
        {Object.entries(presets).map(([preset, cols]) => (
          <Button
            key={preset}
            variant="outline"
            size="sm"
            onClick={() => onPreset(preset as any)}
            className="capitalize"
          >
            {preset === 'essential' ? 'Temel' : 
             preset === 'financial' ? 'Mali' : 
             preset === 'detailed' ? 'Detaylı' : 'Tümü'}
          </Button>
        ))}
      </div>
      
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-60 overflow-y-auto">
        {columns.map((column) => (
          <label key={column.key} className="flex items-center space-x-2 text-sm">
            <input
              type="checkbox"
              checked={visibleColumns.includes(column.key)}
              onChange={() => onToggle(column.key)}
              className="rounded"
            />
            <span className="truncate" title={column.title}>
              {column.title}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
});

ColumnVisibilityPanel.displayName = 'ColumnVisibilityPanel';

// Main Virtualized Table Component
export const VirtualizedTable = <T extends Record<string, any>>({
  data,
  columns,
  loading = false,
  height = 600,
  itemHeight = 48,
  overscan = 5,
  pagination,
  onPageChange,
  onPageSizeChange,
  onColumnVisibilityChange,
  title,
  searchable = false,
  onSearch,
  className,
}: VirtualizedTableProps<T>) => {
  const [visibleColumns, setVisibleColumns] = useState<string[]>(() => 
    columns.filter(col => col.priority !== 'low').map(col => col.key)
  );
  const [showColumnPanel, setShowColumnPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const parentRef = useRef<HTMLDivElement>(null);

  // Filter columns to only visible ones
  const activeColumns = useMemo(() => 
    columns.filter(col => visibleColumns.includes(col.key)),
    [columns, visibleColumns]
  );

  // Calculate total width for horizontal scrolling
  const totalWidth = useMemo(() => 
    activeColumns.reduce((sum, col) => sum + col.width, 0),
    [activeColumns]
  );

  // Row virtualizer
  const rowVirtualizer = useVirtualizer({
    count: data.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => itemHeight,
    overscan,
  });

  // Column visibility handlers
  const handleColumnToggle = useCallback((columnKey: string) => {
    const newVisibleColumns = visibleColumns.includes(columnKey)
      ? visibleColumns.filter(key => key !== columnKey)
      : [...visibleColumns, columnKey];
    
    setVisibleColumns(newVisibleColumns);
    onColumnVisibilityChange?.(newVisibleColumns);
  }, [visibleColumns, onColumnVisibilityChange]);

  const handleColumnPreset = useCallback((preset: 'essential' | 'financial' | 'detailed' | 'all') => {
    const presets = {
      essential: ['seri', 'tarih', 'carI_KODU', 'carI_UNVANI', 'stoK_KODU', 'miktar', 'satiS_TUTAR'],
      financial: ['seri', 'tarih', 'miktar', 'alis', 'satis', 'usD_ALIS', 'usD_SATIS', 'satiS_TUTAR', 'b_KAR', 'toplaM_KAR'],
      detailed: columns.filter(col => col.priority !== 'low').map(col => col.key),
      all: columns.map(col => col.key)
    };
    
    const newVisibleColumns = presets[preset];
    setVisibleColumns(newVisibleColumns);
    onColumnVisibilityChange?.(newVisibleColumns);
  }, [columns, onColumnVisibilityChange]);

  const handleSearch = useCallback((query: string) => {
    setSearchQuery(query);
    onSearch?.(query);
  }, [onSearch]);

  if (loading) {
    return (
      <div className={cn("space-y-4", className)}>
        <DataLoading variant="table" message="Büyük veri yükleniyor..." />
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header Controls */}
      <div className="flex items-center justify-between">
        <div>
          {title && <h2 className="text-xl font-semibold">{title}</h2>}
          <p className="text-sm text-muted-foreground">
            {data.length.toLocaleString('tr-TR')} kayıt • {activeColumns.length}/{columns.length} sütun
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          {searchable && (
            <Input
              placeholder="Ara..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="w-48"
            />
          )}
          
          <Button
            variant="outline"
            onClick={() => setShowColumnPanel(!showColumnPanel)}
            className="whitespace-nowrap"
          >
            Sütunlar ({activeColumns.length})
          </Button>
        </div>
      </div>

      {/* Column Visibility Panel */}
      {showColumnPanel && (
        <ColumnVisibilityPanel
          columns={columns}
          visibleColumns={visibleColumns}
          onToggle={handleColumnToggle}
          onPreset={handleColumnPreset}
        />
      )}

      {/* Virtualized Table */}
      <div className="border rounded-lg overflow-hidden">
        {/* Header */}
        <div 
          className="flex bg-muted/50 border-b sticky top-0 z-10"
          style={{ width: totalWidth }}
        >
          {activeColumns.map((column) => (
            <div
              key={column.key}
              className={cn(
                "px-4 py-3 border-r border-border font-medium text-sm",
                column.align === 'right' && "text-right",
                column.align === 'center' && "text-center",
                column.sortable && "cursor-pointer hover:bg-muted"
              )}
              style={{ 
                width: column.width,
                minWidth: column.minWidth || column.width,
                maxWidth: column.maxWidth || column.width 
              }}
            >
              {column.title}
            </div>
          ))}
        </div>

        {/* Virtualized Body */}
        <div 
          ref={parentRef}
          className="overflow-auto"
          style={{ height }}
        >
          <div
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
              width: totalWidth,
              position: 'relative',
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualItem) => (
              <VirtualizedRow
                key={virtualItem.key}
                index={virtualItem.index}
                data={data}
                columns={activeColumns}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualItem.size}px`,
                  transform: `translateY(${virtualItem.start}px)`,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Pagination */}
      {pagination && (
        <EnhancedPagination
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalRecords={pagination.totalRecords}
          hasNext={pagination.hasNext}
          hasPrev={pagination.hasPrev}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          showQuickJump={true}
          showFirstLastButtons={true}
        />
      )}
    </div>
  );
};

export default VirtualizedTable;