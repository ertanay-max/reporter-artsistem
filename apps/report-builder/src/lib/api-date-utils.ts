/**
 * API Date Filtering Utilities
 * Provides standardized date filtering for all data endpoints
 */

import { DateFilterState } from '@/components/ui/multi-date-filter';

/**
 * Extract date range from filter state
 */
export function extractDateRange(filterState: DateFilterState | null) {
  if (!filterState || !filterState.dateRange) {
    return { startDate: null, endDate: null };
  }
  
  const { from, to } = filterState.dateRange;
  
  if (!from || !to) {
    return { startDate: null, endDate: null };
  }
  
  // Format dates as YYYY-MM-DD for PostgreSQL
  const startDate = from.toISOString().split('T')[0];
  const endDate = to.toISOString().split('T')[0];
  
  return { startDate, endDate };
}

/**
 * Build date filter SQL conditions
 * @param dateColumn - Name of the date column in the table
 * @param startDate - Start date in YYYY-MM-DD format
 * @param endDate - End date in YYYY-MM-DD format
 * @param paramOffset - Current parameter count for SQL placeholders
 * @returns Object with SQL conditions and updated parameter count
 */
export function buildDateFilterSQL(
  dateColumn: string,
  startDate: string | null,
  endDate: string | null,
  paramOffset: number = 0
) {
  const conditions: string[] = [];
  const params: string[] = [];
  let currentParam = paramOffset;
  
  if (startDate) {
    currentParam++;
    conditions.push(`${dateColumn} >= $${currentParam}`);
    params.push(startDate);
  }
  
  if (endDate) {
    currentParam++;
    conditions.push(`${dateColumn} <= $${currentParam}`);
    params.push(endDate);
  }
  
  return {
    conditions,
    params,
    nextParamIndex: currentParam
  };
}

/**
 * Parse date filter from URL search params
 */
export function parseDateFilterFromParams(searchParams: URLSearchParams): {
  startDate: string | null;
  endDate: string | null;
} {
  const startDate = searchParams.get('startDate');
  const endDate = searchParams.get('endDate');
  
  // Validate date formats (YYYY-MM-DD)
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  
  const validStartDate = startDate && dateRegex.test(startDate) ? startDate : null;
  const validEndDate = endDate && dateRegex.test(endDate) ? endDate : null;
  
  return {
    startDate: validStartDate,
    endDate: validEndDate
  };
}

/**
 * Format date filter for API request
 */
export function formatDateFilterForAPI(filterState: DateFilterState | null): URLSearchParams {
  const params = new URLSearchParams();
  
  if (!filterState || !filterState.dateRange) {
    return params;
  }
  
  const { startDate, endDate } = extractDateRange(filterState);
  
  if (startDate) {
    params.append('startDate', startDate);
  }
  
  if (endDate) {
    params.append('endDate', endDate);
  }
  
  return params;
}

/**
 * Validate date range
 */
export function validateDateRange(startDate: string, endDate: string): boolean {
  const start = new Date(startDate);
  const end = new Date(endDate);
  
  // Check if dates are valid
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return false;
  }
  
  // Check if start date is before or equal to end date
  return start <= end;
}

/**
 * Get default date range (current month)
 */
export function getDefaultDateRange(): {
  startDate: string;
  endDate: string;
} {
  const now = new Date();
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  
  return {
    startDate: firstDay.toISOString().split('T')[0],
    endDate: lastDay.toISOString().split('T')[0]
  };
}