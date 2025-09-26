/**
 * Notification Management API
 * 
 * Provides endpoints to manage and test admin notifications
 */

import { NextRequest, NextResponse } from 'next/server';
import { notificationService, NotificationLevel } from '@/lib/notification-service';

/**
 * GET /api/sync/notifications
 * Get notification service status and statistics
 */
export async function GET() {
  try {
    const stats = notificationService.getStats();

    return NextResponse.json({
      success: true,
      statistics: stats,
      availableChannels: {
        console: stats.config.enableConsole,
        email: stats.config.enableEmail,
        webhook: stats.config.enableWebhook,
        slack: !!stats.config.slackWebhookUrl
      }
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('💥 Notification stats error:', errorMessage);

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sync/notifications
 * Send test notification or update configuration
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action, ...data } = body;

    switch (action) {
      case 'test':
        await notificationService.testNotifications();
        return NextResponse.json({
          success: true,
          message: 'Test notification sent successfully'
        });

      case 'send-alert':
        const { title, message, level } = data;
        if (!title || !message) {
          return NextResponse.json(
            { success: false, error: 'Title and message are required' },
            { status: 400 }
          );
        }

        await notificationService.sendSystemAlert(
          title,
          message,
          level || NotificationLevel.INFO,
          { source: 'api', timestamp: new Date() }
        );

        return NextResponse.json({
          success: true,
          message: 'System alert sent successfully'
        });

      case 'update-config':
        const { config } = data;
        if (!config) {
          return NextResponse.json(
            { success: false, error: 'Config object is required' },
            { status: 400 }
          );
        }

        notificationService.updateConfig(config);
        
        return NextResponse.json({
          success: true,
          message: 'Notification configuration updated',
          newConfig: notificationService.getStats().config
        });

      default:
        return NextResponse.json(
          { 
            success: false, 
            error: `Unknown action: ${action}. Valid actions: test, send-alert, update-config` 
          },
          { status: 400 }
        );
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('💥 Notification management error:', errorMessage);

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}