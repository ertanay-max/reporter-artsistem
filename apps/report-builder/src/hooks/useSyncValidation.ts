/**
 * Sync Validation Hook - 90-Day Rule Validation
 * Provides validation and safety checks for sync operations
 */

'use client';

import { useCallback } from 'react';
import { useBoundaryStatus } from './useBoundaryStatus';

export interface ValidationResult {
  isValid: boolean;
  canProceed: boolean;
  warnings: string[];
  errors: string[];
  recommendations: string[];
  adjustedDate?: string;
  severity: 'safe' | 'warning' | 'error' | 'blocked';
}

export interface TableValidation {
  tableName: string;
  isRegular: boolean;
  canSync: boolean;
  validation: ValidationResult;
  suggestedAction: 'sync' | 'sync_with_date' | 'skip' | 'error';
  message: string;
}

interface SyncValidationOptions {
  tableName: string;
  requestedDate?: string;
  force?: boolean; // Override warnings (but not errors)
}

interface UseSyncValidationReturn {
  validateSync: (options: SyncValidationOptions) => ValidationResult;
  validateTable: (tableName: string) => TableValidation;
  validateAllTables: () => TableValidation[];
  getOptimalSyncDate: (tableName: string) => string | null;
  getSafetyChecklist: (tableName: string) => string[];
}

export function useSyncValidation(): UseSyncValidationReturn {
  const { boundaryStatus, validateDate, formatDateForDisplay } = useBoundaryStatus();

  // Validate individual sync operation
  const validateSync = useCallback((options: SyncValidationOptions): ValidationResult => {
    const { tableName, requestedDate, force = false } = options;
    
    const warnings: string[] = [];
    const errors: string[] = [];
    const recommendations: string[] = [];
    let adjustedDate: string | undefined;
    let severity: ValidationResult['severity'] = 'safe';

    // Check if table exists in our configuration
    const allTables = [...boundaryStatus.regularTables, ...boundaryStatus.permanentTables];
    if (!allTables.includes(tableName)) {
      errors.push(`Bilinmeyen tablo: ${tableName}`);
      return {
        isValid: false,
        canProceed: false,
        warnings,
        errors,
        recommendations: ['Geçerli tablo adı kullanın: ' + allTables.join(', ')],
        severity: 'blocked'
      };
    }

    const isRegular = boundaryStatus.regularTables.includes(tableName);
    const isPermanent = boundaryStatus.permanentTables.includes(tableName);

    // Regular tables (stoklar, cariler, envanter) - always safe
    if (isRegular) {
      if (requestedDate) {
        warnings.push('Normal tablolar için tarih belirtmek gereksizdir');
        recommendations.push('Tarih parametresini kaldırın - tam senkronizasyon yapılacak');
      }
      
      return {
        isValid: true,
        canProceed: true,
        warnings,
        errors,
        recommendations,
        severity: warnings.length > 0 ? 'warning' : 'safe'
      };
    }

    // Permanent tables (satislar, alislar) - require 90-day validation
    if (isPermanent) {
      // No date provided - use optimal date
      if (!requestedDate) {
        adjustedDate = boundaryStatus.syncWindow.startDate;
        const formattedDate = formatDateForDisplay(adjustedDate);
        
        recommendations.push(`90-günlük pencere kullanılacak: ${formattedDate} tarihinden itibaren`);
        recommendations.push('Kalıcı veriler korunacak');
        
        return {
          isValid: true,
          canProceed: true,
          warnings,
          errors,
          recommendations,
          adjustedDate,
          severity: 'safe'
        };
      }

      // Date provided - validate it
      const dateValidation = validateDate(requestedDate, tableName);
      
      if (!dateValidation.isValid) {
        if (dateValidation.isPermanent) {
          errors.push(`Belirtilen tarih kalıcı veri aralığında: ${formatDateForDisplay(requestedDate)}`);
          errors.push('Kalıcı veriler senkronize edilemez');
          
          adjustedDate = boundaryStatus.syncWindow.startDate;
          recommendations.push(`Önerilen tarih: ${formatDateForDisplay(adjustedDate)} (90-günlük pencere başlangıcı)`);
          
          severity = 'blocked';
        } else {
          errors.push(dateValidation.message);
          severity = 'error';
        }
      } else if (dateValidation.isWithinWindow) {
        // Valid date within 90-day window
        const daysDiff = Math.floor(
          (new Date().getTime() - new Date(requestedDate).getTime()) / (1000 * 60 * 60 * 24)
        );
        
        if (daysDiff > 60) {
          warnings.push(`Belirtilen tarih ${daysDiff} gün öncesine ait`);
          warnings.push('Çok fazla veri senkronize edilebilir');
          severity = 'warning';
        }
        
        recommendations.push('90-günlük kural kurallarına uygun');
        recommendations.push('Kalıcı veriler korunacak');
      }

      // Check if forced when there are warnings
      if (warnings.length > 0 && !force) {
        recommendations.push('Uyarıları gözden geçirin veya force=true ile devam edin');
      }

      return {
        isValid: errors.length === 0,
        canProceed: errors.length === 0 && (warnings.length === 0 || force),
        warnings,
        errors,
        recommendations,
        adjustedDate,
        severity: errors.length > 0 ? (severity === 'blocked' ? 'blocked' : 'error') : 
                 warnings.length > 0 ? 'warning' : 'safe'
      };
    }

    // Should not reach here
    errors.push('Bilinmeyen tablo kategorisi');
    return {
      isValid: false,
      canProceed: false,
      warnings,
      errors,
      recommendations,
      severity: 'error'
    };
  }, [boundaryStatus, validateDate, formatDateForDisplay]);

  // Validate individual table
  const validateTable = useCallback((tableName: string): TableValidation => {
    const isRegular = boundaryStatus.regularTables.includes(tableName);
    const validation = validateSync({ tableName });
    
    let suggestedAction: TableValidation['suggestedAction'] = 'error';
    let message = '';

    if (validation.canProceed) {
      if (isRegular) {
        suggestedAction = 'sync';
        message = 'Tam senkronizasyon hazır';
      } else {
        suggestedAction = validation.adjustedDate ? 'sync_with_date' : 'sync';
        message = validation.adjustedDate ? 
          `90-günlük pencere ile senkronizasyon (${formatDateForDisplay(validation.adjustedDate)})` :
          'Senkronizasyon hazır';
      }
    } else if (validation.errors.length > 0) {
      if (validation.severity === 'blocked') {
        suggestedAction = 'skip';
        message = 'Senkronizasyon engellendi - kalıcı veri koruması';
      } else {
        suggestedAction = 'error';
        message = validation.errors[0];
      }
    } else {
      suggestedAction = 'skip';
      message = 'Senkronizasyon önerilmiyor';
    }

    return {
      tableName,
      isRegular,
      canSync: validation.canProceed,
      validation,
      suggestedAction,
      message
    };
  }, [boundaryStatus, validateSync, formatDateForDisplay]);

  // Validate all tables
  const validateAllTables = useCallback((): TableValidation[] => {
    const allTables = [...boundaryStatus.regularTables, ...boundaryStatus.permanentTables];
    return allTables.map(tableName => validateTable(tableName));
  }, [boundaryStatus, validateTable]);

  // Get optimal sync date for a table
  const getOptimalSyncDate = useCallback((tableName: string): string | null => {
    const isRegular = boundaryStatus.regularTables.includes(tableName);
    
    if (isRegular) {
      return null; // Regular tables don't use dates
    }
    
    // For permanent tables, return 90-day window start
    return boundaryStatus.syncWindow.startDate;
  }, [boundaryStatus]);

  // Get safety checklist for a table
  const getSafetyChecklist = useCallback((tableName: string): string[] => {
    const isRegular = boundaryStatus.regularTables.includes(tableName);
    const checklist: string[] = [];

    // Common checks
    checklist.push('Veritabanı bağlantısı aktif');
    checklist.push('Yeterli disk alanı mevcut');
    checklist.push('Başka senkronizasyon işlemi çalışmıyor');

    if (isRegular) {
      // Regular table checks
      checklist.push('Tam tablo değişimi yapılacak');
      checklist.push('Mevcut veriler silinecek');
      checklist.push('Yedekleme önerilir');
    } else {
      // Permanent table checks  
      checklist.push('90-günlük kural aktif');
      checklist.push('Kalıcı veriler korunacak');
      checklist.push(`Sadece ${formatDateForDisplay(boundaryStatus.syncWindow.startDate)} sonrası veriler güncellenecek`);
      checklist.push('Tarihsel veriler değişmeyecek');
    }

    return checklist;
  }, [boundaryStatus, formatDateForDisplay]);

  return {
    validateSync,
    validateTable,
    validateAllTables,
    getOptimalSyncDate,
    getSafetyChecklist,
  };
}