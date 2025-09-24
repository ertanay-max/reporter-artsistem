/**
 * Enhanced Loading Components for Large-Scale Data Operations
 * Turkish Business Reporter - Optimized loading states for 2.2M+ records
 */

'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from './card';
import { Progress } from './progress';
import { Badge } from './badge';

interface DataLoadingProps {
  variant?: 'table' | 'page' | 'inline' | 'skeleton';
  message?: string;
  progress?: number;
  recordCount?: number;
  totalRecords?: number;
  loadingSpeed?: number; // records per second
  estimatedTime?: number; // seconds
  className?: string;
  showProgress?: boolean;
  showStats?: boolean;
}

// Loading spinner component
const LoadingSpinner = ({ size = 'default' }: { size?: 'sm' | 'default' | 'lg' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4',
    default: 'w-6 h-6',
    lg: 'w-8 h-8'
  };

  return (
    <div className={cn(
      "border-2 border-current border-t-transparent rounded-full animate-spin",
      sizeClasses[size]
    )} />
  );
};

// Skeleton loader for table rows
const TableRowSkeleton = () => (
  <div className="animate-pulse space-y-2">
    <div className="flex space-x-4">
      <div className="h-4 bg-muted rounded w-16"></div>
      <div className="h-4 bg-muted rounded w-24"></div>
      <div className="h-4 bg-muted rounded w-20"></div>
      <div className="h-4 bg-muted rounded w-32"></div>
      <div className="h-4 bg-muted rounded w-20"></div>
      <div className="h-4 bg-muted rounded w-24"></div>
      <div className="h-4 bg-muted rounded w-20"></div>
    </div>
  </div>
);

// Table skeleton component
const TableSkeleton = ({ rows = 10 }: { rows?: number }) => (
  <div className="space-y-3">
    {Array.from({ length: rows }).map((_, index) => (
      <TableRowSkeleton key={index} />
    ))}
  </div>
);

// Format time duration in Turkish
const formatDuration = (seconds: number): string => {
  if (seconds < 60) {
    return `${Math.round(seconds)} saniye`;
  } else if (seconds < 3600) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.round(seconds % 60);
    return `${minutes} dakika ${remainingSeconds > 0 ? remainingSeconds + ' saniye' : ''}`;
  } else {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours} saat ${minutes > 0 ? minutes + ' dakika' : ''}`;
  }
};

// Format numbers with Turkish locale
const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('tr-TR').format(num);
};

export function DataLoading({
  variant = 'table',
  message = 'Veriler yükleniyor...',
  progress,
  recordCount,
  totalRecords,
  loadingSpeed,
  estimatedTime,
  className,
  showProgress = true,
  showStats = true,
}: DataLoadingProps) {
  
  // Calculate progress if we have record counts
  const calculatedProgress = progress ?? (
    recordCount && totalRecords ? (recordCount / totalRecords) * 100 : undefined
  );

  // Calculate estimated time if we have loading speed
  const calculatedEstimatedTime = estimatedTime ?? (
    loadingSpeed && totalRecords && recordCount 
      ? (totalRecords - recordCount) / loadingSpeed 
      : undefined
  );

  if (variant === 'skeleton') {
    return (
      <div className={cn("space-y-4", className)}>
        <TableSkeleton />
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div className={cn("flex items-center space-x-2 text-sm text-muted-foreground", className)}>
        <LoadingSpinner size="sm" />
        <span>{message}</span>
        {calculatedProgress !== undefined && (
          <Badge variant="outline">
            {Math.round(calculatedProgress)}%
          </Badge>
        )}
      </div>
    );
  }

  if (variant === 'page') {
    return (
      <div className={cn("flex flex-col items-center justify-center min-h-[400px] space-y-6", className)}>
        <LoadingSpinner size="lg" />
        <div className="text-center space-y-2">
          <h3 className="text-lg font-medium">{message}</h3>
          {showStats && (recordCount !== undefined || totalRecords !== undefined) && (
            <p className="text-sm text-muted-foreground">
              {recordCount && totalRecords 
                ? `${formatNumber(recordCount)} / ${formatNumber(totalRecords)} kayıt işlendi`
                : totalRecords 
                ? `${formatNumber(totalRecords)} kayıt yükleniyor`
                : 'Büyük veri seti yükleniyor...'
              }
            </p>
          )}
        </div>
        
        {showProgress && calculatedProgress !== undefined && (
          <div className="w-full max-w-md space-y-2">
            <Progress value={calculatedProgress} className="w-full" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{Math.round(calculatedProgress)}% tamamlandı</span>
              {calculatedEstimatedTime !== undefined && calculatedEstimatedTime > 0 && (
                <span>Kalan süre: {formatDuration(calculatedEstimatedTime)}</span>
              )}
            </div>
          </div>
        )}

        {showStats && loadingSpeed !== undefined && (
          <div className="text-xs text-muted-foreground">
            İşlem hızı: {formatNumber(Math.round(loadingSpeed))} kayıt/saniye
          </div>
        )}
      </div>
    );
  }

  // Default table variant
  return (
    <Card className={className}>
      <CardContent className="p-8">
        <div className="flex flex-col items-center space-y-4">
          <LoadingSpinner />
          <div className="text-center space-y-2">
            <p className="text-sm font-medium">{message}</p>
            {showStats && (recordCount !== undefined || totalRecords !== undefined) && (
              <p className="text-xs text-muted-foreground">
                {recordCount && totalRecords 
                  ? `${formatNumber(recordCount)} / ${formatNumber(totalRecords)} kayıt`
                  : totalRecords 
                  ? `${formatNumber(totalRecords)} kayıt yükleniyor`
                  : 'Büyük veri seti hazırlanıyor...'
                }
              </p>
            )}
          </div>
          
          {showProgress && calculatedProgress !== undefined && (
            <div className="w-full max-w-sm space-y-2">
              <Progress value={calculatedProgress} className="w-full" />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{Math.round(calculatedProgress)}%</span>
                {calculatedEstimatedTime !== undefined && calculatedEstimatedTime > 0 && (
                  <span>{formatDuration(calculatedEstimatedTime)}</span>
                )}
              </div>
            </div>
          )}

          {showStats && loadingSpeed !== undefined && (
            <div className="text-xs text-muted-foreground">
              {formatNumber(Math.round(loadingSpeed))} kayıt/saniye
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Specialized loading component for pagination operations
export function PaginationLoading({ 
  currentPage, 
  totalPages, 
  className 
}: { 
  currentPage?: number; 
  totalPages?: number; 
  className?: string; 
}) {
  return (
    <div className={cn("flex items-center justify-center py-4 space-x-2", className)}>
      <LoadingSpinner size="sm" />
      <span className="text-sm text-muted-foreground">
        Sayfa yükleniyor...
        {currentPage && totalPages && (
          ` (${currentPage} / ${formatNumber(totalPages)})`
        )}
      </span>
    </div>
  );
}

// Loading overlay for DataTable
export function DataTableLoadingOverlay({ 
  visible, 
  message = 'Tablo verisi yükleniyor...',
  progress,
  className 
}: { 
  visible: boolean; 
  message?: string;
  progress?: number;
  className?: string;
}) {
  if (!visible) return null;

  return (
    <div className={cn(
      "absolute inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center",
      className
    )}>
      <DataLoading 
        variant="inline" 
        message={message}
        progress={progress}
        showProgress={progress !== undefined}
      />
    </div>
  );
}

export default DataLoading;