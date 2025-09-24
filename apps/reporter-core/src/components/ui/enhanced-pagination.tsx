/**
 * Enhanced Pagination Component for Large-Scale Data
 * Turkish Business Reporter - Optimized for 2.2M+ records
 * Features: Page size selector, jump-to-page, Turkish localization
 */

'use client';

import React, { useState, useCallback, useMemo } from 'react';
import { Button } from './button';
import { Input } from './input';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';
import { cn } from '@/lib/utils';
import { PaginationInfo } from '@/lib/types';

// Icons for navigation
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

const ChevronsLeftIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
  </svg>
);

const ChevronsRightIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
  </svg>
);

const MoreHorizontalIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="5" cy="12" r="1" />
    <circle cx="19" cy="12" r="1" />
  </svg>
);

interface EnhancedPaginationProps {
  pagination: PaginationInfo;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  loading?: boolean;
  className?: string;
  showQuickJump?: boolean;
  showPageSizeSelector?: boolean;
  pageSizeOptions?: number[];
  compact?: boolean;
  showTotalInfo?: boolean;
  showFirstLastButtons?: boolean;
  maxVisiblePages?: number;
}

export function EnhancedPagination({
  pagination,
  onPageChange,
  onLimitChange,
  loading = false,
  className,
  showQuickJump = true,
  showPageSizeSelector = true,
  pageSizeOptions = [10, 25, 50, 100, 250, 500],
  compact = false,
  showTotalInfo = true,
  showFirstLastButtons = true,
  maxVisiblePages = 7,
}: EnhancedPaginationProps) {
  const [jumpToPage, setJumpToPage] = useState('');
  const [isJumpInputFocused, setIsJumpInputFocused] = useState(false);

  const { page, limit, total, totalPages, hasNext, hasPrev } = pagination;

  // Calculate visible page numbers
  const visiblePages = useMemo(() => {
    const pages: (number | 'ellipsis')[] = [];
    
    if (totalPages <= maxVisiblePages) {
      // Show all pages if total is small
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Complex pagination logic for large datasets
      const halfVisible = Math.floor(maxVisiblePages / 2);
      let startPage = Math.max(1, page - halfVisible);
      let endPage = Math.min(totalPages, page + halfVisible);

      // Adjust if we're near the beginning or end
      if (page <= halfVisible) {
        endPage = Math.min(totalPages, maxVisiblePages);
      } else if (page > totalPages - halfVisible) {
        startPage = Math.max(1, totalPages - maxVisiblePages + 1);
      }

      // Always show first page
      if (startPage > 1) {
        pages.push(1);
        if (startPage > 2) {
          pages.push('ellipsis');
        }
      }

      // Add visible pages
      for (let i = startPage; i <= endPage; i++) {
        pages.push(i);
      }

      // Always show last page
      if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
          pages.push('ellipsis');
        }
        pages.push(totalPages);
      }
    }

    return pages;
  }, [page, totalPages, maxVisiblePages]);

  const handlePageChange = useCallback((newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages && newPage !== page && !loading) {
      onPageChange(newPage);
    }
  }, [page, totalPages, onPageChange, loading]);

  const handleLimitChange = useCallback((newLimit: string) => {
    const limitNum = parseInt(newLimit, 10);
    if (limitNum !== limit && !loading) {
      onLimitChange(limitNum);
    }
  }, [limit, onLimitChange, loading]);

  const handleJumpToPage = useCallback(() => {
    const pageNum = parseInt(jumpToPage, 10);
    if (pageNum >= 1 && pageNum <= totalPages) {
      handlePageChange(pageNum);
      setJumpToPage('');
    }
  }, [jumpToPage, totalPages, handlePageChange]);

  const handleJumpInputKeyPress = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleJumpToPage();
    } else if (e.key === 'Escape') {
      setJumpToPage('');
      setIsJumpInputFocused(false);
    }
  }, [handleJumpToPage]);

  // Format numbers with Turkish locale
  const formatNumber = useCallback((num: number): string => {
    return new Intl.NumberFormat('tr-TR').format(num);
  }, []);

  // Calculate current record range
  const startRecord = Math.min((page - 1) * limit + 1, total);
  const endRecord = Math.min(page * limit, total);

  if (compact) {
    return (
      <div className={cn("flex items-center justify-between", className)}>
        <div className="text-sm text-muted-foreground">
          {formatNumber(startRecord)}-{formatNumber(endRecord)} / {formatNumber(total)}
        </div>
        <div className="flex items-center space-x-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(page - 1)}
            disabled={!hasPrev || loading}
          >
            <ChevronLeftIcon />
          </Button>
          <span className="text-sm px-2">
            {page} / {formatNumber(totalPages)}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(page + 1)}
            disabled={!hasNext || loading}
          >
            <ChevronRightIcon />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Page Size Selector and Total Info */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {showPageSizeSelector && (
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              Sayfa başına:
            </span>
            <Select value={String(limit)} onValueChange={handleLimitChange} disabled={loading}>
              <SelectTrigger className="w-[80px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map(option => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {showTotalInfo && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm text-muted-foreground">
            <span>
              {formatNumber(startRecord)}-{formatNumber(endRecord)} kayıt, 
              toplam {formatNumber(total)} kayıt
            </span>
            <span className="text-xs">
              ({formatNumber(totalPages)} sayfa)
            </span>
          </div>
        )}
      </div>

      {/* Main Pagination Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Navigation Buttons */}
        <div className="flex items-center space-x-1">
          {showFirstLastButtons && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(1)}
              disabled={!hasPrev || loading}
              title="İlk sayfa"
            >
              <ChevronsLeftIcon />
            </Button>
          )}
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(page - 1)}
            disabled={!hasPrev || loading}
            title="Önceki sayfa"
          >
            <ChevronLeftIcon />
          </Button>

          {/* Page Numbers */}
          <div className="flex items-center space-x-1">
            {visiblePages.map((pageNum, index) => (
              pageNum === 'ellipsis' ? (
                <Button
                  key={`ellipsis-${index}`}
                  variant="ghost"
                  size="sm"
                  disabled
                  className="w-8 h-8 p-0"
                >
                  <MoreHorizontalIcon />
                </Button>
              ) : (
                <Button
                  key={pageNum}
                  variant={pageNum === page ? "default" : "outline"}
                  size="sm"
                  onClick={() => handlePageChange(pageNum)}
                  disabled={loading}
                  className={cn(
                    "w-8 h-8 p-0",
                    pageNum === page && "bg-primary text-primary-foreground"
                  )}
                >
                  {formatNumber(pageNum)}
                </Button>
              )
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(page + 1)}
            disabled={!hasNext || loading}
            title="Sonraki sayfa"
          >
            <ChevronRightIcon />
          </Button>

          {showFirstLastButtons && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(totalPages)}
              disabled={!hasNext || loading}
              title="Son sayfa"
            >
              <ChevronsRightIcon />
            </Button>
          )}
        </div>

        {/* Quick Jump */}
        {showQuickJump && (
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              Sayfaya git:
            </span>
            <div className="flex items-center space-x-1">
              <Input
                type="number"
                min="1"
                max={totalPages}
                value={jumpToPage}
                onChange={(e) => setJumpToPage(e.target.value)}
                onKeyDown={handleJumpInputKeyPress}
                onFocus={() => setIsJumpInputFocused(true)}
                onBlur={() => setIsJumpInputFocused(false)}
                placeholder={String(page)}
                className="w-16 h-8 text-center"
                disabled={loading}
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleJumpToPage}
                disabled={!jumpToPage || loading || parseInt(jumpToPage) === page}
              >
                Git
              </Button>
            </div>
            <span className="text-xs text-muted-foreground">
              / {formatNumber(totalPages)}
            </span>
          </div>
        )}
      </div>

      {/* Performance Info for Large Datasets */}
      {total > 100000 && (
        <div className="text-xs text-muted-foreground text-center">
          Büyük veri seti optimizasyonu aktif - {formatNumber(total)} kayıt verimli şekilde sayfalandırılıyor
        </div>
      )}
    </div>
  );
}

export default EnhancedPagination;