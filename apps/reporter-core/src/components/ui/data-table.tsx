/**
 * Enhanced Excel-like Data Table Component
 * shadcn/ui compliant table with Excel-like features: resizable columns, advanced filtering, export
 */

'use client';

import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './table';
import { Button } from './button';
import { Input } from './input';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';
import { Badge } from './badge';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Progress } from './progress';
import { Alert, AlertDescription } from './alert';
import { cn } from '@/lib/utils';
import CurrencyFormatter from '@/lib/currency-formatter';
import ExcelExporter from '@/lib/excel-export';
import { 
  DataTableProps, 
  TableColumn, 
  PaginationInfo, 
  LoadingState 
} from '@/lib/types';
import { EnhancedPagination } from './enhanced-pagination';
import { DataLoading, DataTableLoadingOverlay, PaginationLoading } from './data-loading';
import { PaginationError, PaginationErrorInline } from './pagination-error-boundary';

// Icons (using simple SVG since we're focusing on shadcn/ui compliance)
const ChevronLeftIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
  </svg>
);

const ChevronRightIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

const RefreshIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
);

const DownloadIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);

const SearchIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
  </svg>
);

const FilterIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.707A1 1 0 013 7V4z" />
  </svg>
);

const ResizeIcon = () => (
  <svg className="w-3 h-3 fill-current text-muted-foreground" viewBox="0 0 12 12">
    <path d="M6 0v12M0 6h12" stroke="currentColor" strokeWidth="1"/>
  </svg>
);

const ExpandIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
  </svg>
);

const ChevronDownIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
  </svg>
);

const ChevronUpIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
  </svg>
);

interface ColumnFilter {
  field: string;
  value: string;
  operator: 'contains' | 'equals' | 'startsWith' | 'endsWith' | 'greater' | 'less';
}

interface ColumnResize {
  field: string;
  width: number;
}

interface EnhancedDataTableProps<T = any> extends DataTableProps<T> {
  title?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  exportFormats?: Array<'pdf' | 'excel' | 'csv'>;
  syncStatus?: 'idle' | 'syncing' | 'success' | 'error';
  onSync?: () => void;
  className?: string;
  emptyStateMessage?: string;
  showRowCount?: boolean;
  resizableColumns?: boolean;
  advancedFiltering?: boolean;
  stickyHeader?: boolean;
  virtualScrolling?: boolean;
  onColumnResize?: (columnResizes: ColumnResize[]) => void;
  onFiltersChange?: (filters: ColumnFilter[]) => void;
  maxHeight?: string;
  // Enhanced pagination props
  enhancedPagination?: boolean;
  pageSizeOptions?: number[];
  showQuickJump?: boolean;
  showFirstLastButtons?: boolean;
  maxVisiblePages?: number;
  // Loading enhancements
  loadingMessage?: string;
  loadingProgress?: number;
  loadingVariant?: 'table' | 'page' | 'inline' | 'skeleton';
}

export function DataTable<T = any>({
  data = [],
  columns = [],
  loading = false,
  error = null,
  pagination,
  onPageChange,
  onLimitChange,
  onRefresh,
  onExport,
  title,
  searchable = false,
  searchPlaceholder = "Arama yapın...",
  exportFormats = ['excel', 'pdf', 'csv'],
  syncStatus = 'idle',
  onSync,
  className,
  emptyStateMessage = "Veri bulunamadı",
  showRowCount = true,
  resizableColumns = true,
  advancedFiltering = false,
  stickyHeader = false,
  virtualScrolling = false,
  onColumnResize,
  onFiltersChange,
  maxHeight = '600px',
  // Enhanced pagination props
  enhancedPagination = true,
  pageSizeOptions = [10, 25, 50, 100, 250, 500],
  showQuickJump = true,
  showFirstLastButtons = true,
  maxVisiblePages = 7,
  // Loading enhancements
  loadingMessage = "Veriler yükleniyor...",
  loadingProgress,
  loadingVariant = 'table',
}: EnhancedDataTableProps<T>) {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{
    key: string;
    direction: 'asc' | 'desc';
  } | null>(null);
  const [columnFilters, setColumnFilters] = useState<ColumnFilter[]>([]);
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedColumns, setSelectedColumns] = useState<string[]>(columns.map(col => String(col.key)));
  
  const tableRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef<{ field: string; startX: number; startWidth: number } | null>(null);

  // Advanced filtering logic
  const filteredData = useMemo(() => {
    let result = data;

    // Apply search term filter
    if (searchable && searchTerm) {
      result = result.filter((item) => {
        return columns.some((column) => {
          const value = item[column.key];
          if (value == null) return false;
          return String(value).toLowerCase().includes(searchTerm.toLowerCase());
        });
      });
    }

    // Apply column filters
    if (columnFilters.length > 0) {
      result = result.filter((item) => {
        return columnFilters.every((filter) => {
          const value = item[filter.field];
          if (value == null) return false;
          
          const strValue = String(value).toLowerCase();
          const filterValue = filter.value.toLowerCase();

          switch (filter.operator) {
            case 'contains':
              return strValue.includes(filterValue);
            case 'equals':
              return strValue === filterValue;
            case 'startsWith':
              return strValue.startsWith(filterValue);
            case 'endsWith':
              return strValue.endsWith(filterValue);
            case 'greater':
              return Number(value) > Number(filter.value);
            case 'less':
              return Number(value) < Number(filter.value);
            default:
              return true;
          }
        });
      });
    }

    return result;
  }, [data, searchTerm, columns, searchable, columnFilters]);

  // Sort data based on sort configuration
  const sortedData = useMemo(() => {
    if (!sortConfig) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];

      if (aValue == null && bValue == null) return 0;
      if (aValue == null) return 1;
      if (bValue == null) return -1;

      if (aValue < bValue) {
        return sortConfig.direction === 'asc' ? -1 : 1;
      }
      if (aValue > bValue) {
        return sortConfig.direction === 'asc' ? 1 : -1;
      }
      return 0;
    });
  }, [filteredData, sortConfig]);

  const handleSort = (key: string, sortable = true) => {
    if (!sortable) return;

    setSortConfig((prevConfig) => {
      if (prevConfig?.key === key) {
        if (prevConfig.direction === 'asc') {
          return { key, direction: 'desc' };
        } else {
          return null; // Remove sorting
        }
      }
      return { key, direction: 'asc' };
    });
  };

  const handlePageChange = (page: number) => {
    if (onPageChange && pagination) {
      onPageChange(page);
    }
  };

  const handleLimitChange = (limit: string) => {
    if (onLimitChange) {
      onLimitChange(parseInt(limit));
    }
  };

  const handleExport = (format: 'pdf' | 'excel' | 'csv') => {
    // Use built-in Excel exporter if onExport is not provided
    if (!onExport) {
      try {
        const exportFilename = title ? title.replace(/\s+/g, '_').toLowerCase() : 'data_export';
        ExcelExporter.exportData(format, sortedData, columns, {
          filename: exportFilename,
          reportTitle: title || 'Veri Raporu',
          sheetName: title || 'Veri',
          companyName: 'Reporter Artsistem',
          formatCurrency: true,
          includeHeaders: true
        });
      } catch (error) {
        console.error('Export failed:', error);
        // Could show a toast notification here
      }
    } else {
      onExport(format);
    }
  };

  // Column resizing handlers
  const handleMouseDown = useCallback((e: React.MouseEvent, field: string) => {
    if (!resizableColumns) return;
    
    e.preventDefault();
    const startX = e.clientX;
    const column = columns.find(col => String(col.key) === field);
    const currentWidth = columnWidths[field] || (column?.width ? parseInt(String(column.width)) : 150);
    
    resizingRef.current = {
      field,
      startX,
      startWidth: currentWidth
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [resizableColumns, columns, columnWidths]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!resizingRef.current) return;
    
    const { field, startX, startWidth } = resizingRef.current;
    const deltaX = e.clientX - startX;
    const newWidth = Math.max(50, startWidth + deltaX); // Minimum width of 50px
    
    setColumnWidths(prev => ({
      ...prev,
      [field]: newWidth
    }));
  }, []);

  const handleMouseUp = useCallback(() => {
    if (resizingRef.current && onColumnResize) {
      const resizes = Object.entries(columnWidths).map(([field, width]) => ({
        field,
        width
      }));
      onColumnResize(resizes);
    }
    
    resizingRef.current = null;
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  }, [columnWidths, onColumnResize]);

  // Cleanup event listeners
  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Column filter handlers
  const handleColumnFilter = useCallback((field: string, value: string, operator: ColumnFilter['operator'] = 'contains') => {
    setColumnFilters(prev => {
      const existing = prev.find(filter => filter.field === field);
      if (existing) {
        if (value === '') {
          return prev.filter(filter => filter.field !== field);
        }
        return prev.map(filter => 
          filter.field === field 
            ? { ...filter, value, operator }
            : filter
        );
      } else if (value !== '') {
        return [...prev, { field, value, operator }];
      }
      return prev;
    });
  }, []);

  // Update filters callback
  useEffect(() => {
    if (onFiltersChange) {
      onFiltersChange(columnFilters);
    }
  }, [columnFilters, onFiltersChange]);

  // Currency formatting helper
  const formatCellValue = useCallback((value: any, column: TableColumn<T>, record: T) => {
    if (column.render) {
      return column.render(value, record, 0);
    }

    // Auto-detect and format currency fields
    const fieldName = String(column.key);
    const currencyFields = [
      'alis', 'satis', 'usd_alis', 'usd_satis', 'satis_tutar', 
      'b_kar', 'toplam_kar', 'alis_tutar', 'alis_fiyat', 'satis_fiyat',
      'risk_limiti'
    ];

    if (currencyFields.some(field => fieldName.includes(field))) {
      return CurrencyFormatter.formatCurrencyField(value, fieldName, record);
    }

    // Format numbers
    if (typeof value === 'number' && !fieldName.includes('miktar')) {
      return CurrencyFormatter.formatNumber(value, 2);
    }

    return value;
  }, []);

  const getSyncStatusColor = () => {
    switch (syncStatus) {
      case 'syncing': return 'bg-blue-500';
      case 'success': return 'bg-green-500';
      case 'error': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getSyncStatusText = () => {
    switch (syncStatus) {
      case 'syncing': return 'Senkronize ediliyor...';
      case 'success': return 'Senkronizasyon başarılı';
      case 'error': return 'Senkronizasyon hatası';
      default: return 'Hazır';
    }
  };

  return (
    <Card className={cn("w-full", className)}>
      {(title || searchable || onRefresh || onSync || exportFormats.length > 0) && (
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              {title && <CardTitle className="text-xl">{title}</CardTitle>}
              {showRowCount && (
                <p className="text-sm text-muted-foreground">
                  {loading ? 'Yükleniyor...' : `Toplam ${pagination?.total || filteredData.length} kayıt`}
                </p>
              )}
            </div>
            
            <div className="flex items-center space-x-2">
              {/* Sync Status */}
              {onSync && (
                <div className="flex items-center space-x-2">
                  <div className={cn("w-2 h-2 rounded-full", getSyncStatusColor())} />
                  <span className="text-xs text-muted-foreground">
                    {getSyncStatusText()}
                  </span>
                </div>
              )}

              {/* Column Visibility Toggle */}
              {resizableColumns && (
                <Select 
                  value="" 
                  onValueChange={(columnKey) => {
                    if (selectedColumns.includes(columnKey)) {
                      setSelectedColumns(prev => prev.filter(key => key !== columnKey));
                    } else {
                      setSelectedColumns(prev => [...prev, columnKey]);
                    }
                  }}
                >
                  <SelectTrigger className="w-[140px]">
                    <ExpandIcon />
                    <SelectValue placeholder="Sütunlar" />
                  </SelectTrigger>
                  <SelectContent>
                    {columns.map(column => {
                      const columnKey = String(column.key);
                      const isVisible = selectedColumns.includes(columnKey);
                      return (
                        <SelectItem key={columnKey} value={columnKey}>
                          <div className="flex items-center space-x-2">
                            <div className={cn(
                              "w-4 h-4 border rounded",
                              isVisible && "bg-primary border-primary"
                            )}>
                              {isVisible && (
                                <div className="w-full h-full flex items-center justify-center">
                                  <div className="w-2 h-2 bg-white rounded-sm" />
                                </div>
                              )}
                            </div>
                            <span>{column.title}</span>
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              )}

              {/* Export Options */}
              {exportFormats.length > 0 && (
                <Select onValueChange={handleExport}>
                  <SelectTrigger className="w-[140px]">
                    <DownloadIcon />
                    <SelectValue placeholder="Dışa Aktar" />
                  </SelectTrigger>
                  <SelectContent>
                    {exportFormats.includes('excel') && (
                      <SelectItem value="excel">Excel (.xlsx)</SelectItem>
                    )}
                    {exportFormats.includes('pdf') && (
                      <SelectItem value="pdf">PDF</SelectItem>
                    )}
                    {exportFormats.includes('csv') && (
                      <SelectItem value="csv">CSV</SelectItem>
                    )}
                  </SelectContent>
                </Select>
              )}

              {/* Refresh Button */}
              {onRefresh && (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={onRefresh}
                  disabled={loading}
                  className={cn(loading && "animate-spin")}
                >
                  <RefreshIcon />
                </Button>
              )}

              {/* Sync Button */}
              {onSync && (
                <Button
                  variant="outline"
                  onClick={onSync}
                  disabled={syncStatus === 'syncing'}
                  className="min-w-[100px]"
                >
                  {syncStatus === 'syncing' ? (
                    <div className="flex items-center space-x-2">
                      <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      <span>Sync</span>
                    </div>
                  ) : (
                    'Senkronize Et'
                  )}
                </Button>
              )}
            </div>
          </div>

          {/* Search Bar */}
          {searchable && (
            <div className="relative mt-4">
              <SearchIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          )}

          {/* Advanced Filters Toggle */}
          {advancedFiltering && (
            <div className="flex items-center justify-between mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className="flex items-center space-x-2"
              >
                <FilterIcon />
                <span>Gelişmiş Filtreler</span>
                {showAdvancedFilters ? <ChevronUpIcon /> : <ChevronDownIcon />}
              </Button>
              
              {columnFilters.length > 0 && (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-muted-foreground">
                    {columnFilters.length} filtre aktif
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setColumnFilters([])}
                  >
                    Temizle
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Advanced Filters Panel */}
          {advancedFiltering && showAdvancedFilters && (
            <div className="mt-4 p-4 border rounded-lg bg-muted/20 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {columns.filter(col => col.filterable !== false).map((column) => {
                  const fieldKey = String(column.key);
                  const existingFilter = columnFilters.find(f => f.field === fieldKey);
                  
                  return (
                    <div key={fieldKey} className="space-y-2">
                      <label className="text-sm font-medium">{column.title}</label>
                      <div className="flex space-x-2">
                        <Select
                          value={existingFilter?.operator || 'contains'}
                          onValueChange={(operator: ColumnFilter['operator']) => {
                            if (existingFilter) {
                              handleColumnFilter(fieldKey, existingFilter.value, operator);
                            }
                          }}
                        >
                          <SelectTrigger className="w-[100px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="contains">İçerir</SelectItem>
                            <SelectItem value="equals">Eşittir</SelectItem>
                            <SelectItem value="startsWith">Başlar</SelectItem>
                            <SelectItem value="endsWith">Biter</SelectItem>
                            <SelectItem value="greater">Büyük</SelectItem>
                            <SelectItem value="less">Küçük</SelectItem>
                          </SelectContent>
                        </Select>
                        <Input
                          placeholder={`${column.title} filtrele...`}
                          value={existingFilter?.value || ''}
                          onChange={(e) => handleColumnFilter(
                            fieldKey, 
                            e.target.value, 
                            existingFilter?.operator || 'contains'
                          )}
                          className="flex-1"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </CardHeader>
      )}

      <CardContent>
        {/* Enhanced Error State */}
        {error && (
          <div className="mb-4">
            {pagination ? (
              <PaginationError
                error={error}
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                totalRecords={pagination.total}
                onRetry={onRefresh}
                onReset={() => {
                  if (onPageChange) onPageChange(1);
                }}
                onGoToPage={onPageChange}
              />
            ) : (
              <PaginationErrorInline
                error={error}
                onRetry={onRefresh}
              />
            )}
          </div>
        )}

        {/* Enhanced Loading Progress */}
        {loading && (
          <div className="mb-4">
            {loadingVariant === 'skeleton' ? (
              <DataLoading variant="skeleton" className="space-y-2" />
            ) : (
              <DataLoading 
                variant="inline" 
                message={loadingMessage}
                progress={loadingProgress}
                showProgress={loadingProgress !== undefined}
                totalRecords={pagination?.total}
                className="justify-center py-4"
              />
            )}
          </div>
        )}

        {/* Table */}
        <div 
          ref={tableRef}
          className={cn(
            "rounded-md border overflow-auto relative",
            stickyHeader && "max-h-[" + maxHeight + "]"
          )}
          style={{ maxHeight: virtualScrolling ? maxHeight : undefined }}
        >
          {/* Loading Overlay for Table */}
          <DataTableLoadingOverlay 
            visible={loading && data.length > 0} 
            message={loadingMessage}
            progress={loadingProgress}
          />
          <Table>
            <TableHeader>
              <TableRow>
                {columns.filter(col => selectedColumns.includes(String(col.key))).map((column) => {
                  const fieldKey = String(column.key);
                  const currentWidth = columnWidths[fieldKey] || 
                    (column.width ? parseInt(String(column.width)) : 150);
                  
                  return (
                    <TableHead
                      key={fieldKey}
                      className={cn(
                        column.align === 'center' && 'text-center',
                        column.align === 'right' && 'text-right',
                        column.sortable && 'cursor-pointer hover:bg-muted/50 select-none',
                        stickyHeader && 'sticky top-0 bg-background z-10',
                        'relative border-r'
                      )}
                      style={{ 
                        width: resizableColumns ? `${currentWidth}px` : column.width,
                        minWidth: resizableColumns ? '50px' : undefined 
                      }}
                      onClick={() => handleSort(fieldKey, column.sortable)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-1 flex-1">
                          <span className="truncate">{column.title}</span>
                          {column.sortable && sortConfig?.key === fieldKey && (
                            <span className="text-xs">
                              {sortConfig.direction === 'asc' ? '↑' : '↓'}
                            </span>
                          )}
                        </div>
                        
                        {/* Column Resize Handle */}
                        {resizableColumns && (
                          <div
                            className="absolute right-0 top-0 h-full w-1 cursor-col-resize hover:bg-primary/50 group"
                            onMouseDown={(e) => handleMouseDown(e, fieldKey)}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="w-full h-full flex items-center justify-center opacity-0 group-hover:opacity-100">
                              <ResizeIcon />
                            </div>
                          </div>
                        )}
                      </div>
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.length === 0 ? (
                <TableRow>
                  <TableCell 
                    colSpan={columns.length} 
                    className="h-24 text-center"
                  >
                    {loading ? (
                      <DataLoading 
                        variant="inline" 
                        message={loadingMessage}
                        className="justify-center"
                      />
                    ) : (
                      <div className="text-muted-foreground">{emptyStateMessage}</div>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                sortedData.map((row, index) => (
                  <TableRow key={index} className="hover:bg-muted/50">
                    {columns.filter(col => selectedColumns.includes(String(col.key))).map((column) => {
                      const fieldKey = String(column.key);
                      const value = row[column.key];
                      const cellContent = formatCellValue(value, column, row);
                      const currentWidth = columnWidths[fieldKey] || 
                        (column.width ? parseInt(String(column.width)) : 150);

                      return (
                        <TableCell
                          key={fieldKey}
                          className={cn(
                            column.align === 'center' && 'text-center',
                            column.align === 'right' && 'text-right',
                            'border-r'
                          )}
                          style={{ 
                            width: resizableColumns ? `${currentWidth}px` : column.width,
                            minWidth: resizableColumns ? '50px' : undefined 
                          }}
                        >
                          <div className="truncate" title={String(cellContent)}>
                            {cellContent}
                          </div>
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Enhanced Pagination */}
        {pagination && (
          <div className="mt-6">
            {loading && data.length === 0 ? (
              <PaginationLoading 
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                className="py-8"
              />
            ) : enhancedPagination ? (
              <EnhancedPagination
                pagination={pagination}
                onPageChange={handlePageChange}
                onLimitChange={handleLimitChange}
                loading={loading}
                showQuickJump={showQuickJump}
                showPageSizeSelector={true}
                pageSizeOptions={pageSizeOptions}
                showFirstLastButtons={showFirstLastButtons}
                maxVisiblePages={maxVisiblePages}
                showTotalInfo={true}
                className=""
              />
            ) : (
              // Fallback to basic pagination
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-muted-foreground">Sayfa başına:</span>
                  <Select value={String(pagination.limit)} onValueChange={handleLimitChange}>
                    <SelectTrigger className="w-[70px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {pageSizeOptions.map(option => (
                        <SelectItem key={option} value={String(option)}>{option}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="text-sm text-muted-foreground">
                    Sayfa {pagination.page} / {pagination.totalPages} 
                    ({pagination.total} toplam kayıt)
                  </span>
                  
                  <div className="flex items-center space-x-1">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={!pagination.hasPrev || loading}
                    >
                      <ChevronLeftIcon />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={!pagination.hasNext || loading}
                    >
                      <ChevronRightIcon />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default DataTable;