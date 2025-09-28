/**
 * Admin Notification Service
 * 
 * Handles notifications for sync operations:
 * - Sync failures and retries
 * - Sync recovery notifications
 * - Critical system alerts
 */

import { TableSyncResult } from './sync-service';

interface NotificationConfig {
  enableEmail: boolean;
  enableConsole: boolean;
  enableWebhook: boolean;
  adminEmails: string[];
  webhookUrl?: string;
  slackWebhookUrl?: string;
}

interface RetryNotificationData {
  sessionId: string;
  attempts: number;
  lastError: string;
  nextRetryTime: Date;
}

interface FailureNotificationData {
  sessionId: string;
  totalAttempts: number;
  lastError: string;
  failureTime: Date;
}

export enum NotificationLevel {
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL'
}

export enum NotificationType {
  SYNC_FAILURE = 'SYNC_FAILURE',
  SYNC_RETRY = 'SYNC_RETRY',
  SYNC_RECOVERY = 'SYNC_RECOVERY',
  SYSTEM_ALERT = 'SYSTEM_ALERT',
  DATABASE_ERROR = 'DATABASE_ERROR',
  API_ERROR = 'API_ERROR'
}

interface NotificationPayload {
  type: NotificationType;
  level: NotificationLevel;
  title: string;
  message: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export class NotificationService {
  private config: NotificationConfig;
  private notificationQueue: NotificationPayload[] = [];
  private isProcessingQueue: boolean = false;

  constructor(config: Partial<NotificationConfig> = {}) {
    this.config = {
      enableEmail: false, // Disabled by default - requires SMTP setup
      enableConsole: true,
      enableWebhook: false,
      adminEmails: ['admin@company.com'],
      ...config
    };

    // Start processing queue
    this.startQueueProcessor();
  }

  /**
   * Send sync failure notification
   */
  async sendSyncFailureNotification(data: FailureNotificationData): Promise<void> {
    const notification: NotificationPayload = {
      type: NotificationType.SYNC_FAILURE,
      level: NotificationLevel.CRITICAL,
      title: 'Sync Operation Failed - Max Retries Exceeded',
      message: `Sync operation ${data.sessionId} has failed permanently after ${data.totalAttempts} attempts.\n\nLast Error: ${data.lastError}\n\nFailure Time: ${data.failureTime.toLocaleString('tr-TR')}\n\nImmediate admin attention required!`,
      timestamp: new Date(),
      metadata: {
        sessionId: data.sessionId,
        totalAttempts: data.totalAttempts,
        lastError: data.lastError,
        failureTime: data.failureTime
      }
    };

    await this.sendNotification(notification);
  }

  /**
   * Send sync retry notification
   */
  async sendSyncRetryNotification(data: RetryNotificationData): Promise<void> {
    const notification: NotificationPayload = {
      type: NotificationType.SYNC_RETRY,
      level: NotificationLevel.WARNING,
      title: `Sync Retry Attempt ${data.attempts}`,
      message: `Sync operation ${data.sessionId} failed and will be retried.\n\nAttempt: ${data.attempts}\nError: ${data.lastError}\nNext Retry: ${data.nextRetryTime.toLocaleString('tr-TR')}`,
      timestamp: new Date(),
      metadata: {
        sessionId: data.sessionId,
        attempts: data.attempts,
        lastError: data.lastError,
        nextRetryTime: data.nextRetryTime
      }
    };

    await this.sendNotification(notification);
  }

  /**
   * Send sync recovery notification
   */
  async sendSyncRecoveryNotification(result: TableSyncResult): Promise<void> {
    const duration = result.endTime && result.startTime 
      ? result.endTime.getTime() - result.startTime.getTime()
      : 0;
    
    const notification: NotificationPayload = {
      type: NotificationType.SYNC_RECOVERY,
      level: NotificationLevel.INFO,
      title: 'Sync Operation Recovered',
      message: `Table ${result.tableName} sync has recovered successfully!\n\nOperation: ${result.operation}\nStatus: ${result.status}\nRecords Processed: ${result.recordsProcessed.toLocaleString('tr-TR')}\nDuration: ${duration}ms\n\nSystem is now stable.`,
      timestamp: new Date(),
      metadata: {
        tableName: result.tableName,
        operation: result.operation,
        status: result.status,
        recordsProcessed: result.recordsProcessed,
        duration
      }
    };

    await this.sendNotification(notification);
  }

  /**
   * Send database error notification
   */
  async sendDatabaseErrorNotification(error: string, context?: Record<string, any>): Promise<void> {
    const notification: NotificationPayload = {
      type: NotificationType.DATABASE_ERROR,
      level: NotificationLevel.ERROR,
      title: 'Database Error Detected',
      message: `A database error has occurred:\n\n${error}\n\nPlease check database connectivity and logs.`,
      timestamp: new Date(),
      metadata: {
        error,
        context
      }
    };

    await this.sendNotification(notification);
  }

  /**
   * Send API error notification
   */
  async sendApiErrorNotification(error: string, endpoint?: string): Promise<void> {
    const notification: NotificationPayload = {
      type: NotificationType.API_ERROR,
      level: NotificationLevel.ERROR,
      title: 'External API Error',
      message: `External API error occurred${endpoint ? ` on ${endpoint}` : ''}:\n\n${error}\n\nThis may affect sync operations.`,
      timestamp: new Date(),
      metadata: {
        error,
        endpoint
      }
    };

    await this.sendNotification(notification);
  }

  /**
   * Send system alert
   */
  async sendSystemAlert(
    title: string, 
    message: string, 
    level: NotificationLevel = NotificationLevel.WARNING,
    metadata?: Record<string, any>
  ): Promise<void> {
    const notification: NotificationPayload = {
      type: NotificationType.SYSTEM_ALERT,
      level,
      title,
      message,
      timestamp: new Date(),
      metadata
    };

    await this.sendNotification(notification);
  }

  /**
   * Send notification through configured channels
   */
  private async sendNotification(notification: NotificationPayload): Promise<void> {
    // Add to queue for processing
    this.notificationQueue.push(notification);
  }

  /**
   * Process notification queue
   */
  private async processNotificationQueue(): Promise<void> {
    if (this.isProcessingQueue || this.notificationQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    try {
      while (this.notificationQueue.length > 0) {
        const notification = this.notificationQueue.shift();
        if (!notification) continue;

        await this.processNotification(notification);
      }
    } catch (error) {
      console.error('💥 Error processing notification queue:', error);
    } finally {
      this.isProcessingQueue = false;
    }
  }

  /**
   * Process individual notification
   */
  private async processNotification(notification: NotificationPayload): Promise<void> {
    try {
      // Console notification (always enabled for development)
      if (this.config.enableConsole) {
        await this.sendConsoleNotification(notification);
      }

      // Email notifications
      if (this.config.enableEmail && this.config.adminEmails.length > 0) {
        await this.sendEmailNotification(notification);
      }

      // Webhook notifications
      if (this.config.enableWebhook && this.config.webhookUrl) {
        await this.sendWebhookNotification(notification);
      }

      // Slack notifications
      if (this.config.slackWebhookUrl) {
        await this.sendSlackNotification(notification);
      }

    } catch (error) {
      console.error(`💥 Failed to send notification:`, error);
    }
  }

  /**
   * Send console notification
   */
  private async sendConsoleNotification(notification: NotificationPayload): Promise<void> {
    const levelEmoji = {
      [NotificationLevel.INFO]: '🔵',
      [NotificationLevel.WARNING]: '🟡',
      [NotificationLevel.ERROR]: '🔴',
      [NotificationLevel.CRITICAL]: '💥'
    };

    const emoji = levelEmoji[notification.level];
    const timestamp = notification.timestamp.toLocaleString('tr-TR');
    
    console.log(`\n${emoji} NOTIFICATION [${notification.level}] ${timestamp}`);
    console.log(`📢 ${notification.title}`);
    console.log(`💬 ${notification.message}`);
    
    if (notification.metadata) {
      console.log(`📊 Metadata:`, notification.metadata);
    }
    
    console.log('━'.repeat(80));
  }

  /**
   * Send email notification (placeholder - requires SMTP configuration)
   */
  private async sendEmailNotification(notification: NotificationPayload): Promise<void> {
    // Placeholder for email implementation
    console.log(`📧 Email notification would be sent to: ${this.config.adminEmails.join(', ')}`);
    console.log(`📧 Subject: [${notification.level}] ${notification.title}`);
    console.log(`📧 Body: ${notification.message}`);
    
    // TODO: Implement actual email sending with nodemailer or similar
    // Example implementation:
    /*
    const nodemailer = require('nodemailer');
    
    const transporter = nodemailer.createTransporter({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to: this.config.adminEmails.join(','),
      subject: `[${notification.level}] ${notification.title}`,
      text: notification.message,
      html: this.formatEmailHtml(notification)
    });
    */
  }

  /**
   * Send webhook notification
   */
  private async sendWebhookNotification(notification: NotificationPayload): Promise<void> {
    if (!this.config.webhookUrl) return;

    try {
      const response = await fetch(this.config.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(notification)
      });

      if (!response.ok) {
        throw new Error(`Webhook request failed: ${response.status} ${response.statusText}`);
      }

      console.log(`🌐 Webhook notification sent successfully`);

    } catch (error) {
      console.error(`💥 Webhook notification failed:`, error);
    }
  }

  /**
   * Send Slack notification
   */
  private async sendSlackNotification(notification: NotificationPayload): Promise<void> {
    if (!this.config.slackWebhookUrl) return;

    try {
      const color = {
        [NotificationLevel.INFO]: '#36a64f',
        [NotificationLevel.WARNING]: '#ff9f00',
        [NotificationLevel.ERROR]: '#ff0000',
        [NotificationLevel.CRITICAL]: '#8B0000'
      };

      const slackPayload = {
        text: notification.title,
        attachments: [
          {
            color: color[notification.level],
            fields: [
              {
                title: 'Message',
                value: notification.message,
                short: false
              },
              {
                title: 'Level',
                value: notification.level,
                short: true
              },
              {
                title: 'Time',
                value: notification.timestamp.toISOString(),
                short: true
              }
            ]
          }
        ]
      };

      const response = await fetch(this.config.slackWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(slackPayload)
      });

      if (!response.ok) {
        throw new Error(`Slack notification failed: ${response.status} ${response.statusText}`);
      }

      console.log(`💬 Slack notification sent successfully`);

    } catch (error) {
      console.error(`💥 Slack notification failed:`, error);
    }
  }

  /**
   * Start queue processor
   */
  private startQueueProcessor(): void {
    // Process queue every 5 seconds
    setInterval(() => {
      this.processNotificationQueue();
    }, 5000);
  }

  /**
   * Get notification statistics
   */
  getStats(): {
    queueLength: number;
    isProcessingQueue: boolean;
    config: NotificationConfig;
  } {
    return {
      queueLength: this.notificationQueue.length,
      isProcessingQueue: this.isProcessingQueue,
      config: this.config
    };
  }

  /**
   * Update notification configuration
   */
  updateConfig(newConfig: Partial<NotificationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('🔧 Notification configuration updated');
  }

  /**
   * Test notification system
   */
  async testNotifications(): Promise<void> {
    await this.sendSystemAlert(
      'Notification System Test',
      'This is a test notification to verify the notification system is working correctly.',
      NotificationLevel.INFO,
      { test: true, timestamp: new Date() }
    );
  }
}

// Singleton instance
export const notificationService = new NotificationService();

export default notificationService;