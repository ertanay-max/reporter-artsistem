'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import type { QuarterlyProgress } from '@/components/sync/quarterly/QuarterlyMigrationPanel';

export interface QuarterlyOperation {
  year: number;
  quarter: number;
  tableName: 'satislar' | 'alislar';
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'empty';
  recordCount?: number;
  startTime?: Date;
  endTime?: Date;
  error?: string;
}

export interface UseQuarterlySync {
  progress: QuarterlyProgress;
  loading: boolean;
  error: string | null;
  
  // Actions
  startMigration: () => Promise<void>;
  pauseMigration: () => Promise<void>;
  resumeMigration: () => Promise<void>;
  stopMigration: () => Promise<void>;
  retryFailed: (year: number, quarter: number, tableName: string) => Promise<void>;
  loadProgress: () => Promise<void>;
  clearError: () => void;
}

const POLLING_INTERVAL = 2000; // 2 seconds

// Generate all 144 quarters (2007-2024, 4 quarters each, 2 tables each)
const generateAllQuarters = (): QuarterlyOperation[] => {
  const operations: QuarterlyOperation[] = [];
  
  for (let year = 2007; year <= 2024; year++) {
    for (let quarter = 1; quarter <= 4; quarter++) {
      for (const tableName of ['satislar', 'alislar'] as const) {
        operations.push({
          year,
          quarter,
          tableName,
          status: 'pending'
        });
      }
    }
  }
  
  return operations;
};

export function useQuarterlySync(): UseQuarterlySync {
  const [operations, setOperations] = useState<QuarterlyOperation[]>(generateAllQuarters());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [migrationStartTime, setMigrationStartTime] = useState<Date | null>(null);
  const [currentOperation, setCurrentOperation] = useState<QuarterlyOperation | null>(null);
  
  // Refs for cleanup
  const pollingInterval = useRef<NodeJS.Timeout | null>(null);
  const abortController = useRef<AbortController | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current);
      }
      if (abortController.current) {
        abortController.current.abort();
      }
    };
  }, []);

  // Calculate progress from operations
  const calculateProgress = useCallback((): QuarterlyProgress => {
    const completedQuarters = operations.filter(op => op.status === 'completed').length;
    const emptyQuarters = operations.filter(op => op.status === 'empty');
    const failedQuarters = operations.filter(op => op.status === 'failed');
    const processingOp = operations.find(op => op.status === 'processing');
    
    // Calculate processing speed (quarters per minute)
    const processingSpeed = migrationStartTime && completedQuarters > 0
      ? (completedQuarters / ((Date.now() - migrationStartTime.getTime()) / 1000 / 60))
      : 0;

    // Calculate estimated completion
    const remainingQuarters = 144 - completedQuarters;
    const estimatedCompletion = processingSpeed > 0 && migrationStartTime
      ? new Date(Date.now() + (remainingQuarters / processingSpeed) * 60 * 1000)
      : null;

    // Determine overall status
    let status: QuarterlyProgress['status'];
    if (processingOp) {
      status = 'running';
    } else if (completedQuarters === 144) {
      status = 'completed';
    } else if (failedQuarters.length > 0 && !processingOp) {
      status = 'failed';
    } else if (migrationStartTime) {
      status = 'paused';
    } else {
      status = 'idle';
    }

    return {
      totalQuarters: 144,
      completedQuarters,
      currentQuarter: processingOp 
        ? `${processingOp.year} Q${processingOp.quarter}`
        : null,
      currentTable: processingOp?.tableName || null,
      emptyQuarters: emptyQuarters.map(op => ({
        year: op.year,
        quarter: op.quarter,
        tableName: op.tableName,
        recordCount: op.recordCount || 0
      })),
      failedQuarters: failedQuarters.map(op => ({
        year: op.year,
        quarter: op.quarter,
        tableName: op.tableName,
        error: op.error || 'Bilinmeyen hata'
      })),
      processingSpeed,
      estimatedCompletion,
      status,
      processingDetails: migrationStartTime ? {
        startTime: migrationStartTime,
        currentQuarterStartTime: processingOp?.startTime || migrationStartTime,
        totalRecordsProcessed: operations
          .filter(op => op.status === 'completed')
          .reduce((sum, op) => sum + (op.recordCount || 0), 0)
      } : undefined
    };
  }, [operations, migrationStartTime]);

  const loadProgress = useCallback(async () => {
    try {
      setError(null);
      const response = await fetch('/api/sync/quarterly/status');
      const data = await response.json();
      
      if (data.success) {
        setOperations(data.data.operations || generateAllQuarters());
        setMigrationStartTime(data.data.migrationStartTime ? new Date(data.data.migrationStartTime) : null);
        setCurrentOperation(data.data.currentOperation || null);
      } else {
        setError(data.message || 'Durum bilgisi alınamadı');
      }
    } catch (err) {
      console.error('Progress loading error:', err);
      setError('Sunucu bağlantısı başarısız');
    } finally {
      setLoading(false);
    }
  }, []);

  const pollProgress = useCallback(async () => {
    if (abortController.current?.signal.aborted) return;

    try {
      const response = await fetch('/api/sync/quarterly/progress', {
        signal: abortController.current?.signal
      });
      const data = await response.json();
      
      if (data.success) {
        setOperations(data.data.operations);
        setCurrentOperation(data.data.currentOperation);
        
        // Stop polling if migration is complete or failed
        const status = calculateProgress().status;
        if (status === 'completed' || status === 'failed' || status === 'idle') {
          if (pollingInterval.current) {
            clearInterval(pollingInterval.current);
            pollingInterval.current = null;
          }
        }
      }
    } catch (err) {
      if (!abortController.current?.signal.aborted) {
        console.error('Progress polling error:', err);
      }
    }
  }, [calculateProgress]);

  const startPolling = useCallback(() => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
    }

    abortController.current = new AbortController();
    pollingInterval.current = setInterval(pollProgress, POLLING_INTERVAL);
  }, [pollProgress]);

  const stopPolling = useCallback(() => {
    if (pollingInterval.current) {
      clearInterval(pollingInterval.current);
      pollingInterval.current = null;
    }
    if (abortController.current) {
      abortController.current.abort();
      abortController.current = null;
    }
  }, []);

  const startMigration = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/sync/quarterly/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const data = await response.json();
      
      if (data.success) {
        setMigrationStartTime(new Date());
        startPolling();
      } else {
        setError(data.message || 'Migrasyon başlatılamadı');
      }
    } catch (err) {
      console.error('Migration start error:', err);
      setError('Migrasyon başlatılırken hata oluştu');
    } finally {
      setLoading(false);
    }
  }, [startPolling]);

  const pauseMigration = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/sync/quarterly/pause', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const data = await response.json();
      
      if (data.success) {
        stopPolling();
        setCurrentOperation(null);
      } else {
        setError(data.message || 'Migrasyon duraklatılamadı');
      }
    } catch (err) {
      console.error('Migration pause error:', err);
      setError('Migrasyon duraklatılırken hata oluştu');
    } finally {
      setLoading(false);
    }
  }, [stopPolling]);

  const resumeMigration = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/sync/quarterly/resume', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const data = await response.json();
      
      if (data.success) {
        startPolling();
      } else {
        setError(data.message || 'Migrasyon devam ettirilemedi');
      }
    } catch (err) {
      console.error('Migration resume error:', err);
      setError('Migrasyon devam ettirilirken hata oluştu');
    } finally {
      setLoading(false);
    }
  }, [startPolling]);

  const stopMigration = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch('/api/sync/quarterly/stop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      const data = await response.json();
      
      if (data.success) {
        stopPolling();
        setMigrationStartTime(null);
        setCurrentOperation(null);
        // Reset operations to pending state
        setOperations(generateAllQuarters());
      } else {
        setError(data.message || 'Migrasyon durdurulamadı');
      }
    } catch (err) {
      console.error('Migration stop error:', err);
      setError('Migrasyon durdurulurken hata oluştu');
    } finally {
      setLoading(false);
    }
  }, [stopPolling]);

  const retryFailed = useCallback(async (year: number, quarter: number, tableName: string) => {
    try {
      setError(null);
      
      const response = await fetch('/api/sync/quarterly/retry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year, quarter, tableName })
      });
      
      const data = await response.json();
      
      if (data.success) {
        // Update the specific operation status
        setOperations(prev => prev.map(op => 
          op.year === year && op.quarter === quarter && op.tableName === tableName
            ? { ...op, status: 'pending', error: undefined }
            : op
        ));
      } else {
        setError(data.message || 'Tekrar deneme başarısız');
      }
    } catch (err) {
      console.error('Retry failed error:', err);
      setError('Tekrar deneme sırasında hata oluştu');
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Initialize on mount
  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  return {
    progress: calculateProgress(),
    loading,
    error,
    
    // Actions
    startMigration,
    pauseMigration,
    resumeMigration,
    stopMigration,
    retryFailed,
    loadProgress,
    clearError
  };
}