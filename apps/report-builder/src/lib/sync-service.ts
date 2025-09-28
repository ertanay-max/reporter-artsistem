/**
 * Minimal Sync Service for 90-Day Rule System
 * Provides essential types and functions for the new sync architecture
 */

export enum SyncStatus {
  IDLE = 'IDLE',
  RUNNING = 'RUNNING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  ROLLING_BACK = 'ROLLING_BACK',
  ROLLED_BACK = 'ROLLED_BACK'
}

export enum SyncOperationType {
  FULL_REPLACE = 'FULL_REPLACE',
  DATE_BASED_REPLACE = 'DATE_BASED_REPLACE',
  INCREMENTAL_UPDATE = 'INCREMENTAL_UPDATE'
}

export interface TableSyncResult {
  tableName: string;
  operation: SyncOperationType;
  status: 'SUCCESS' | 'FAILED' | 'PARTIAL';
  recordsProcessed: number;
  startTime: Date;
  endTime?: Date;
  error?: string;
  warnings?: string[];
}

export interface SyncProgress {
  sessionId: string;
  status: SyncStatus;
  stage: string;
  startTime: Date;
  endTime?: Date;
  currentTable?: string;
  totalTables: number;
  completedTables: number;
  currentTableProgress: {
    processed: number;
    total: number;
    percentage: number;
  };
  overallProgress: {
    processed: number;
    total: number;
    percentage: number;
  };
  statistics: {
    totalRecords: number;
    processedRecords: number;
    errorCount: number;
    warningCount: number;
  };
  errors: string[];
  warnings: string[];
}

/**
 * Minimal sync service for 90-day rule system
 * Only provides essential functionality needed by protected routes
 */
class SyncService {
  private currentProgress: SyncProgress | null = null;

  /**
   * Get current sync progress
   * Returns null if no sync is running
   */
  getCurrentProgress(): SyncProgress | null {
    return this.currentProgress;
  }

  /**
   * Set current progress (used by the table sync route)
   */
  setCurrentProgress(progress: SyncProgress | null): void {
    this.currentProgress = progress;
  }

  /**
   * Create a new sync session
   */
  createSyncSession(tables: string[]): SyncProgress {
    const sessionId = `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const progress: SyncProgress = {
      sessionId,
      status: SyncStatus.RUNNING,
      stage: 'STARTING',
      startTime: new Date(),
      totalTables: tables.length,
      completedTables: 0,
      currentTableProgress: {
        processed: 0,
        total: 0,
        percentage: 0
      },
      overallProgress: {
        processed: 0,
        total: 0,
        percentage: 0
      },
      statistics: {
        totalRecords: 0,
        processedRecords: 0,
        errorCount: 0,
        warningCount: 0
      },
      errors: [],
      warnings: []
    };

    this.currentProgress = progress;
    return progress;
  }

  /**
   * Update progress for current table
   */
  updateTableProgress(tableName: string, processed: number, total: number): void {
    if (!this.currentProgress) return;

    this.currentProgress.currentTable = tableName;
    this.currentProgress.currentTableProgress = {
      processed,
      total,
      percentage: total > 0 ? Math.round((processed / total) * 100) : 0
    };
    this.currentProgress.stage = 'PROCESSING_TABLE';
  }

  /**
   * Complete current sync session
   */
  completeSyncSession(status: SyncStatus = SyncStatus.COMPLETED): void {
    if (!this.currentProgress) return;

    this.currentProgress.status = status;
    this.currentProgress.endTime = new Date();
    this.currentProgress.stage = status === SyncStatus.COMPLETED ? 'COMPLETED' : 'FAILED';
    
    // Clear progress after a delay to allow status route to read final state
    setTimeout(() => {
      this.currentProgress = null;
    }, 5000);
  }
}

export const syncService = new SyncService();