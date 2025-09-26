/**
 * Sync Scheduler Service - Background sync with retry mechanism
 * 
 * Features:
 * - 2-hour interval scheduling
 * - 3 retry attempts with 10-minute delays
 * - Comprehensive error handling
 * - Admin notifications on failures
 */

import { syncService, SyncResult, SyncStatus } from './sync-service';
import { notificationService } from './notification-service';

interface SchedulerConfig {
  syncInterval: number; // 2 hours
  retryAttempts: number; // 3 attempts
  retryDelay: number; // 10 minutes
  enableNotifications: boolean;
}

interface RetryState {
  sessionId: string;
  attempts: number;
  lastError: string;
  nextRetryTime: Date;
}

export class SyncScheduler {
  private config: SchedulerConfig;
  private schedulerInterval: NodeJS.Timeout | null = null;
  private isRunning: boolean = false;
  private currentRetryState: RetryState | null = null;

  constructor(config: Partial<SchedulerConfig> = {}) {
    this.config = {
      syncInterval: 2 * 60 * 60 * 1000, // 2 hours
      retryAttempts: 3,
      retryDelay: 10 * 60 * 1000, // 10 minutes
      enableNotifications: true,
      ...config
    };
  }

  /**
   * Start the scheduler
   */
  start(): void {
    if (this.isRunning) {
      console.log('🔄 Sync scheduler is already running');
      return;
    }

    this.isRunning = true;
    console.log(`🚀 Starting sync scheduler with ${this.config.syncInterval / 1000 / 60 / 60} hour intervals`);

    // Start immediate sync
    this.executeSync();

    // Schedule periodic syncs
    this.schedulerInterval = setInterval(() => {
      this.executeSync();
    }, this.config.syncInterval);
  }

  /**
   * Stop the scheduler
   */
  stop(): void {
    if (!this.isRunning) {
      console.log('⏹️ Sync scheduler is not running');
      return;
    }

    if (this.schedulerInterval) {
      clearInterval(this.schedulerInterval);
      this.schedulerInterval = null;
    }

    this.isRunning = false;
    this.currentRetryState = null;
    console.log('⏹️ Sync scheduler stopped');
  }

  /**
   * Get scheduler status
   */
  getStatus(): {
    isRunning: boolean;
    nextSyncTime?: Date;
    retryState?: RetryState;
  } {
    const status: any = {
      isRunning: this.isRunning
    };

    if (this.isRunning) {
      status.nextSyncTime = new Date(Date.now() + this.config.syncInterval);
    }

    if (this.currentRetryState) {
      status.retryState = this.currentRetryState;
    }

    return status;
  }

  /**
   * Execute sync with retry mechanism
   */
  private async executeSync(): Promise<void> {
    // Check if there's a retry in progress
    if (this.currentRetryState) {
      if (Date.now() < this.currentRetryState.nextRetryTime.getTime()) {
        console.log(`⏳ Retry scheduled for ${this.currentRetryState.nextRetryTime.toISOString()}`);
        return;
      }
    }

    try {
      console.log('🔄 Starting scheduled sync operation...');
      const startTime = new Date();

      // Execute the sync
      const result = await syncService.startManualSync();

      if (result.success) {
        console.log(`✅ Scheduled sync completed successfully in ${result.duration}ms`);
        
        // Clear any retry state on success
        if (this.currentRetryState) {
          console.log(`🎉 Sync recovered after ${this.currentRetryState.attempts} failed attempts`);
          this.currentRetryState = null;
          
          // Send recovery notification
          if (this.config.enableNotifications) {
            await notificationService.sendSyncRecoveryNotification(result);
          }
        }
      } else {
        throw new Error(`Sync failed: ${result.errors.join(', ')}`);
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`❌ Scheduled sync failed: ${errorMessage}`);

      await this.handleSyncFailure(errorMessage);
    }
  }

  /**
   * Handle sync failure with retry logic
   */
  private async handleSyncFailure(errorMessage: string): Promise<void> {
    // Initialize retry state if not exists
    if (!this.currentRetryState) {
      this.currentRetryState = {
        sessionId: `retry_${Date.now()}`,
        attempts: 0,
        lastError: errorMessage,
        nextRetryTime: new Date(Date.now() + this.config.retryDelay)
      };
    }

    this.currentRetryState.attempts++;
    this.currentRetryState.lastError = errorMessage;

    console.log(`🔄 Sync failure - Attempt ${this.currentRetryState.attempts}/${this.config.retryAttempts}`);

    if (this.currentRetryState.attempts < this.config.retryAttempts) {
      // Schedule next retry
      this.currentRetryState.nextRetryTime = new Date(Date.now() + this.config.retryDelay);
      console.log(`⏰ Next retry scheduled for ${this.currentRetryState.nextRetryTime.toISOString()}`);

      // Schedule the retry
      setTimeout(() => {
        this.executeSync();
      }, this.config.retryDelay);

      // Send retry notification
      if (this.config.enableNotifications) {
        await notificationService.sendSyncRetryNotification(this.currentRetryState);
      }

    } else {
      // Max retries exceeded
      console.error(`💥 Max retry attempts (${this.config.retryAttempts}) exceeded. Sync failed permanently.`);

      // Send final failure notification
      if (this.config.enableNotifications) {
        await notificationService.sendSyncFailureNotification({
          sessionId: this.currentRetryState.sessionId,
          totalAttempts: this.currentRetryState.attempts,
          lastError: this.currentRetryState.lastError,
          failureTime: new Date()
        });
      }

      // Reset retry state
      this.currentRetryState = null;
    }
  }

  /**
   * Force immediate sync (ignores retry delays)
   */
  async forceSync(): Promise<SyncResult> {
    console.log('🚀 Force sync requested - ignoring retry delays');
    
    // Clear any pending retry state
    this.currentRetryState = null;

    try {
      const result = await syncService.startManualSync();
      
      if (result.success) {
        console.log('✅ Force sync completed successfully');
      } else {
        console.error('❌ Force sync failed:', result.errors);
        // Don't trigger retry mechanism for manual force sync
      }

      return result;

    } catch (error) {
      console.error('💥 Force sync error:', error);
      throw error;
    }
  }

  /**
   * Get retry statistics
   */
  getRetryStats(): {
    currentRetryState: RetryState | null;
    isInRetryMode: boolean;
    timeUntilNextRetry?: number;
  } {
    const stats = {
      currentRetryState: this.currentRetryState,
      isInRetryMode: this.currentRetryState !== null
    };

    if (this.currentRetryState) {
      const timeUntilRetry = this.currentRetryState.nextRetryTime.getTime() - Date.now();
      if (timeUntilRetry > 0) {
        (stats as any).timeUntilNextRetry = timeUntilRetry;
      }
    }

    return stats;
  }

  /**
   * Reset retry state (emergency function)
   */
  resetRetryState(): void {
    console.log('🔄 Resetting retry state');
    this.currentRetryState = null;
  }
}

// Singleton instance
export const syncScheduler = new SyncScheduler();

export default syncScheduler;