/**
 * Enhanced Error Boundary with Performance Monitoring
 * Catches React errors and reports them with context
 */

'use client';

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, RefreshCw, Bug, Clock } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackComponent?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  component?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorId: string | null;
  retryCount: number;
  lastErrorTime: Date | null;
}

export class ErrorBoundary extends Component<Props, State> {
  private retryTimeouts: NodeJS.Timeout[] = [];

  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    errorId: null,
    retryCount: 0,
    lastErrorTime: null,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
      errorId: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      lastErrorTime: new Date(),
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { onError, component } = this.props;
    
    // Update state with error info
    this.setState({ errorInfo });

    // Create comprehensive error report
    const errorReport = {
      errorId: this.state.errorId,
      timestamp: new Date().toISOString(),
      component: component || 'UnknownComponent',
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
      errorInfo: {
        componentStack: errorInfo.componentStack,
      },
      browser: {
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
        url: typeof window !== 'undefined' ? window.location.href : 'Unknown',
        timestamp: new Date().toISOString(),
      },
      performance: this.getPerformanceContext(),
      retryCount: this.state.retryCount,
    };

    // Log error for development
    if (process.env.NODE_ENV === 'development') {
      console.group(`🚨 Error Boundary: ${component || 'Component'}`);
      console.error('Error:', error);
      console.error('Error Info:', errorInfo);
      console.error('Full Report:', errorReport);
      console.groupEnd();
    }

    // Call custom error handler
    if (onError) {
      onError(error, errorInfo);
    }

    // Send error to monitoring service (placeholder for future implementation)
    this.reportErrorToMonitoring(errorReport);
  }

  private getPerformanceContext() {
    if (typeof window === 'undefined' || !window.performance) {
      return null;
    }

    const navigation = window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
    const memory = (window.performance as any).memory;

    return {
      timing: {
        domContentLoaded: navigation?.domContentLoadedEventEnd - navigation?.domContentLoadedEventStart,
        loadComplete: navigation?.loadEventEnd - navigation?.loadEventStart,
        responseTime: navigation?.responseEnd - navigation?.requestStart,
      },
      memory: memory ? {
        usedJSHeapSize: memory.usedJSHeapSize,
        totalJSHeapSize: memory.totalJSHeapSize,
        jsHeapSizeLimit: memory.jsHeapSizeLimit,
      } : null,
      connectionType: (navigator as any)?.connection?.effectiveType,
    };
  }

  private reportErrorToMonitoring(errorReport: any) {
    // TODO: Implement actual error reporting service
    // For now, store in localStorage for debugging
    try {
      const existingErrors = JSON.parse(localStorage.getItem('error_reports') || '[]');
      existingErrors.push(errorReport);
      
      // Keep only last 50 errors
      if (existingErrors.length > 50) {
        existingErrors.splice(0, existingErrors.length - 50);
      }
      
      localStorage.setItem('error_reports', JSON.stringify(existingErrors));
    } catch (e) {
      console.warn('Could not save error report to localStorage:', e);
    }
  }

  private handleRetry = () => {
    const { retryCount } = this.state;
    
    // Implement exponential backoff: 1s, 2s, 4s, 8s, max 30s
    const delay = Math.min(1000 * Math.pow(2, retryCount), 30000);
    
    this.setState({
      retryCount: retryCount + 1,
    });

    const timeout = setTimeout(() => {
      this.setState({
        hasError: false,
        error: null,
        errorInfo: null,
        errorId: null,
      });
    }, delay);

    this.retryTimeouts.push(timeout);
  };

  private handleReset = () => {
    // Clear all retry timeouts
    this.retryTimeouts.forEach(clearTimeout);
    this.retryTimeouts = [];

    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      retryCount: 0,
      lastErrorTime: null,
    });
  };

  public componentWillUnmount() {
    // Clean up timeouts
    this.retryTimeouts.forEach(clearTimeout);
  }

  public render() {
    const { hasError, error, retryCount, lastErrorTime } = this.state;
    const { children, fallbackComponent } = this.props;

    if (hasError) {
      // Use custom fallback component if provided
      if (fallbackComponent) {
        return fallbackComponent;
      }

      // Default error UI
      return (
        <Card className="border-destructive/30 bg-destructive/5 m-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Component Error Occurred
              <Badge variant="outline" className="ml-auto">
                Error #{this.state.errorId?.split('_')[1]?.substr(0, 6)}
              </Badge>
            </CardTitle>
            <CardDescription className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <Bug className="h-3 w-3" />
                {error?.name || 'Unknown Error'}
              </span>
              {lastErrorTime && (
                <span className="flex items-center gap-1 text-xs">
                  <Clock className="h-3 w-3" />
                  {lastErrorTime.toLocaleTimeString()}
                </span>
              )}
              {retryCount > 0 && (
                <Badge variant="secondary" className="text-xs">
                  Retry #{retryCount}
                </Badge>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <p className="font-medium mb-2">Error Details:</p>
              <div className="bg-muted/50 p-3 rounded border text-xs font-mono">
                {error?.message || 'An unexpected error occurred'}
              </div>
            </div>

            {process.env.NODE_ENV === 'development' && error?.stack && (
              <details className="text-xs">
                <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                  Stack Trace (Development Only)
                </summary>
                <pre className="bg-muted/50 p-3 rounded border mt-2 overflow-x-auto text-xs">
                  {error.stack}
                </pre>
              </details>
            )}

            <div className="flex gap-2 pt-4">
              <Button 
                onClick={this.handleRetry} 
                size="sm" 
                variant="outline"
                disabled={retryCount >= 5}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry Component {retryCount >= 5 && '(Max Reached)'}
              </Button>
              
              <Button 
                onClick={this.handleReset} 
                size="sm"
                variant="secondary"
              >
                Reset Error State
              </Button>

              <Button 
                onClick={() => window.location.reload()} 
                size="sm"
                variant="ghost"
              >
                Reload Page
              </Button>
            </div>

            {retryCount > 0 && (
              <div className="text-xs text-muted-foreground bg-muted/30 p-2 rounded">
                <p>
                  <strong>Retry Strategy:</strong> Automatic retry with exponential backoff. 
                  Next retry delay: {Math.min(1000 * Math.pow(2, retryCount), 30000) / 1000}s
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    return children;
  }
}

/**
 * Higher-order component to wrap components with error boundary
 */
export function withErrorBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  options?: {
    fallbackComponent?: ReactNode;
    onError?: (error: Error, errorInfo: ErrorInfo) => void;
    componentName?: string;
  }
) {
  const WithErrorBoundaryComponent = (props: P) => (
    <ErrorBoundary
      fallbackComponent={options?.fallbackComponent}
      onError={options?.onError}
      component={options?.componentName || WrappedComponent.displayName || WrappedComponent.name}
    >
      <WrappedComponent {...props} />
    </ErrorBoundary>
  );

  WithErrorBoundaryComponent.displayName = `withErrorBoundary(${
    WrappedComponent.displayName || WrappedComponent.name
  })`;

  return WithErrorBoundaryComponent;
}