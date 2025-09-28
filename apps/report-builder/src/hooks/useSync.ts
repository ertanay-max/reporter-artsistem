/**
 * Modern Sync Hook - Real-time status with polling
 * Provides comprehensive sync management with 90-day rule support
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { SyncStatus } from '@/lib/sync-service';

export interface SyncTableStatus {
  tableName: string;
  recordCount: number;
  lastUpdated: string | null;
  tableSize: string;
  isRegular: boolean; // true for stoklar/cariler/envanter, false for satislar/alislar
  status: 'idle' | 'syncing' | 'completed' | 'error';
  progress?: {
    processed: number;
    total: number;
    percentage: number;
  };
}

export interface SyncStatusData {
  // Main sync status
  status: SyncStatus;
  stage: string;
  currentTable?: string;
  
  // Progress information
  overallProgress: {
    processed: number;
    total: number;
    percentage: number;
  };
  
  // Timing
  startTime?: Date;
  endTime?: Date;
  duration?: number;
  estimatedTimeRemaining?: string;
  
  // Errors and warnings
  errors: string[];
  warnings: string[];
  
  // Display texts (Turkish)
  display: {
    statusText: string;
    stageText: string;
    progressText: string;
    percentageText?: string;
    durationText?: string;
    currentTableText?: string;
  };
}

export interface BoundaryInfo {
  permanentDataCutoff: string;
  regularSyncStart: string;
  currentDate: string;
  syncWindow: {
    startDate: string;
    endDate: string;
  };
  totalDaysInWindow: number;
  protectedRecords: number;
}

interface UseSyncOptions {
  pollingInterval?: number; // ms, default 3000 during sync, 10000 when idle
  enableAutoPolling?: boolean; // default true
  onError?: (error: string) => void;
  onStatusChange?: (status: SyncStatus) => void;
}

interface UseSyncReturn {
  // Status data
  syncStatus: SyncStatusData | null;
  boundaryInfo: BoundaryInfo | null;
  tableStatuses: SyncTableStatus[];
  
  // Loading states
  isLoading: boolean;
  isPolling: boolean;
  lastUpdate: Date | null;
  
  // Actions
  refreshStatus: () => Promise<void>;
  syncTable: (tableName: string, beginDate?: string) => Promise<{ success: boolean; error?: string }>;
  startPolling: () => void;
  stopPolling: () => void;
  
  // Error handling
  error: string | null;
  clearError: () => void;
}

export function useSync(options: UseSyncOptions = {}): UseSyncReturn {
  const {
    pollingInterval = 120000, // Increased to 2 minutes to drastically reduce API load
    enableAutoPolling = true, // Re-enabled with circuit breaker protection
    onError,
    onStatusChange
  } = options;

  // State management
  const [syncStatus, setSyncStatus] = useState<SyncStatusData | null>(null);
  const [boundaryInfo, setBoundaryInfo] = useState<BoundaryInfo | null>(null);
  const [tableStatuses, setTableStatuses] = useState<SyncTableStatus[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isPolling, setIsPolling] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Refs for cleanup
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Rate limiting state with circuit breaker
  const [backoffDelay, setBackoffDelay] = useState(0);
  const retryCountRef = useRef(0);
  const [circuitBreakerOpen, setCircuitBreakerOpen] = useState(false);
  const circuitBreakerTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Clear error function with circuit breaker reset
  const clearError = useCallback(() => {
    setError(null);
    retryCountRef.current = 0;
    setBackoffDelay(0);
    setCircuitBreakerOpen(false);
    if (circuitBreakerTimeoutRef.current) {
      clearTimeout(circuitBreakerTimeoutRef.current);
      circuitBreakerTimeoutRef.current = null;
    }
  }, []);

  // Fetch sync status from API with circuit breaker
  const fetchSyncStatus = useCallback(async (signal?: AbortSignal): Promise<void> => {
    // Circuit breaker check
    if (circuitBreakerOpen) {
      console.log('🚫 Circuit breaker is open, skipping API call');
      return;
    }

    try {
      const response = await fetch('/api/sync/status', {
        signal,
        headers: {
          'Cache-Control': 'no-cache',
        },
      });

      if (!response.ok) {
        if (response.status === 429) {
          // Rate limit hit - open circuit breaker after 3 consecutive failures
          retryCountRef.current++;
          const delay = Math.min(5000 * Math.pow(2, retryCountRef.current), 300000); // Max 5 minutes
          setBackoffDelay(delay);
          
          if (retryCountRef.current >= 3) {
            console.log('🚫 Opening circuit breaker - too many 429 errors');
            setCircuitBreakerOpen(true);
            // Auto-close circuit breaker after 10 minutes
            circuitBreakerTimeoutRef.current = setTimeout(() => {
              console.log('🔄 Closing circuit breaker - retry attempt');
              setCircuitBreakerOpen(false);
              retryCountRef.current = 0;
              setBackoffDelay(0);
            }, 600000); // 10 minutes
          }
          
          throw new Error(`Çok fazla istek - ${Math.round(delay/1000)} saniye bekleyiniz`);
        }
        throw new Error(`API hatası: ${response.status}`);
      }

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.message || 'API returned error');
      }

      const data = result.data;

      // Transform sync data
      if (data.sync) {
        const transformedSync: SyncStatusData = {
          status: data.sync.status,
          stage: data.sync.stage || 'unknown',
          currentTable: data.sync.currentTable,
          overallProgress: data.sync.overallProgress || {
            processed: 0,
            total: 0,
            percentage: 0
          },
          startTime: data.sync.startTime ? new Date(data.sync.startTime) : undefined,
          endTime: data.sync.endTime ? new Date(data.sync.endTime) : undefined,
          duration: data.sync.duration,
          estimatedTimeRemaining: data.sync.estimatedTimeRemaining,
          errors: data.sync.errors || [],
          warnings: data.sync.warnings || [],
          display: data.sync.display || {
            statusText: 'Bilinmiyor',
            stageText: 'Bilinmiyor',
            progressText: 'Bilgi yok'
          }
        };
        
        setSyncStatus(transformedSync);
        
        // Trigger status change callback
        if (onStatusChange && transformedSync.status !== syncStatus?.status) {
          onStatusChange(transformedSync.status);
        }
      } else {
        setSyncStatus(null);
      }

      // Get boundary info (static for now, could be from API)
      const boundaryData: BoundaryInfo = {
        permanentDataCutoff: '2025-06-29', // Would come from sync-boundaries
        regularSyncStart: '2025-06-29',
        currentDate: new Date().toISOString().split('T')[0],
        syncWindow: {
          startDate: '2025-06-29',
          endDate: new Date().toISOString().split('T')[0]
        },
        totalDaysInWindow: 90,
        protectedRecords: 2200000 // Approximate, would come from database
      };
      setBoundaryInfo(boundaryData);

      setLastUpdate(new Date());
      clearError();

    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return; // Ignore aborted requests
      }
      
      const errorMessage = err instanceof Error ? err.message : 'Bilinmeyen hata';
      setError(`Durum alınırken hata: ${errorMessage}`);
      onError?.(errorMessage);
    }
  }, []); // Remove all dependencies to prevent infinite loop

  // Fetch table statuses
  const fetchTableStatuses = useCallback(async (signal?: AbortSignal): Promise<void> => {
    const tables = ['stoklar', 'cariler', 'envanter', 'satislar', 'alislar'];
    const tablePromises = tables.map(async (tableName) => {
      try {
        const response = await fetch(`/api/sync/table/${tableName}`, { signal });
        
        if (!response.ok) {
          if (response.status === 429) {
            // Rate limit - don't make it critical for table statuses
            console.warn(`⚠️ Rate limit for table ${tableName}, skipping...`);
            return null; // Skip this table for now
          }
          throw new Error(`Failed to fetch ${tableName}`);
        }
        
        const result = await response.json();
        if (!result.success) throw new Error(result.error);

        const isRegular = ['stoklar', 'cariler', 'envanter'].includes(tableName);
        
        return {
          tableName,
          recordCount: result.statistics?.recordCount || 0,
          lastUpdated: result.statistics?.lastUpdated || null,
          tableSize: result.statistics?.tableSize || '0 bytes',
          isRegular,
          status: result.syncStatus?.isThisTableSyncing ? 'syncing' : 'idle',
          progress: result.syncStatus?.currentProgress || undefined
        } as SyncTableStatus;
      } catch (err) {
        return {
          tableName,
          recordCount: 0,
          lastUpdated: null,
          tableSize: '0 bytes',
          isRegular: ['stoklar', 'cariler', 'envanter'].includes(tableName),
          status: 'error',
        } as SyncTableStatus;
      }
    });

    try {
      const statuses = await Promise.all(tablePromises);
      // Filter out null results from rate-limited tables
      const validStatuses = statuses.filter(status => status !== null);
      setTableStatuses(validStatuses);
    } catch (err) {
      // Individual table errors are handled above
      console.warn('Table status fetch had some failures:', err);
    }
  }, []);

  // Combined refresh function
  const refreshStatus = useCallback(async (): Promise<void> => {
    if (isLoading) return;
    
    setIsLoading(true);
    
    // Cancel any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    
    // Create new controller
    abortControllerRef.current = new AbortController();
    
    try {
      await Promise.all([
        fetchSyncStatus(abortControllerRef.current.signal),
        fetchTableStatuses(abortControllerRef.current.signal)
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]); // Remove function dependencies

  // Sync individual table
  const syncTable = useCallback(async (
    tableName: string, 
    beginDate?: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      setError(null);
      
      const body = beginDate ? JSON.stringify({ beginDate }) : undefined;
      
      const response = await fetch(`/api/sync/table/${tableName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body,
      });

      const result = await response.json();
      
      if (!result.success) {
        const errorMessage = result.message || result.error || 'Senkronizasyon başarısız';
        setError(errorMessage);
        return { success: false, error: errorMessage };
      }

      // Refresh status after successful sync
      await refreshStatus();
      
      return { success: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Bilinmeyen hata';
      setError(`${tableName} senkronizasyonu başarısız: ${errorMessage}`);
      return { success: false, error: errorMessage };
    }
  }, [refreshStatus]);

  // Start polling with adaptive intervals
  const startPolling = useCallback(() => {
    if (pollingIntervalRef.current) return; // Already polling
    
    setIsPolling(true);
    
    const poll = () => {
      // Circuit breaker check
      if (circuitBreakerOpen) {
        console.log('🚫 Polling disabled - circuit breaker is open');
        return;
      }
      
      // Check for backoff delay
      if (backoffDelay > 0) {
        console.log(`⏳ Rate limit backoff: ${Math.round(backoffDelay/1000)}s remaining`);
        setBackoffDelay(prev => Math.max(0, prev - pollingInterval));
        return;
      }
      
      // Skip polling if last update was very recent (within 60s) to reduce load further
      if (lastUpdate && Date.now() - lastUpdate.getTime() < 60000) {
        console.log('⏭️ Skipping poll - recent update detected');
        return;
      }
      
      refreshStatus();
    };
    
    // Initial fetch (unless in backoff)
    if (backoffDelay === 0) {
      poll();
    }
    
    // Set up interval
    pollingIntervalRef.current = setInterval(poll, pollingInterval);
  }, [pollingInterval, backoffDelay, lastUpdate]); // Add lastUpdate dependency

  // Stop polling
  const stopPolling = useCallback(() => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
    }
    setIsPolling(false);
  }, []);

  // Auto-start polling on mount
  useEffect(() => {
    if (enableAutoPolling) {
      startPolling();
    } else {
      refreshStatus(); // Single initial fetch
    }

    return () => {
      stopPolling();
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [enableAutoPolling]); // Only enableAutoPolling dependency

  // Adjust polling interval based on sync status
  useEffect(() => {
    if (!isPolling) return;
    
    const isSyncing = syncStatus?.status === SyncStatus.RUNNING;
    const newInterval = isSyncing ? 60000 : 180000; // 1 minute during sync, 3 minutes idle
    
    if (pollingIntervalRef.current && newInterval !== pollingInterval) {
      stopPolling();
      setTimeout(() => {
        if (enableAutoPolling) {
          startPolling();
        }
      }, 100);
    }
  }, [syncStatus?.status, isPolling, pollingInterval, enableAutoPolling]); // Remove function dependencies

  return {
    // Status data
    syncStatus,
    boundaryInfo,
    tableStatuses,
    
    // Loading states
    isLoading,
    isPolling,
    lastUpdate,
    
    // Actions
    refreshStatus,
    syncTable,
    startPolling,
    stopPolling,
    
    // Error handling
    error,
    clearError,
  };
}