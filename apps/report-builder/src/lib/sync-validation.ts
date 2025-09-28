/**
 * Sync Validation System - 90-Day Rule Safety Measures
 * 
 * Provides comprehensive validation and safety measures for the 90-day rule implementation
 * - Prevents accidental deletion of permanent data
 * - Validates date boundaries before operations
 * - Comprehensive error reporting and logging
 * - Safety mechanisms for sync operations
 */

import { 
  getPermanentDataCutoff, 
  getRegularSyncStartDate, 
  get90DayWindow,
  isWithin90DayWindow,
  isPermanentDate,
  validateSyncBoundary 
} from './sync-boundaries';

export interface ValidationResult {
  valid: boolean;
  action: 'allow' | 'deny' | 'adjust' | 'warn';
  reason: string;
  adjustedValue?: any;
  warnings: string[];
  metadata: {
    rule: '90-day-rule';
    timestamp: string;
    permanentCutoff: string;
    syncWindow: { startDate: string; endDate: string };
  };
}

export interface SyncOperationRequest {
  tableName: string;
  operation: 'full_replace' | 'date_based_replace' | 'insert' | 'delete';
  beginDate?: string;
  endDate?: string;
  userRequested?: boolean;
}

/**
 * Master validation function for all sync operations
 */
export function validateSyncOperation(request: SyncOperationRequest): ValidationResult {
  const timestamp = new Date().toISOString();
  const permanentCutoff = getPermanentDataCutoff();
  const syncWindow = get90DayWindow();
  
  const result: ValidationResult = {
    valid: false,
    action: 'deny',
    reason: '',
    warnings: [],
    metadata: {
      rule: '90-day-rule',
      timestamp,
      permanentCutoff,
      syncWindow
    }
  };

  try {
    // Validate table name
    if (!request.tableName) {
      result.reason = 'Table name is required';
      return result;
    }

    // Regular tables (stoklar, cariler, envanter) - always allowed
    if (['stoklar', 'cariler', 'envanter'].includes(request.tableName)) {
      result.valid = true;
      result.action = 'allow';
      result.reason = `Table ${request.tableName} is not subject to 90-day rule`;
      return result;
    }

    // Permanent tables (satislar, alislar) - subject to 90-day rule
    if (['satislar', 'alislar'].includes(request.tableName)) {
      return validatePermanentTableOperation(request, result);
    }

    // Unknown table
    result.reason = `Unknown table: ${request.tableName}`;
    result.action = 'deny';
    return result;

  } catch (error) {
    result.reason = `Validation error: ${error instanceof Error ? error.message : String(error)}`;
    result.action = 'deny';
    result.warnings.push('Validation system error - denying operation for safety');
    return result;
  }
}

/**
 * Validate operations on permanent tables (satislar, alislar)
 */
function validatePermanentTableOperation(
  request: SyncOperationRequest, 
  result: ValidationResult
): ValidationResult {
  const { tableName, operation, beginDate, endDate } = request;

  // Full replace operations on permanent tables
  if (operation === 'full_replace') {
    result.reason = `Full replace not allowed on permanent table ${tableName}. Use date_based_replace with 90-day window instead.`;
    result.action = 'adjust';
    result.adjustedValue = {
      operation: 'date_based_replace',
      beginDate: getRegularSyncStartDate(), // Keep ISO format YYYY-MM-DD
      suggestion: 'Use date-based replace with 90-day window'
    };
    result.warnings.push('Converted full replace to date-based replace for safety');
    return result;
  }

  // Date-based operations
  if (operation === 'date_based_replace' || operation === 'delete') {
    if (!beginDate) {
      result.valid = true;
      result.action = 'adjust';
      result.reason = `No begin date provided for ${tableName}. Using 90-day window.`;
      result.adjustedValue = {
        beginDate: getRegularSyncStartDate(), // Keep ISO format YYYY-MM-DD
      };
      result.warnings.push('Auto-generated 90-day begin date');
      return result;
    }

    // Validate provided date
    const dateValidation = validateDateForPermanentTable(beginDate, tableName);
    if (!dateValidation.valid) {
      if (dateValidation.action === 'adjust') {
        result.valid = true;
        result.action = 'adjust';
        result.reason = dateValidation.reason;
        result.adjustedValue = {
          beginDate: dateValidation.adjustedDate
        };
        result.warnings.push('Adjusted date to respect 90-day rule');
        return result;
      } else {
        result.reason = dateValidation.reason;
        result.action = 'deny';
        return result;
      }
    }

    // Date is valid
    result.valid = true;
    result.action = 'allow';
    result.reason = `Date ${beginDate} is within 90-day window for ${tableName}`;
    return result;
  }

  // Insert operations
  if (operation === 'insert') {
    result.valid = true;
    result.action = 'allow';
    result.reason = `Insert operations are allowed on ${tableName}`;
    result.warnings.push('Ensure inserted data respects 90-day boundaries');
    return result;
  }

  // Unknown operation
  result.reason = `Unknown operation: ${operation}`;
  result.action = 'deny';
  return result;
}

/**
 * Validate date for permanent tables
 */
function validateDateForPermanentTable(date: string, tableName: string): {
  valid: boolean;
  reason: string;
  action: 'allow' | 'deny' | 'adjust';
  adjustedDate?: string;
} {
  try {
    // Support both ISO (YYYY-MM-DD) and Turkish (DD.MM.YYYY) formats
    if (date.match(/^\d{4}-\d{2}-\d{2}$/)) {
      // ISO format - use as is
    } else if (date.match(/^\d{2}\.\d{2}\.\d{4}$/)) {
      // Turkish format - convert to ISO
      const [day, month, year] = date.split('.');
      date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    } else {
      return {
        valid: false,
        reason: `Invalid date format: ${date}. Expected YYYY-MM-DD or DD.MM.YYYY`,
        action: 'deny'
      };
    }

    const parsedDate = new Date(date);
    
    if (isNaN(parsedDate.getTime())) {
      return {
        valid: false,
        reason: `Invalid date: ${date}`,
        action: 'deny'
      };
    }

    const isoDate = date;

    // Check 90-day rule
    if (isPermanentDate(isoDate)) {
      const suggestedDate = getRegularSyncStartDate();
      return {
        valid: false,
        reason: `Date ${date} is older than 90 days and considered permanent data for ${tableName}`,
        action: 'adjust',
        adjustedDate: suggestedDate
      };
    }

    if (isWithin90DayWindow(isoDate)) {
      return {
        valid: true,
        reason: `Date ${date} is within 90-day window`,
        action: 'allow'
      };
    }

    return {
      valid: false,
      reason: `Date ${date} is outside the 90-day sync window`,
      action: 'deny'
    };

  } catch (error) {
    return {
      valid: false,
      reason: `Date validation error: ${error instanceof Error ? error.message : String(error)}`,
      action: 'deny'
    };
  }
}

/**
 * Pre-operation safety check
 */
export function performSafetyCheck(request: SyncOperationRequest): {
  safe: boolean;
  warnings: string[];
  blockers: string[];
  recommendations: string[];
} {
  const warnings: string[] = [];
  const blockers: string[] = [];
  const recommendations: string[] = [];

  // Validate the operation
  const validation = validateSyncOperation(request);
  
  if (!validation.valid && validation.action === 'deny') {
    blockers.push(validation.reason);
  }

  if (validation.warnings.length > 0) {
    warnings.push(...validation.warnings);
  }

  // Additional safety checks for permanent tables
  if (['satislar', 'alislar'].includes(request.tableName)) {
    const cutoff = getPermanentDataCutoff();
    
    recommendations.push(`Current 90-day cutoff: ${cutoff}`);
    recommendations.push('Only data from this date onwards will be processed');
    
    if (request.operation === 'delete' || request.operation === 'date_based_replace') {
      warnings.push('Delete operations will only affect data within 90-day window');
      recommendations.push('Permanent data (older than 90 days) will be preserved');
    }
  }

  // Database safety recommendations
  if (request.operation === 'full_replace') {
    recommendations.push('Consider using date_based_replace for better data safety');
  }

  const safe = blockers.length === 0;
  
  return {
    safe,
    warnings,
    blockers,
    recommendations
  };
}

/**
 * Log validation results for monitoring
 */
export function logValidationResult(
  request: SyncOperationRequest, 
  validation: ValidationResult, 
  userOverride?: boolean
): void {
  const logEntry = {
    timestamp: new Date().toISOString(),
    tableName: request.tableName,
    operation: request.operation,
    validation: {
      valid: validation.valid,
      action: validation.action,
      reason: validation.reason
    },
    safety: {
      permanentCutoff: validation.metadata.permanentCutoff,
      syncWindow: validation.metadata.syncWindow
    },
    userOverride: userOverride || false,
    warnings: validation.warnings
  };

  console.log('🛡️ Sync Validation Log:', JSON.stringify(logEntry, null, 2));

  // In production, this would also write to a monitoring system or database
  if (!validation.valid && validation.action === 'deny') {
    console.warn('⚠️ SYNC OPERATION BLOCKED:', validation.reason);
  }

  if (validation.warnings.length > 0) {
    console.warn('⚠️ Sync validation warnings:', validation.warnings);
  }
}

/**
 * Get current 90-day rule status for monitoring
 */
export function get90DayRuleStatus(): {
  active: boolean;
  permanentCutoff: string;
  syncWindow: { startDate: string; endDate: string };
  protectedDataDays: number;
  syncWindowDays: number;
  nextCutoffUpdate: string;
} {
  const cutoff = getPermanentDataCutoff();
  const window = get90DayWindow();
  const today = new Date();
  const cutoffDate = new Date(cutoff);
  const windowStart = new Date(window.startDate);
  const windowEnd = new Date(window.endDate);
  
  const protectedDataDays = Math.floor((today.getTime() - cutoffDate.getTime()) / (1000 * 60 * 60 * 24));
  const syncWindowDays = Math.floor((windowEnd.getTime() - windowStart.getTime()) / (1000 * 60 * 60 * 24));
  
  // Next cutoff update is tomorrow (since it's calculated daily)
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const nextCutoffUpdate = tomorrow.toISOString().split('T')[0];

  return {
    active: true,
    permanentCutoff: cutoff,
    syncWindow: window,
    protectedDataDays,
    syncWindowDays,
    nextCutoffUpdate
  };
}

/**
 * Emergency override function (use with extreme caution)
 */
export function emergencyOverride(
  request: SyncOperationRequest,
  reason: string,
  operatorId: string
): ValidationResult {
  console.warn('🚨 EMERGENCY OVERRIDE ACTIVATED:', {
    request,
    reason,
    operatorId,
    timestamp: new Date().toISOString()
  });

  return {
    valid: true,
    action: 'allow',
    reason: `Emergency override: ${reason} (Operator: ${operatorId})`,
    warnings: [
      'EMERGENCY OVERRIDE ACTIVE',
      '90-day rule bypassed',
      'Manual validation required',
      'Permanent data may be at risk'
    ],
    metadata: {
      rule: '90-day-rule',
      timestamp: new Date().toISOString(),
      permanentCutoff: getPermanentDataCutoff(),
      syncWindow: get90DayWindow()
    }
  };
}

export default {
  validateSyncOperation,
  performSafetyCheck,
  logValidationResult,
  get90DayRuleStatus,
  emergencyOverride
};