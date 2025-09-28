/**
 * 90-Day Boundary Status Hook
 * Provides dynamic boundary information and validation
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { 
  getPermanentDataCutoff, 
  getRegularSyncStartDate, 
  get90DayWindow,
  isWithin90DayWindow,
  isPermanentDate
} from '@/lib/sync-boundaries';

export interface BoundaryStatus {
  // Dynamic 90-day boundaries
  permanentDataCutoff: string; // Data older than this is permanent
  regularSyncStart: string; // Regular sync starts from this date
  currentDate: string;
  
  // Sync window information
  syncWindow: {
    startDate: string;
    endDate: string;
  };
  totalDaysInWindow: number;
  
  // Protection statistics
  protectedRecords: number;
  protectedDataSize: string;
  
  // Table classifications
  permanentTables: string[];
  regularTables: string[];
  
  // Status indicators
  isActiveWindow: boolean;
  daysSinceWindowStart: number;
  daysUntilWindowEnd: number;
}

export interface DateValidation {
  isValid: boolean;
  isWithinWindow: boolean;
  isPermanent: boolean;
  message: string;
  severity: 'info' | 'warning' | 'error';
}

interface UseBoundaryStatusReturn {
  boundaryStatus: BoundaryStatus;
  validateDate: (date: string, tableName?: string) => DateValidation;
  formatDateForDisplay: (date: string) => string;
  isLoading: boolean;
  refresh: () => void;
}

export function useBoundaryStatus(): UseBoundaryStatusReturn {
  const [boundaryStatus, setBoundaryStatus] = useState<BoundaryStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Calculate boundary status
  const calculateBoundaryStatus = useCallback((): BoundaryStatus => {
    const permanentDataCutoff = getPermanentDataCutoff();
    const regularSyncStart = getRegularSyncStartDate();
    const currentDate = new Date().toISOString().split('T')[0];
    const syncWindow = get90DayWindow();
    
    // Calculate window duration
    const startTime = new Date(syncWindow.startDate);
    const endTime = new Date(syncWindow.endDate);
    const totalDaysInWindow = Math.ceil(
      (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60 * 24)
    );
    
    // Calculate days relative to window
    const now = new Date();
    const daysSinceWindowStart = Math.floor(
      (now.getTime() - startTime.getTime()) / (1000 * 60 * 60 * 24)
    );
    const daysUntilWindowEnd = Math.floor(
      (endTime.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    );
    
    return {
      permanentDataCutoff,
      regularSyncStart,
      currentDate,
      syncWindow,
      totalDaysInWindow,
      protectedRecords: 2200000, // Approximate, would come from database query
      protectedDataSize: '1.2 GB', // Approximate
      permanentTables: ['satislar', 'alislar'],
      regularTables: ['stoklar', 'cariler', 'envanter'],
      isActiveWindow: true, // Always true for 90-day rolling window
      daysSinceWindowStart: Math.max(0, daysSinceWindowStart),
      daysUntilWindowEnd: Math.max(0, daysUntilWindowEnd),
    };
  }, []);

  // Validate a date against 90-day boundaries
  const validateDate = useCallback((
    date: string, 
    tableName?: string
  ): DateValidation => {
    try {
      // Parse date (support both YYYY-MM-DD and DD.MM.YYYY formats)
      let isoDate: string;
      if (date.includes('.')) {
        const [day, month, year] = date.split('.');
        isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      } else {
        isoDate = date;
      }
      
      // Validate date format
      const parsedDate = new Date(isoDate);
      if (isNaN(parsedDate.getTime())) {
        return {
          isValid: false,
          isWithinWindow: false,
          isPermanent: false,
          message: 'Geçersiz tarih formatı',
          severity: 'error'
        };
      }
      
      const isWithinWindow = isWithin90DayWindow(isoDate);
      const isPermanentData = isPermanentDate(isoDate);
      
      // For regular tables, all dates are valid
      if (tableName && ['stoklar', 'cariler', 'envanter'].includes(tableName)) {
        return {
          isValid: true,
          isWithinWindow: true, // Not applicable for regular tables
          isPermanent: false,
          message: 'Normal tablo - tüm tarihler geçerli',
          severity: 'info'
        };
      }
      
      // For permanent tables (satislar, alislar)
      if (tableName && ['satislar', 'alislar'].includes(tableName)) {
        if (isPermanentData) {
          return {
            isValid: false,
            isWithinWindow: false,
            isPermanent: true,
            message: 'Bu tarih kalıcı veri aralığında - senkronize edilemez',
            severity: 'error'
          };
        }
        
        if (isWithinWindow) {
          return {
            isValid: true,
            isWithinWindow: true,
            isPermanent: false,
            message: '90-günlük pencere içinde - senkronize edilebilir',
            severity: 'info'
          };
        }
        
        return {
          isValid: false,
          isWithinWindow: false,
          isPermanent: false,
          message: '90-günlük pencere dışında',
          severity: 'warning'
        };
      }
      
      // General validation (no table specified)
      if (isPermanentData) {
        return {
          isValid: false,
          isWithinWindow: false,
          isPermanent: true,
          message: 'Kalıcı veri aralığında',
          severity: 'warning'
        };
      }
      
      if (isWithinWindow) {
        return {
          isValid: true,
          isWithinWindow: true,
          isPermanent: false,
          message: '90-günlük pencere içinde',
          severity: 'info'
        };
      }
      
      return {
        isValid: false,
        isWithinWindow: false,
        isPermanent: false,
        message: 'Geçerli aralık dışında',
        severity: 'warning'
      };
      
    } catch (error) {
      return {
        isValid: false,
        isWithinWindow: false,
        isPermanent: false,
        message: 'Tarih doğrulama hatası',
        severity: 'error'
      };
    }
  }, []);

  // Format date for Turkish display
  const formatDateForDisplay = useCallback((date: string): string => {
    try {
      let isoDate: string;
      
      // Handle different date formats
      if (date.includes('.')) {
        // Already in DD.MM.YYYY format
        return date;
      } else if (date.includes('-')) {
        // Convert YYYY-MM-DD to DD.MM.YYYY
        const [year, month, day] = date.split('-');
        return `${day}.${month}.${year}`;
      }
      
      // Try to parse as date object
      const parsedDate = new Date(date);
      if (!isNaN(parsedDate.getTime())) {
        return parsedDate.toLocaleDateString('tr-TR');
      }
      
      return date; // Return as-is if can't parse
    } catch {
      return date;
    }
  }, []);

  // Refresh boundary status
  const refresh = useCallback(() => {
    setIsLoading(true);
    try {
      const newStatus = calculateBoundaryStatus();
      setBoundaryStatus(newStatus);
    } finally {
      setIsLoading(false);
    }
  }, [calculateBoundaryStatus]);

  // Initialize and set up auto-refresh
  useEffect(() => {
    refresh();
    
    // Refresh boundary status every hour (boundaries can change daily)
    const interval = setInterval(refresh, 60 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, [refresh]);

  return {
    boundaryStatus: boundaryStatus || calculateBoundaryStatus(),
    validateDate,
    formatDateForDisplay,
    isLoading,
    refresh,
  };
}