/**
 * Pagination Error Boundary Component
 * Turkish Business Reporter - Specialized error handling for large-scale pagination
 */

'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Button } from './button';
import { Alert, AlertDescription } from './alert';
import { Badge } from './badge';
import { cn } from '@/lib/utils';

interface PaginationErrorProps {
  error: string | Error;
  currentPage?: number;
  totalPages?: number;
  totalRecords?: number;
  onRetry?: () => void;
  onReset?: () => void;
  onGoToPage?: (page: number) => void;
  className?: string;
}

// Error type detection
const getErrorType = (error: string | Error): {
  type: 'network' | 'timeout' | 'pagination' | 'server' | 'unknown';
  message: string;
  suggestion: string;
} => {
  const errorMessage = typeof error === 'string' ? error : error.message;
  const lowerMessage = errorMessage.toLowerCase();

  if (lowerMessage.includes('network') || lowerMessage.includes('fetch') || lowerMessage.includes('connection')) {
    return {
      type: 'network',
      message: 'Ağ bağlantısı hatası',
      suggestion: 'İnternet bağlantınızı kontrol edin ve tekrar deneyin.'
    };
  }

  if (lowerMessage.includes('timeout') || lowerMessage.includes('zaman aşımı')) {
    return {
      type: 'timeout',
      message: 'İstek zaman aşımına uğradı',
      suggestion: 'Büyük veri seti yüklenmeye çalışılıyor. Daha küçük sayfa boyutu deneyin.'
    };
  }

  if (lowerMessage.includes('page') || lowerMessage.includes('sayfa') || lowerMessage.includes('pagination')) {
    return {
      type: 'pagination',
      message: 'Sayfalama hatası',
      suggestion: 'Geçerli bir sayfa numarası seçin veya filtreleri kontrol edin.'
    };
  }

  if (lowerMessage.includes('500') || lowerMessage.includes('server') || lowerMessage.includes('internal')) {
    return {
      type: 'server',
      message: 'Sunucu hatası',
      suggestion: 'Sunucuda geçici bir problem var. Birkaç dakika sonra tekrar deneyin.'
    };
  }

  return {
    type: 'unknown',
    message: 'Beklenmeyen hata',
    suggestion: 'Bir hata oluştu. Sayfayı yenileyin veya destek ekibiyle iletişime geçin.'
  };
};

// Format numbers with Turkish locale
const formatNumber = (num: number): string => {
  return new Intl.NumberFormat('tr-TR').format(num);
};

// Error severity icons
const ErrorIcon = ({ type }: { type: string }) => {
  switch (type) {
    case 'network':
      return (
        <svg className="w-8 h-8 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
        </svg>
      );
    case 'timeout':
      return (
        <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    case 'server':
      return (
        <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
    default:
      return (
        <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      );
  }
};

export function PaginationError({
  error,
  currentPage,
  totalPages,
  totalRecords,
  onRetry,
  onReset,
  onGoToPage,
  className
}: PaginationErrorProps) {
  const errorInfo = getErrorType(error);

  return (
    <Card className={cn("w-full", className)}>
      <CardContent className="p-8">
        <div className="flex flex-col items-center space-y-6">
          {/* Error Icon */}
          <ErrorIcon type={errorInfo.type} />

          {/* Error Message */}
          <div className="text-center space-y-2">
            <h3 className="text-lg font-semibold text-foreground">
              {errorInfo.message}
            </h3>
            <p className="text-sm text-muted-foreground max-w-md">
              {errorInfo.suggestion}
            </p>
          </div>

          {/* Pagination Context */}
          {(currentPage || totalPages || totalRecords) && (
            <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
              {currentPage && totalPages && (
                <Badge variant="outline">
                  Sayfa {formatNumber(currentPage)} / {formatNumber(totalPages)}
                </Badge>
              )}
              {totalRecords && (
                <Badge variant="secondary">
                  {formatNumber(totalRecords)} toplam kayıt
                </Badge>
              )}
            </div>
          )}

          {/* Error Type Specific Help */}
          {errorInfo.type === 'pagination' && currentPage && totalPages && currentPage > totalPages && (
            <Alert className="max-w-md">
              <AlertDescription>
                İstenen sayfa ({formatNumber(currentPage)}) mevcut sayfa sayısından ({formatNumber(totalPages)}) büyük.
                Geçerli bir sayfa numarası seçin.
              </AlertDescription>
            </Alert>
          )}

          {errorInfo.type === 'timeout' && (
            <Alert className="max-w-md">
              <AlertDescription>
                Büyük veri seti nedeniyle yükleme zaman aşımına uğradı. 
                Daha küçük sayfa boyutu (25-50 kayıt) deneyebilirsiniz.
              </AlertDescription>
            </Alert>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            {onRetry && (
              <Button onClick={onRetry} variant="default">
                Tekrar Dene
              </Button>
            )}
            
            {onGoToPage && totalPages && (
              <Button 
                onClick={() => onGoToPage(1)} 
                variant="outline"
                disabled={currentPage === 1}
              >
                İlk Sayfa
              </Button>
            )}

            {onGoToPage && totalPages && totalPages > 1 && (
              <Button 
                onClick={() => onGoToPage(totalPages)} 
                variant="outline"
                disabled={currentPage === totalPages}
              >
                Son Sayfa
              </Button>
            )}

            {onReset && (
              <Button onClick={onReset} variant="ghost">
                Filtreleri Sıfırla
              </Button>
            )}
          </div>

          {/* Technical Details (Development Only) */}
          {process.env.NODE_ENV === 'development' && (
            <details className="w-full max-w-md">
              <summary className="text-xs text-muted-foreground cursor-pointer mb-2">
                Teknik Detaylar (Geliştirme Modu)
              </summary>
              <pre className="text-xs bg-muted p-3 rounded text-muted-foreground overflow-auto">
                {typeof error === 'string' ? error : error.stack || error.message}
              </pre>
            </details>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Compact error display for inline use
export function PaginationErrorInline({
  error,
  onRetry,
  className
}: {
  error: string | Error;
  onRetry?: () => void;
  className?: string;
}) {
  const errorInfo = getErrorType(error);

  return (
    <Alert variant="destructive" className={cn("", className)}>
      <AlertDescription className="flex items-center justify-between">
        <span>{errorInfo.message}</span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            Tekrar Dene
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export default PaginationError;