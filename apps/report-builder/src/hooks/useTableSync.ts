'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

export interface TableSyncStatus {
  tableName: string;
  displayName: string;
  description: string;
  syncType: string;
  status: string;
  lastSuccess: boolean;
  consecutiveFailures: number;
  lastSuccessfulSync: string | null;
  lastSyncAttempt: string | null;
  secondsSinceLastSync: number | null;
  syncDuration: number;
  currentRecordCount: number;
  lastSyncRecordCount: number;
  recordCountDelta: number;
  lastError: string | null;
  priority: number;
  dateRange?: any;
}

export interface SyncSummary {
  totalTables: number;
  successfulTables: number;
  failedTables: number;
  neverSyncedTables: number;
  averageSyncDuration: number;
  oldestSuccessfulSync: string | null;
  isRunningSync: boolean;
}

export interface SyncProgress {
  tableName: string;
  status: 'starting' | 'running' | 'completed' | 'error';
  progress: number; // 0-100
  currentRecord?: number;
  totalRecords?: number;
  message?: string;
  error?: string;
}

export interface UseTableSyncReturn {
  tableStatuses: TableSyncStatus[];
  summary: SyncSummary | null;
  loading: boolean;
  refreshing: boolean;
  syncingTable: string | null;
  error: string | null;
  syncProgress: Map<string, SyncProgress>;
  
  // Actions
  loadSyncStatus: () => Promise<void>;
  handleRefresh: () => Promise<void>;
  handleSyncTable: (tableName: string) => Promise<void>;
  handleSyncAll: () => Promise<void>;
  clearError: () => void;
  
  // Utilities
  formatTime: (seconds: number | null) => string;
  isTableSyncing: (tableName: string) => boolean;
  getTableProgress: (tableName: string) => SyncProgress | undefined;
}

export function useTableSync(): UseTableSyncReturn {
  const [tableStatuses, setTableStatuses] = useState<TableSyncStatus[]>([]);
  const [summary, setSummary] = useState<SyncSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingTable, setSyncingTable] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncProgress, setSyncProgress] = useState<Map<string, SyncProgress>>(new Map());
  
  // Polling interval refs
  const progressPollingInterval = useRef<NodeJS.Timeout | null>(null);
  const statusPollingInterval = useRef<NodeJS.Timeout | null>(null);

  // Clear polling intervals on unmount
  useEffect(() => {
    return () => {
      if (progressPollingInterval.current) {
        clearInterval(progressPollingInterval.current);
      }
      if (statusPollingInterval.current) {
        clearInterval(statusPollingInterval.current);
      }
    };
  }, []);

  const loadSyncStatus = useCallback(async () => {
    try {
      setError(null);
      const response = await fetch('/api/tables/sync-status');
      const data = await response.json();
      
      if (data.success) {
        setTableStatuses(data.data.tables);
        setSummary(data.data.summary);
      } else {
        setError(data.message || 'Sync durumu alınamadı');
      }
    } catch (err) {
      console.error('Sync status error:', err);
      setError('Sunucu bağlantısı başarısız');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSyncStatus();
  }, [loadSyncStatus]);

  const pollSyncProgress = useCallback(async (tableName: string) => {
    try {
      const response = await fetch(`/api/sync/progress?table=${tableName}`);
      const data = await response.json();
      
      if (data.success && data.data) {
        setSyncProgress(prev => {
          const newMap = new Map(prev);
          newMap.set(tableName, data.data);
          return newMap;
        });
        
        // If sync is completed or errored, stop polling and refresh status
        if (data.data.status === 'completed' || data.data.status === 'error') {
          if (progressPollingInterval.current) {
            clearInterval(progressPollingInterval.current);
            progressPollingInterval.current = null;
          }
          
          setSyncingTable(null);
          await loadSyncStatus();
          
          // Clear progress after a delay
          setTimeout(() => {
            setSyncProgress(prev => {
              const newMap = new Map(prev);
              newMap.delete(tableName);
              return newMap;
            });
          }, 3000);
        }
      }
    } catch (err) {
      console.error('Progress polling error:', err);
    }
  }, [loadSyncStatus]);

  const startProgressPolling = useCallback((tableName: string) => {
    // Clear existing polling
    if (progressPollingInterval.current) {
      clearInterval(progressPollingInterval.current);
    }
    
    // Initialize progress
    setSyncProgress(prev => {
      const newMap = new Map(prev);
      newMap.set(tableName, {
        tableName,
        status: 'starting',
        progress: 0,
        message: 'Sync başlatılıyor...'
      });
      return newMap;
    });
    
    // Start polling every 2 seconds
    progressPollingInterval.current = setInterval(() => {
      pollSyncProgress(tableName);
    }, 2000);
    
    // Initial poll after 1 second
    setTimeout(() => pollSyncProgress(tableName), 1000);
  }, [pollSyncProgress]);

  const handleSyncTable = useCallback(async (tableName: string) => {
    try {
      setSyncingTable(tableName);
      setError(null);
      
      // Start progress tracking
      startProgressPolling(tableName);
      
      // Call the table-specific sync endpoint
      const response = await fetch('/api/sync/table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tableName })
      });
      
      const data = await response.json();
      
      if (!data.success) {
        // Clear progress and set error
        setSyncProgress(prev => {
          const newMap = new Map(prev);
          newMap.delete(tableName);
          return newMap;
        });
        
        // Handle specific error cases
        if (data.error === 'RATE_LIMITED') {
          setError(`Rate limiti aşıldı. ${Math.ceil(data.remainingTime / 1000 / 60)} dakika bekleyiniz.`);
        } else if (data.error === 'SYNC_IN_PROGRESS') {
          setError('Zaten bir sync işlemi devam ediyor');
        } else {
          setError(data.message || `${tableName} sync başlatılamadı`);
        }
        
        setSyncingTable(null);
        if (progressPollingInterval.current) {
          clearInterval(progressPollingInterval.current);
          progressPollingInterval.current = null;
        }
      }
      // Success case is handled by progress polling
    } catch (err) {
      console.error('Table sync error:', err);
      setError(`${tableName} sync başlatılırken hata oluştu`);
      setSyncingTable(null);
      
      // Clear progress
      setSyncProgress(prev => {
        const newMap = new Map(prev);
        newMap.delete(tableName);
        return newMap;
      });
      
      if (progressPollingInterval.current) {
        clearInterval(progressPollingInterval.current);
        progressPollingInterval.current = null;
      }
    }
  }, [startProgressPolling]);

  const handleSyncAll = useCallback(async () => {
    try {
      setError(null);
      setSyncingTable('all');
      
      const response = await fetch('/api/sync/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const data = await response.json();
      
      if (!data.success) {
        if (data.error === 'RATE_LIMITED') {
          setError(`Rate limiti aşıldı. ${Math.ceil(data.remainingTime / 1000 / 60)} dakika bekleyiniz.`);
        } else if (data.error === 'SYNC_IN_PROGRESS') {
          setError('Zaten bir sync işlemi devam ediyor');
        } else {
          setError(data.message || 'Sync başlatılamadı');
        }
        setSyncingTable(null);
      } else {
        // Start periodic status polling for sync all
        statusPollingInterval.current = setInterval(async () => {
          await loadSyncStatus();
          
          // Check if sync is completed
          const statusResponse = await fetch('/api/tables/sync-status');
          const statusData = await statusResponse.json();
          
          if (statusData.success && !statusData.data.summary.isRunningSync) {
            if (statusPollingInterval.current) {
              clearInterval(statusPollingInterval.current);
              statusPollingInterval.current = null;
            }
            setSyncingTable(null);
          }
        }, 3000);
      }
    } catch (err) {
      console.error('Sync all error:', err);
      setError('Sync başlatılırken hata oluştu');
      setSyncingTable(null);
    }
  }, [loadSyncStatus]);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const formatTime = useCallback((seconds: number | null): string => {
    if (!seconds) return 'Bilinmiyor';
    
    if (seconds < 60) return `${Math.round(seconds)} saniye önce`;
    if (seconds < 3600) return `${Math.round(seconds / 60)} dakika önce`;
    if (seconds < 86400) return `${Math.round(seconds / 3600)} saat önce`;
    return `${Math.round(seconds / 86400)} gün önce`;
  }, []);

  const isTableSyncing = useCallback((tableName: string): boolean => {
    return syncingTable === tableName || syncingTable === 'all';
  }, [syncingTable]);

  const getTableProgress = useCallback((tableName: string): SyncProgress | undefined => {
    return syncProgress.get(tableName);
  }, [syncProgress]);

  return {
    tableStatuses,
    summary,
    loading,
    refreshing,
    syncingTable,
    error,
    syncProgress,
    
    // Actions
    loadSyncStatus,
    handleRefresh,
    handleSyncTable,
    handleSyncAll,
    clearError,
    
    // Utilities
    formatTime,
    isTableSyncing,
    getTableProgress
  };
}