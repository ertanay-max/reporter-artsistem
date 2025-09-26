/**
 * Monitoring Dashboard Page
 * Comprehensive system health and error tracking interface
 */

import { MonitoringDashboard } from '@/components/monitoring/monitoring-dashboard';
import { Suspense } from 'react';

export const metadata = {
  title: 'System Monitoring - Reporter Artsistem',
  description: 'Real-time system health monitoring, error tracking, and performance analytics',
};

export default function MonitoringPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Suspense fallback={
        <div className="p-6">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading monitoring dashboard...</p>
            </div>
          </div>
        </div>
      }>
        <MonitoringDashboard />
      </Suspense>
    </div>
  );
}