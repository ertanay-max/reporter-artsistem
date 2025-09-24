#!/usr/bin/env tsx

/**
 * Database Monitoring System for Reporter Artsistem
 * Real-time monitoring for Turkish Business Database
 * 
 * Features:
 * - Connection pool monitoring
 * - Query performance tracking
 * - Turkish business metrics
 * - Alert system for issues
 * - Performance trend analysis
 */

import database from '../lib/database';
import * as fs from 'fs';
import * as path from 'path';
import * as cron from 'node-cron';

// Load environment variables
require('dotenv').config({ path: path.join(__dirname, '../../../.env') });

interface HealthMetrics {
  timestamp: Date;
  database: {
    size: string;
    connections: {
      active: number;
      idle: number;
      waiting: number;
      total: number;
    };
    performance: {
      avgQueryTime: number;
      slowQueries: number;
      queryCount: number;
      errorRate: number;
    };
  };
  business: {
    stockItems: number;
    customers: number;
    salesLast24h: number;
    purchasesLast24h: number;
    syncStatus: {
      lastSync: Date;
      pendingRecords: number;
      errorCount: number;
    };
  };
  turkish: {
    timezone: string;
    locale: string;
    currencySupport: boolean;
  };
  alerts: Alert[];
}

interface Alert {
  level: 'info' | 'warning' | 'error' | 'critical';
  message: string;
  timestamp: Date;
  metric?: string;
  value?: any;
  threshold?: any;
}

class DatabaseMonitor {
  private metricsHistory: HealthMetrics[] = [];
  private alertThresholds = {
    connectionUtilization: 0.8,        // 80% of max connections
    avgQueryTime: 5000,                // 5 seconds
    errorRate: 0.05,                   // 5% error rate
    slowQueryCount: 10,                // 10 slow queries per minute
    syncDelay: 30 * 60 * 1000,        // 30 minutes
    diskUsage: 0.9                     // 90% disk usage
  };

  /**
   * Collect comprehensive health metrics
   */
  async collectMetrics(): Promise<HealthMetrics> {
    const timestamp = new Date();
    const alerts: Alert[] = [];

    // Database metrics
    const dbMetrics = database.getMetrics();
    const dbHealth = await database.healthCheck();

    // Database size and connection info
    const dbSizeResult = await database.executeQuery(`
      SELECT pg_size_pretty(pg_database_size(current_database())) as size
    `);

    const connectionStats = await database.executeQuery(`
      SELECT 
        COUNT(*) as total_connections,
        COUNT(CASE WHEN state = 'active' THEN 1 END) as active_connections,
        COUNT(CASE WHEN state = 'idle' THEN 1 END) as idle_connections,
        COUNT(CASE WHEN state = 'idle in transaction' THEN 1 END) as idle_in_transaction
      FROM pg_stat_activity 
      WHERE datname = current_database()
    `);

    // Query performance metrics
    const performanceStats = await database.executeQuery(`
      SELECT 
        schemaname,
        tablename,
        seq_scan,
        seq_tup_read,
        idx_scan,
        idx_tup_fetch,
        n_tup_ins,
        n_tup_upd,
        n_tup_del
      FROM pg_stat_user_tables
      WHERE schemaname = 'public'
    `);

    // Business data metrics
    const businessMetrics = await this.collectBusinessMetrics();

    // Turkish settings
    const turkishSettings = await database.executeQuery(`
      SELECT 
        CURRENT_SETTING('timezone') as timezone,
        CURRENT_SETTING('lc_time') as lc_time,
        CURRENT_SETTING('lc_monetary') as lc_monetary
    `);

    // Connection pool analysis
    const connectionUtilization = connectionStats[0].total_connections / 
      (parseInt(process.env.DB_POOL_MAX || '20'));

    if (connectionUtilization > this.alertThresholds.connectionUtilization) {
      alerts.push({
        level: 'warning',
        message: `High connection utilization: ${(connectionUtilization * 100).toFixed(1)}%`,
        timestamp,
        metric: 'connection_utilization',
        value: connectionUtilization,
        threshold: this.alertThresholds.connectionUtilization
      });
    }

    // Error rate analysis
    const errorRate = dbMetrics.errorCount / Math.max(dbMetrics.queryCount, 1);
    if (errorRate > this.alertThresholds.errorRate) {
      alerts.push({
        level: 'error',
        message: `High error rate: ${(errorRate * 100).toFixed(2)}%`,
        timestamp,
        metric: 'error_rate',
        value: errorRate,
        threshold: this.alertThresholds.errorRate
      });
    }

    // Sync status check
    if (businessMetrics.syncStatus.pendingRecords > 100) {
      alerts.push({
        level: 'warning',
        message: `High number of pending sync records: ${businessMetrics.syncStatus.pendingRecords}`,
        timestamp,
        metric: 'pending_sync',
        value: businessMetrics.syncStatus.pendingRecords
      });
    }

    const metrics: HealthMetrics = {
      timestamp,
      database: {
        size: dbSizeResult[0].size,
        connections: {
          active: parseInt(connectionStats[0].active_connections),
          idle: parseInt(connectionStats[0].idle_connections),
          waiting: dbMetrics.primaryPool?.waitingCount || 0,
          total: parseInt(connectionStats[0].total_connections)
        },
        performance: {
          avgQueryTime: this.calculateAvgQueryTime(),
          slowQueries: this.countSlowQueries(),
          queryCount: dbMetrics.queryCount,
          errorRate
        }
      },
      business: businessMetrics,
      turkish: {
        timezone: turkishSettings[0].timezone,
        locale: turkishSettings[0].lc_time,
        currencySupport: turkishSettings[0].lc_monetary.includes('tr_TR')
      },
      alerts
    };

    // Store metrics in history
    this.metricsHistory.push(metrics);
    
    // Keep only last 24 hours of metrics
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    this.metricsHistory = this.metricsHistory.filter(m => m.timestamp > oneDayAgo);

    return metrics;
  }

  /**
   * Collect business-specific metrics
   */
  async collectBusinessMetrics(): Promise<HealthMetrics['business']> {
    // Stock items count
    const stockCount = await database.executeQuery(
      'SELECT COUNT(*) as count FROM raw_stoklar WHERE sync_status = $1',
      ['synced']
    );

    // Customers count
    const customerCount = await database.executeQuery(
      'SELECT COUNT(*) as count FROM raw_cariler WHERE sync_status = $1',
      ['synced']
    );

    // Sales in last 24 hours
    const salesLast24h = await database.executeQuery(`
      SELECT COUNT(*) as count 
      FROM raw_satislar 
      WHERE created_at >= NOW() - INTERVAL '24 hours'
      AND sync_status = 'synced'
    `);

    // Purchases in last 24 hours
    const purchasesLast24h = await database.executeQuery(`
      SELECT COUNT(*) as count 
      FROM raw_alislar 
      WHERE created_at >= NOW() - INTERVAL '24 hours'
      AND sync_status = 'synced'
    `);

    // Sync status
    const syncStatus = await database.executeQuery(`
      SELECT 
        MAX(created_at) as last_sync,
        COUNT(CASE WHEN sync_status != 'synced' THEN 1 END) as pending_records,
        COUNT(CASE WHEN sync_status = 'error' THEN 1 END) as error_count
      FROM (
        SELECT created_at, sync_status FROM raw_stoklar
        UNION ALL
        SELECT created_at, sync_status FROM raw_cariler
        UNION ALL
        SELECT created_at, sync_status FROM raw_alislar
        UNION ALL
        SELECT created_at, sync_status FROM raw_satislar
      ) all_records
    `);

    return {
      stockItems: parseInt(stockCount[0].count),
      customers: parseInt(customerCount[0].count),
      salesLast24h: parseInt(salesLast24h[0].count),
      purchasesLast24h: parseInt(purchasesLast24h[0].count),
      syncStatus: {
        lastSync: syncStatus[0].last_sync || new Date(0),
        pendingRecords: parseInt(syncStatus[0].pending_records || '0'),
        errorCount: parseInt(syncStatus[0].error_count || '0')
      }
    };
  }

  /**
   * Calculate average query time from recent metrics
   */
  calculateAvgQueryTime(): number {
    // This would be implemented with query performance tracking
    // For now, return a placeholder
    return 150; // ms
  }

  /**
   * Count slow queries from recent metrics
   */
  countSlowQueries(): number {
    // This would be implemented with query performance tracking
    // For now, return a placeholder
    return 2;
  }

  /**
   * Generate monitoring report
   */
  generateReport(metrics: HealthMetrics): string {
    const report = `
# Database Monitoring Report - Reporter Artsistem
Generated: ${metrics.timestamp.toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}

## 🏥 Database Health
- **Status**: ${metrics.alerts.some(a => a.level === 'critical') ? '🔴 Critical' : 
                metrics.alerts.some(a => a.level === 'error') ? '🟡 Warning' : '🟢 Healthy'}
- **Database Size**: ${metrics.database.size}
- **Active Connections**: ${metrics.database.connections.active}/${metrics.database.connections.total}
- **Average Query Time**: ${metrics.database.performance.avgQueryTime}ms
- **Error Rate**: ${(metrics.database.performance.errorRate * 100).toFixed(2)}%

## 📊 Turkish Business Metrics
- **Stock Items**: ${metrics.business.stockItems.toLocaleString('tr-TR')}
- **Active Customers**: ${metrics.business.customers.toLocaleString('tr-TR')}
- **Sales (24h)**: ${metrics.business.salesLast24h.toLocaleString('tr-TR')}
- **Purchases (24h)**: ${metrics.business.purchasesLast24h.toLocaleString('tr-TR')}
- **Last Sync**: ${metrics.business.syncStatus.lastSync.toLocaleString('tr-TR')}
- **Pending Records**: ${metrics.business.syncStatus.pendingRecords}

## 🌍 Turkish Localization
- **Timezone**: ${metrics.turkish.timezone}
- **Locale**: ${metrics.turkish.locale}
- **Currency Support**: ${metrics.turkish.currencySupport ? '✅' : '❌'}

## 🚨 Active Alerts
${metrics.alerts.length === 0 ? 'No active alerts' : 
  metrics.alerts.map(alert => 
    `- **${alert.level.toUpperCase()}**: ${alert.message}`
  ).join('\n')}

## 📈 Performance Trends
${this.generateTrendAnalysis()}
`;

    return report;
  }

  /**
   * Generate trend analysis from historical data
   */
  generateTrendAnalysis(): string {
    if (this.metricsHistory.length < 2) {
      return 'Insufficient data for trend analysis';
    }

    const latest = this.metricsHistory[this.metricsHistory.length - 1];
    const previous = this.metricsHistory[this.metricsHistory.length - 2];

    const trends = [];

    // Connection trend
    const connectionChange = latest.database.connections.active - previous.database.connections.active;
    if (connectionChange !== 0) {
      trends.push(`Connections: ${connectionChange > 0 ? '📈' : '📉'} ${Math.abs(connectionChange)}`);
    }

    // Business data trends
    const salesChange = latest.business.salesLast24h - previous.business.salesLast24h;
    if (salesChange !== 0) {
      trends.push(`Sales: ${salesChange > 0 ? '📈' : '📉'} ${Math.abs(salesChange)}`);
    }

    return trends.length > 0 ? trends.join('\n') : 'No significant trends detected';
  }

  /**
   * Save metrics to file
   */
  saveMetrics(metrics: HealthMetrics): void {
    const metricsDir = path.join(__dirname, '../../../logs/metrics');
    if (!fs.existsSync(metricsDir)) {
      fs.mkdirSync(metricsDir, { recursive: true });
    }

    const filename = `metrics_${metrics.timestamp.toISOString().split('T')[0]}.json`;
    const filepath = path.join(metricsDir, filename);

    // Load existing metrics for the day
    let dailyMetrics: HealthMetrics[] = [];
    if (fs.existsSync(filepath)) {
      try {
        dailyMetrics = JSON.parse(fs.readFileSync(filepath, 'utf8'));
      } catch (error) {
        console.warn('Could not load existing metrics file:', error);
      }
    }

    dailyMetrics.push(metrics);
    fs.writeFileSync(filepath, JSON.stringify(dailyMetrics, null, 2));
  }

  /**
   * Send alerts if configured
   */
  async sendAlerts(metrics: HealthMetrics): Promise<void> {
    const criticalAlerts = metrics.alerts.filter(a => a.level === 'critical');
    const errorAlerts = metrics.alerts.filter(a => a.level === 'error');

    if (criticalAlerts.length > 0 || errorAlerts.length > 0) {
      const alertMessage = `
🚨 Reporter Artsistem Database Alert

Critical Issues: ${criticalAlerts.length}
Error Issues: ${errorAlerts.length}

${[...criticalAlerts, ...errorAlerts].map(alert => 
  `- ${alert.level.toUpperCase()}: ${alert.message}`
).join('\n')}

Report generated at: ${metrics.timestamp.toLocaleString('tr-TR')}
      `.trim();

      console.error('🚨 ALERTS DETECTED:');
      console.error(alertMessage);

      // Here you could integrate with email, Slack, or other alerting systems
      // For example:
      // await this.sendEmailAlert(alertMessage);
      // await this.sendSlackAlert(alertMessage);
    }
  }

  /**
   * Run monitoring cycle
   */
  async runMonitoringCycle(): Promise<void> {
    try {
      console.log('🔍 Running database monitoring cycle...');
      
      const metrics = await this.collectMetrics();
      
      // Generate and save report
      const report = this.generateReport(metrics);
      this.saveMetrics(metrics);
      
      // Send alerts if necessary
      await this.sendAlerts(metrics);
      
      // Log summary
      console.log(`✅ Monitoring cycle completed. Status: ${
        metrics.alerts.some(a => a.level === 'critical') ? '🔴 Critical' :
        metrics.alerts.some(a => a.level === 'error') ? '🟡 Warning' : '🟢 Healthy'
      }`);
      
      if (process.env.VERBOSE_LOGGING === 'true') {
        console.log('\n' + report);
      }
      
    } catch (error) {
      console.error('❌ Monitoring cycle failed:', error);
    }
  }

  /**
   * Start continuous monitoring
   */
  startMonitoring(): void {
    console.log('🚀 Starting database monitoring for Reporter Artsistem');
    
    // Run initial check
    this.runMonitoringCycle();
    
    // Schedule monitoring every 5 minutes
    cron.schedule('*/5 * * * *', () => {
      this.runMonitoringCycle();
    });
    
    // Schedule daily summary report
    cron.schedule('0 9 * * *', () => {
      this.generateDailySummary();
    });
    
    console.log('📅 Monitoring scheduled:');
    console.log('  - Health checks: Every 5 minutes');
    console.log('  - Daily summaries: 09:00 Turkish time');
  }

  /**
   * Generate daily summary report
   */
  async generateDailySummary(): Promise<void> {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const dailyMetrics = this.metricsHistory.filter(m => m.timestamp > oneDayAgo);
    
    if (dailyMetrics.length === 0) {
      console.log('📊 No metrics available for daily summary');
      return;
    }

    const summary = `
# Daily Summary - Reporter Artsistem Database
Date: ${new Date().toLocaleDateString('tr-TR')}

## 📈 24-Hour Statistics
- **Monitoring Cycles**: ${dailyMetrics.length}
- **Average Active Connections**: ${Math.round(dailyMetrics.reduce((sum, m) => sum + m.database.connections.active, 0) / dailyMetrics.length)}
- **Total Alerts**: ${dailyMetrics.reduce((sum, m) => sum + m.alerts.length, 0)}
- **Peak Business Activity**: ${Math.max(...dailyMetrics.map(m => m.business.salesLast24h + m.business.purchasesLast24h))} transactions

## 🎯 Performance Highlights
- **Best Query Performance**: ${Math.min(...dailyMetrics.map(m => m.database.performance.avgQueryTime))}ms
- **Worst Query Performance**: ${Math.max(...dailyMetrics.map(m => m.database.performance.avgQueryTime))}ms
- **Error Rate Range**: ${(Math.min(...dailyMetrics.map(m => m.database.performance.errorRate)) * 100).toFixed(2)}% - ${(Math.max(...dailyMetrics.map(m => m.database.performance.errorRate)) * 100).toFixed(2)}%

Generated at: ${new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}
    `;

    console.log(summary);
  }
}

// Main execution
async function main() {
  const monitor = new DatabaseMonitor();
  
  const args = process.argv.slice(2);
  const command = args[0];

  try {
    switch (command) {
      case '--once':
        await monitor.runMonitoringCycle();
        break;
      
      case '--report':
        const metrics = await monitor.collectMetrics();
        console.log(monitor.generateReport(metrics));
        break;
      
      case '--summary':
        await monitor.generateDailySummary();
        break;
      
      default:
        monitor.startMonitoring();
        
        // Keep the process running
        process.on('SIGINT', async () => {
          console.log('\n🛑 Stopping database monitoring...');
          await database.closePool();
          process.exit(0);
        });
        
        // Prevent process from exiting
        setInterval(() => {}, 1000);
        break;
    }
  } catch (error) {
    console.error('❌ Monitoring failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

export { DatabaseMonitor };