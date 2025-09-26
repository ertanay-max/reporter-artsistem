/**
 * Error Testing API for Monitoring System Validation
 * Allows controlled testing of different error scenarios
 */

import { NextRequest, NextResponse } from 'next/server';
import { withSecurity, APIKeyLevel } from '@/lib/api-security';
import { apiLogger } from '@/lib/api-logger';
import { withErrorHandling, errorHandler } from '@/lib/error-handling';
import { retryManager } from '@/lib/retry-manager';

interface ErrorTestRequest {
  testType: 'timeout' | 'database' | 'validation' | 'memory' | 'network' | 'circuit_breaker';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  count?: number;
  delay?: number;
}

async function handleErrorTest(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    apiLogger.logInfo(context, 'Error test requested');
    
    const body: ErrorTestRequest = await request.json();
    const { testType, severity = 'medium', count = 1, delay = 0 } = body;
    
    const results = [];
    
    for (let i = 0; i < count; i++) {
      if (delay > 0 && i > 0) {
        await new Promise(resolve => setTimeout(resolve, delay));
      }
      
      try {
        const result = await generateTestError(testType, severity, i + 1, context);
        results.push(result);
      } catch (error) {
        results.push({
          testNumber: i + 1,
          testType,
          severity,
          success: false,
          error: error instanceof Error ? error.message : String(error),
          timestamp: new Date().toISOString()
        });
      }
    }
    
    const responseTime = Math.round(performance.now() - startTime);
    
    // Get current error metrics to show impact
    const errorMetrics = apiLogger.getErrorMetrics(5); // Last 5 minutes
    const circuitBreakerStatus = retryManager.getRetryStatistics();
    
    apiLogger.logInfo(context, `Error testing completed`, {
      testType,
      count,
      totalErrors: errorMetrics.totalErrors,
      responseTime
    });

    return NextResponse.json({
      success: true,
      data: {
        testType,
        severity,
        count,
        results,
        impact: {
          errorMetrics: {
            totalErrors: errorMetrics.totalErrors,
            errorsByCategory: errorMetrics.errorsByCategory,
            errorsBySeverity: errorMetrics.errorsBySeverity
          },
          circuitBreakers: {
            activeBreakers: circuitBreakerStatus.activeCircuitBreakers,
            trippedBreakers: circuitBreakerStatus.circuitBreakersTripped.length
          }
        }
      },
      performance: {
        responseTime
      }
    }, {
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Response-Time': responseTime.toString()
      }
    });

  } catch (error) {
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logError(context, error as Error, 500, {
      errorTesting: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      error: 'ERROR_TEST_ERROR',
      message: 'Failed to execute error test',
      details: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString()
    }, { 
      status: 500,
      headers: {
        'X-Error-Code': 'ERROR_TEST_ERROR',
        'X-Response-Time': responseTime.toString()
      }
    });
  }
}

async function generateTestError(
  testType: string, 
  severity: string, 
  testNumber: number, 
  context: any
): Promise<any> {
  const timestamp = new Date().toISOString();
  
  switch (testType) {
    case 'timeout':
      return await testTimeoutError(severity, testNumber, context);
      
    case 'database':
      return await testDatabaseError(severity, testNumber, context);
      
    case 'validation':
      return await testValidationError(severity, testNumber, context);
      
    case 'memory':
      return await testMemoryError(severity, testNumber, context);
      
    case 'network':
      return await testNetworkError(severity, testNumber, context);
      
    case 'circuit_breaker':
      return await testCircuitBreakerError(severity, testNumber, context);
      
    default:
      throw new Error(`Unknown test type: ${testType}`);
  }
}

async function testTimeoutError(severity: string, testNumber: number, context: any) {
  const error = new Error(`Test timeout error #${testNumber} (${severity} severity)`);
  error.name = 'TimeoutError';
  
  await errorHandler.handleError(error, {
    operation: 'error_test_timeout',
    component: 'monitoring_test',
    requestId: context.requestId,
    environment: process.env.NODE_ENV || 'development'
  });
  
  return {
    testNumber,
    testType: 'timeout',
    severity,
    success: true,
    message: 'Timeout error generated successfully',
    timestamp: new Date().toISOString()
  };
}

async function testDatabaseError(severity: string, testNumber: number, context: any) {
  const error = new Error(`Test database connection error #${testNumber} (${severity} severity)`);
  error.name = 'DatabaseError';
  
  // Test with retry manager
  const result = await retryManager.retryDatabaseOperation(
    async () => {
      throw error; // Always fail for testing
    },
    `test_db_error_${testNumber}`
  );
  
  return {
    testNumber,
    testType: 'database',
    severity,
    success: true,
    message: 'Database error generated and handled with retry logic',
    retryAttempts: result.attempts,
    circuitBreakerTripped: result.circuitBreakerTripped,
    timestamp: new Date().toISOString()
  };
}

async function testValidationError(severity: string, testNumber: number, context: any) {
  const error = new Error(`Test validation error #${testNumber}: Invalid data format (${severity} severity)`);
  error.name = 'ValidationError';
  
  await errorHandler.handleError(error, {
    operation: 'error_test_validation',
    component: 'monitoring_test',
    requestId: context.requestId,
    environment: process.env.NODE_ENV || 'development'
  });
  
  return {
    testNumber,
    testType: 'validation',
    severity,
    success: true,
    message: 'Validation error generated successfully',
    timestamp: new Date().toISOString()
  };
}

async function testMemoryError(severity: string, testNumber: number, context: any) {
  const error = new Error(`Test memory allocation error #${testNumber} (${severity} severity)`);
  error.name = 'MemoryError';
  
  await errorHandler.handleError(error, {
    operation: 'error_test_memory',
    component: 'monitoring_test',
    requestId: context.requestId,
    memoryUsage: process.memoryUsage().heapUsed,
    environment: process.env.NODE_ENV || 'development'
  });
  
  return {
    testNumber,
    testType: 'memory',
    severity,
    success: true,
    message: 'Memory error generated successfully',
    memoryUsage: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + ' MB',
    timestamp: new Date().toISOString()
  };
}

async function testNetworkError(severity: string, testNumber: number, context: any) {
  const error = new Error(`Test network connectivity error #${testNumber} (${severity} severity)`);
  error.name = 'NetworkError';
  
  // Test with API retry manager
  const result = await retryManager.retryApiCall(
    async () => {
      throw error; // Always fail for testing
    },
    `test_network_error_${testNumber}`
  );
  
  return {
    testNumber,
    testType: 'network',
    severity,
    success: true,
    message: 'Network error generated and handled with API retry logic',
    retryAttempts: result.attempts,
    circuitBreakerTripped: result.circuitBreakerTripped,
    timestamp: new Date().toISOString()
  };
}

async function testCircuitBreakerError(severity: string, testNumber: number, context: any) {
  const operationId = `test_circuit_breaker_${Date.now()}`;
  const errors = [];
  
  // Generate multiple failures to trigger circuit breaker
  for (let i = 0; i < 8; i++) {
    try {
      const result = await retryManager.executeWithRetry(
        async () => {
          throw new Error(`Circuit breaker test error ${i + 1}`);
        },
        operationId
      );
      
      errors.push({
        attempt: i + 1,
        success: result.success,
        circuitBreakerTripped: result.circuitBreakerTripped
      });
      
    } catch (error) {
      errors.push({
        attempt: i + 1,
        success: false,
        error: error instanceof Error ? error.message : String(error)
      });
    }
  }
  
  const circuitBreakerStatus = retryManager.getCircuitBreakerStatus();
  
  return {
    testNumber,
    testType: 'circuit_breaker',
    severity,
    success: true,
    message: 'Circuit breaker test completed',
    operationId,
    attempts: errors.length,
    circuitBreakerState: circuitBreakerStatus[operationId] || 'not_found',
    errors,
    timestamp: new Date().toISOString()
  };
}

/**
 * Reset test environment - clear errors and circuit breakers
 */
async function handleErrorTestReset(request: NextRequest) {
  const startTime = performance.now();
  const context = apiLogger.createContext(request);
  
  try {
    apiLogger.logInfo(context, 'Error test reset requested');
    
    // Clean up old errors
    errorHandler.cleanupOldErrors(0); // Clean all errors
    
    // Clean up circuit breakers
    retryManager.cleanupCircuitBreakers(0); // Clean all circuit breakers
    
    // Get fresh metrics
    const errorMetrics = apiLogger.getErrorMetrics(5);
    const circuitBreakerStatus = retryManager.getRetryStatistics();
    
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logInfo(context, `Error test reset completed`, {
      responseTime
    });

    return NextResponse.json({
      success: true,
      message: 'Test environment reset successfully',
      data: {
        errorMetrics: {
          totalErrors: errorMetrics.totalErrors,
          errorsByCategory: errorMetrics.errorsByCategory
        },
        circuitBreakers: {
          activeBreakers: circuitBreakerStatus.activeCircuitBreakers,
          trippedBreakers: circuitBreakerStatus.circuitBreakersTripped.length
        }
      },
      performance: {
        responseTime
      }
    });

  } catch (error) {
    const responseTime = Math.round(performance.now() - startTime);
    
    apiLogger.logError(context, error as Error, 500, {
      errorTestReset: true,
      responseTime
    });

    return NextResponse.json({
      success: false,
      error: 'ERROR_TEST_RESET_ERROR',
      message: 'Failed to reset test environment',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export const POST = withSecurity(
  withErrorHandling(handleErrorTest, 'error_test', 'monitoring'),
  {
    requiresAuth: APIKeyLevel.ADMIN, // Admin only for error testing
    rateLimit: { windowMs: 60 * 1000, maxRequests: 10 } // 10 requests per minute
  }
);

export const DELETE = withSecurity(
  withErrorHandling(handleErrorTestReset, 'error_test_reset', 'monitoring'),
  {
    requiresAuth: APIKeyLevel.ADMIN, // Admin only for reset
    rateLimit: { windowMs: 60 * 1000, maxRequests: 5 } // 5 requests per minute
  }
);