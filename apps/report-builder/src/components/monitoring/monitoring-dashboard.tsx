/**
 * Comprehensive Monitoring Dashboard
 * Real-time system health, error tracking, and performance monitoring
 */

'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';

interface SystemHealth {
  overallHealth: 'healthy' | 'warning' | 'critical';
  indicators: {
    errorRate: number;
    avgResponseTime: number;
    memoryUsage: number;
    apiAvailability: number;
  };
  issues: Array<{
    type: string;
    severity: string;
    description: string;
    recommendation: string;
  }>;
}

interface ErrorMetrics {
  totalErrors: number;
  errorsByCategory: Record<string, number>;
  errorsBySeverity: Record<string, number>;
  errorTrends: {
    increasing: boolean;
    changePercent: number;
  };
  topErrorMessages: Array<{ message: string; count: number }>;
  recoveryStats: {
    retryableErrors: number;
    successfulRecoveries: number;
  };
}

interface PerformanceMetrics {
  totalRequests: number;
  averageResponseTime: number;
  slowRequests: number;
  errorRate: number;
  endpointStats: Record<string, {
    count: number;
    avgDuration: number;
    errorCount: number;
  }>;
}

interface SyncMetrics {
  lastSyncTime?: string;
  syncStatus: string;
  completedSyncs: number;
  failedSyncs: number;
  averageSyncDuration: number;
  tablesProcessed: number;
  recordsProcessed: number;
}

interface CircuitBreakerStatus {
  activeCircuitBreakers: number;
  circuitBreakersTripped: Array<{
    operationId: string;
    failureCount: number;
    lastFailureTime: Date;
    nextAttemptTime: Date;
  }>;
}

export const MonitoringDashboard: React.FC = () => {
  const [systemHealth, setSystemHealth] = useState<SystemHealth | null>(null);
  const [errorMetrics, setErrorMetrics] = useState<ErrorMetrics | null>(null);
  const [performanceMetrics, setPerformanceMetrics] = useState<PerformanceMetrics | null>(null);
  const [syncMetrics, setSyncMetrics] = useState<SyncMetrics | null>(null);
  const [circuitBreakerStatus, setCircuitBreakerStatus] = useState<CircuitBreakerStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const fetchMetrics = async () => {
      try {
        const [healthRes, errorRes, perfRes, syncRes, circuitRes] = await Promise.all([
          fetch('/api/monitoring/health'),
          fetch('/api/monitoring/errors'),
          fetch('/api/monitoring/performance'),
          fetch('/api/monitoring/sync'),
          fetch('/api/monitoring/circuit-breakers')
        ]);

        if (healthRes.ok) setSystemHealth(await healthRes.json());
        if (errorRes.ok) setErrorMetrics(await errorRes.json());
        if (perfRes.ok) setPerformanceMetrics(await perfRes.json());
        if (syncRes.ok) setSyncMetrics(await syncRes.json());
        if (circuitRes.ok) setCircuitBreakerStatus(await circuitRes.json());

        setLastUpdated(new Date());
        setIsLoading(false);
      } catch (error) {
        console.error('Failed to fetch monitoring metrics:', error);
        setIsLoading(false);
      }
    };

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000);
    return () => clearInterval(interval);
  }, []);

  const getHealthBadgeVariant = (health: string) => {
    switch (health) {
      case 'healthy': return 'default';
      case 'warning': return 'secondary';
      case 'critical': return 'destructive';
      default: return 'outline';
    }
  };

  const getSeverityBadgeVariant = (severity: string) => {
    switch (severity) {
      case 'critical': return 'destructive';
      case 'warning': return 'secondary';
      default: return 'outline';
    }
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading monitoring dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">System Monitoring</h1>
          <p className="text-sm text-gray-500">
            Last updated: {lastUpdated.toLocaleString('tr-TR')}
          </p>
        </div>
        <div className="flex space-x-2">
          <Button 
            variant="outline" 
            onClick={() => window.location.reload()}
            size="sm"
          >
            Refresh Now
          </Button>
          {systemHealth && (
            <Badge variant={getHealthBadgeVariant(systemHealth.overallHealth)}>
              {systemHealth.overallHealth.toUpperCase()}
            </Badge>
          )}
        </div>
      </div>

      {/* System Health Overview */}
      {systemHealth && (
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4">System Health Overview</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-600">
                {systemHealth.indicators.errorRate.toFixed(1)}%
              </div>
              <div className="text-sm text-gray-500">Error Rate</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {systemHealth.indicators.avgResponseTime.toFixed(0)}ms
              </div>
              <div className="text-sm text-gray-500">Avg Response Time</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {systemHealth.indicators.memoryUsage.toFixed(0)}MB
              </div>
              <div className="text-sm text-gray-500">Memory Usage</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {systemHealth.indicators.apiAvailability.toFixed(1)}%
              </div>
              <div className="text-sm text-gray-500">API Availability</div>
            </div>
          </div>

          {/* Issues */}
          {systemHealth.issues.length > 0 && (
            <div>
              <h3 className="text-lg font-medium mb-3">Current Issues</h3>
              <div className="space-y-2">
                {systemHealth.issues.map((issue, index) => (
                  <div key={index} className="border border-gray-200 rounded p-3">
                    <div className="flex justify-between items-start mb-2">
                      <div className="font-medium">{issue.type.replace('_', ' ')}</div>
                      <Badge variant={getSeverityBadgeVariant(issue.severity)}>
                        {issue.severity}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-2">{issue.description}</p>
                    <p className="text-sm text-blue-600 font-medium">
                      Recommendation: {issue.recommendation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Detailed Metrics Tabs */}
      <Tabs defaultValue="errors" className="space-y-4">
        <TabsList>
          <TabsTrigger value="errors">Error Tracking</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="sync">Sync Operations</TabsTrigger>
          <TabsTrigger value="circuit-breakers">Circuit Breakers</TabsTrigger>
        </TabsList>

        {/* Error Tracking Tab */}
        <TabsContent value="errors">
          {errorMetrics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Error Overview */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Error Overview</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span>Total Errors (1h):</span>
                    <span className="font-bold">{errorMetrics.totalErrors}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Retryable Errors:</span>
                    <span className="font-bold">{errorMetrics.recoveryStats.retryableErrors}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Successful Recoveries:</span>
                    <span className="font-bold text-green-600">
                      {errorMetrics.recoveryStats.successfulRecoveries}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Trend:</span>
                    <div className="flex items-center space-x-2">
                      <span className={`font-bold ${errorMetrics.errorTrends.increasing ? 'text-red-600' : 'text-green-600'}`}>
                        {errorMetrics.errorTrends.increasing ? '↗️' : '↘️'}
                        {Math.abs(errorMetrics.errorTrends.changePercent).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Error Categories */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Errors by Category</h3>
                <div className="space-y-2">
                  {Object.entries(errorMetrics.errorsByCategory)
                    .filter(([_, count]) => count > 0)
                    .sort(([_, a], [__, b]) => b - a)
                    .map(([category, count]) => (
                      <div key={category} className="flex justify-between items-center">
                        <span className="text-sm">{category.replace('_', ' ')}</span>
                        <Badge variant="outline">{count}</Badge>
                      </div>
                    ))}
                </div>
              </Card>

              {/* Top Error Messages */}
              <Card className="p-6 lg:col-span-2">
                <h3 className="text-lg font-semibold mb-4">Most Frequent Errors</h3>
                <div className="space-y-3">
                  {errorMetrics.topErrorMessages.slice(0, 5).map((error, index) => (
                    <div key={index} className="border border-gray-200 rounded p-3">
                      <div className="flex justify-between items-start">
                        <div className="text-sm font-mono flex-1 mr-4">{error.message}</div>
                        <Badge variant="destructive">{error.count}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance">
          {performanceMetrics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Performance Overview */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Performance Overview</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span>Total Requests:</span>
                    <span className="font-bold">{performanceMetrics.totalRequests}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Avg Response Time:</span>
                    <span className="font-bold">{performanceMetrics.averageResponseTime.toFixed(0)}ms</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Slow Requests (&gt;1s):</span>
                    <span className="font-bold text-orange-600">{performanceMetrics.slowRequests}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Error Rate:</span>
                    <span className="font-bold text-red-600">{performanceMetrics.errorRate.toFixed(1)}%</span>
                  </div>
                </div>
              </Card>

              {/* Endpoint Performance */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Slowest Endpoints</h3>
                <div className="space-y-2">
                  {Object.entries(performanceMetrics.endpointStats)
                    .sort(([_, a], [__, b]) => b.avgDuration - a.avgDuration)
                    .slice(0, 5)
                    .map(([endpoint, stats]) => (
                      <div key={endpoint} className="flex justify-between items-center">
                        <div className="text-sm font-mono flex-1 mr-2">
                          {endpoint.length > 30 ? `...${endpoint.slice(-27)}` : endpoint}
                        </div>
                        <div className="text-sm text-right">
                          <div className="font-bold">{stats.avgDuration.toFixed(0)}ms</div>
                          <div className="text-gray-500">{stats.count} calls</div>
                        </div>
                      </div>
                    ))}
                </div>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* Sync Operations Tab */}
        <TabsContent value="sync">
          {syncMetrics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Sync Overview */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Sync Overview</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span>Current Status:</span>
                    <Badge variant={syncMetrics.syncStatus === 'COMPLETED' ? 'default' : 'secondary'}>
                      {syncMetrics.syncStatus}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span>Last Sync:</span>
                    <span className="font-bold">
                      {syncMetrics.lastSyncTime ? new Date(syncMetrics.lastSyncTime).toLocaleString('tr-TR') : 'Never'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Completed Syncs:</span>
                    <span className="font-bold text-green-600">{syncMetrics.completedSyncs}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Failed Syncs:</span>
                    <span className="font-bold text-red-600">{syncMetrics.failedSyncs}</span>
                  </div>
                </div>
              </Card>

              {/* Sync Performance */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Sync Performance</h3>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span>Avg Duration:</span>
                    <span className="font-bold">
                      {Math.round(syncMetrics.averageSyncDuration / 1000 / 60)}m {Math.round((syncMetrics.averageSyncDuration / 1000) % 60)}s
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tables Processed:</span>
                    <span className="font-bold">{syncMetrics.tablesProcessed}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Records Processed:</span>
                    <span className="font-bold">{syncMetrics.recordsProcessed.toLocaleString('tr-TR')}</span>
                  </div>
                  <div className="mt-4">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm">Success Rate</span>
                      <span className="text-sm font-bold">
                        {((syncMetrics.completedSyncs / (syncMetrics.completedSyncs + syncMetrics.failedSyncs)) * 100).toFixed(1)}%
                      </span>
                    </div>
                    <Progress 
                      value={(syncMetrics.completedSyncs / (syncMetrics.completedSyncs + syncMetrics.failedSyncs)) * 100}
                      className="h-2"
                    />
                  </div>
                </div>
              </Card>
            </div>
          )}
        </TabsContent>

        {/* Circuit Breakers Tab */}
        <TabsContent value="circuit-breakers">
          {circuitBreakerStatus && (
            <div className="space-y-6">
              {/* Circuit Breaker Overview */}
              <Card className="p-6">
                <h3 className="text-lg font-semibold mb-4">Circuit Breaker Status</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-blue-600">
                      {circuitBreakerStatus.activeCircuitBreakers}
                    </div>
                    <div className="text-sm text-gray-500">Total Circuit Breakers</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-600">
                      {circuitBreakerStatus.circuitBreakersTripped.length}
                    </div>
                    <div className="text-sm text-gray-500">Tripped Circuit Breakers</div>
                  </div>
                </div>
              </Card>

              {/* Tripped Circuit Breakers */}
              {circuitBreakerStatus.circuitBreakersTripped.length > 0 && (
                <Card className="p-6">
                  <h3 className="text-lg font-semibold mb-4">Tripped Circuit Breakers</h3>
                  <div className="space-y-4">
                    {circuitBreakerStatus.circuitBreakersTripped.map((breaker, index) => (
                      <div key={index} className="border border-red-200 rounded p-4 bg-red-50">
                        <div className="flex justify-between items-start mb-2">
                          <div className="font-medium text-red-800">{breaker.operationId}</div>
                          <Badge variant="destructive">OPEN</Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-gray-600">Failure Count:</span>
                            <span className="font-bold ml-2">{breaker.failureCount}</span>
                          </div>
                          <div>
                            <span className="text-gray-600">Next Attempt:</span>
                            <span className="font-bold ml-2">
                              {new Date(breaker.nextAttemptTime).toLocaleTimeString('tr-TR')}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};