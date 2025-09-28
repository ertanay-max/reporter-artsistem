/**
 * Sync Boundaries Configuration - 90-Day Rule Implementation
 * Manages permanent vs regular data sync boundaries for Reporter Artsistem
 * 
 * CRITICAL: Implements 90-Day Rule for dynamic boundary calculation
 * - Permanent data: Data older than 90 days becomes untouchable (permanent)
 * - Regular sync: Only syncs last 90 days of satislar/alislar data
 * - Regular tables: stoklar, cariler, envanter (no date boundaries, full refresh)
 * - Dynamic cutoff: today - 90 days = permanent data boundary
 */

export interface SyncBoundaryConfig {
  // 90-Day Rule Configuration
  dynamicBoundaryDays: number;         // Number of days for dynamic boundary (90)
  
  // Table classifications
  permanentTables: string[];           // Tables with 90-day boundary (satislar, alislar)
  regularTables: string[];             // Tables with regular full sync
  
  // Minimum date boundaries (safety limits)
  minimumSyncDate: string;             // Earliest date to sync (safety limit)
  
  // Deprecated fields (kept for backward compatibility)
  permanentDataCutoffDate?: string;     // Deprecated: use getPermanentDataCutoff()
  ongoingSyncStartDate?: string;        // Deprecated: use getRegularSyncStartDate()
  permanentDataEndQuarter?: {
    year: number;
    quarter: number;
  };
  ongoingSyncStartQuarter?: {
    year: number;
    quarter: number;
  };
}

export interface QuarterInfo {
  year: number;
  quarter: number;
  beginDate: string;
  endDate: string;
  isPermanent: boolean;
  isOngoing: boolean;
  isCurrentQuarter: boolean;
}

/**
 * Default sync boundary configuration - 90-Day Rule
 */
export const DEFAULT_SYNC_BOUNDARIES: SyncBoundaryConfig = {
  // 90-Day Rule: Data older than 90 days becomes permanent
  dynamicBoundaryDays: 90,
  
  // Tables with 90-day boundary (only sync last 90 days)
  permanentTables: ['satislar', 'alislar'],
  
  // Tables with regular full sync (no boundaries)
  regularTables: ['stoklar', 'cariler', 'envanter'],
  
  // Safety limit: Never sync data older than this date
  minimumSyncDate: '2020-01-01',
  
  // Deprecated fields for backward compatibility
  permanentDataCutoffDate: '2025-03-31', // Will be calculated dynamically
  ongoingSyncStartDate: '2025-04-01',     // Will be calculated dynamically
  permanentDataEndQuarter: {
    year: 2025,
    quarter: 1
  },
  ongoingSyncStartQuarter: {
    year: 2025,
    quarter: 2
  }
};

/**
 * 90-Day Boundary Calculation Functions
 * Core rule: Data older than 90 days becomes permanent (untouchable)
 */

/**
 * Get the permanent data cutoff date (today - 90 days)
 * Data older than this date should not be touched during regular sync
 */
export function getPermanentDataCutoff(): string {
  const today = new Date();
  const cutoff = new Date(today);
  cutoff.setDate(today.getDate() - 90);
  return cutoff.toISOString().split('T')[0]; // YYYY-MM-DD
}

/**
 * Get the regular sync start date (same as permanent cutoff)
 * Regular sync processes data from this date onwards
 */
export function getRegularSyncStartDate(): string {
  return getPermanentDataCutoff();
}

/**
 * Get 90-day window for sync operations
 */
export function get90DayWindow(): { startDate: string; endDate: string } {
  const endDate = new Date().toISOString().split('T')[0]; // Today
  const startDate = getRegularSyncStartDate(); // 90 days ago
  return { startDate, endDate };
}

/**
 * Check if a date is within the 90-day regular sync window
 */
export function isWithin90DayWindow(date: string): boolean {
  const targetDate = new Date(date);
  const cutoffDate = new Date(getPermanentDataCutoff());
  const today = new Date();
  
  return targetDate >= cutoffDate && targetDate <= today;
}

/**
 * Check if a date is permanent (older than 90 days)
 */
export function isPermanentDate(date: string): boolean {
  const targetDate = new Date(date);
  const cutoffDate = new Date(getPermanentDataCutoff());
  
  return targetDate < cutoffDate;
}

/**
 * Validate date boundary before sync operations
 */
export function validateSyncBoundary(date: string, tableName: string): {
  valid: boolean;
  reason?: string;
  action: 'sync' | 'skip' | 'error';
} {
  // Regular tables have no date boundaries
  if (['stoklar', 'cariler', 'envanter'].includes(tableName)) {
    return { valid: true, action: 'sync' };
  }
  
  // For permanent tables (satislar, alislar), check 90-day rule
  if (['satislar', 'alislar'].includes(tableName)) {
    if (isPermanentDate(date)) {
      return {
        valid: false,
        reason: `Date ${date} is older than 90 days and considered permanent data for ${tableName}`,
        action: 'skip'
      };
    }
    
    if (isWithin90DayWindow(date)) {
      return { valid: true, action: 'sync' };
    }
    
    return {
      valid: false,
      reason: `Date ${date} is outside the 90-day sync window for ${tableName}`,
      action: 'skip'
    };
  }
  
  return {
    valid: false,
    reason: `Unknown table: ${tableName}`,
    action: 'error'
  };
}

/**
 * Sync Boundaries Manager - Updated for 90-Day Rule
 * Provides boundary-aware utilities for sync operations
 */
export class SyncBoundariesManager {
  private config: SyncBoundaryConfig;

  constructor(config: SyncBoundaryConfig = DEFAULT_SYNC_BOUNDARIES) {
    this.config = config;
    console.log('🗓️ SyncBoundariesManager initialized with 90-day rule:', {
      dynamicBoundaryDays: this.config.dynamicBoundaryDays,
      currentCutoff: this.getPermanentDataCutoff(),
      regularSyncStart: this.getRegularSyncStartDate()
    });
  }

  /**
   * Get permanent data cutoff date (90 days ago)
   */
  getPermanentDataCutoff(): string {
    return getPermanentDataCutoff();
  }

  /**
   * Get regular sync start date (same as permanent cutoff)
   */
  getRegularSyncStartDate(): string {
    return getRegularSyncStartDate();
  }

  /**
   * Get 90-day sync window
   */
  get90DayWindow(): { startDate: string; endDate: string } {
    return get90DayWindow();
  }

  /**
   * Check if a table has 90-day boundaries (satislar, alislar)
   */
  isPermanentTable(tableName: string): boolean {
    return this.config.permanentTables.includes(tableName);
  }

  /**
   * Check if a table is a regular table (no boundaries)
   */
  isRegularTable(tableName: string): boolean {
    return this.config.regularTables.includes(tableName);
  }

  /**
   * Check if a date should be synced for a table (90-day rule)
   */
  shouldSyncDate(date: string, tableName: string): boolean {
    if (this.isRegularTable(tableName)) {
      return true; // Regular tables sync all data
    }
    
    if (this.isPermanentTable(tableName)) {
      return isWithin90DayWindow(date); // Only sync last 90 days
    }
    
    return false; // Unknown table
  }

  /**
   * Validate sync boundary for a date and table
   */
  validateSyncBoundary(date: string, tableName: string) {
    return validateSyncBoundary(date, tableName);
  }

  /**
   * Check if a quarter is in the permanent data range (DEPRECATED - use date-based checks)
   * @deprecated Use shouldSyncDate() with specific dates instead
   */
  isPermanentQuarter(year: number, quarter: number): boolean {
    console.warn('⚠️ isPermanentQuarter is deprecated. Use date-based 90-day checks instead.');
    
    // For backward compatibility, check if quarter end date is permanent
    const quarterEndDate = this.getQuarterDateRange(year, quarter).endDate;
    return isPermanentDate(quarterEndDate);
  }

  /**
   * Check if a quarter is in the ongoing sync range (DEPRECATED - use date-based checks)
   * @deprecated Use shouldSyncDate() with specific dates instead
   */
  isOngoingQuarter(year: number, quarter: number): boolean {
    console.warn('⚠️ isOngoingQuarter is deprecated. Use date-based 90-day checks instead.');
    
    // For backward compatibility, check if quarter has any dates in 90-day window
    const { beginDate, endDate } = this.getQuarterDateRange(year, quarter);
    return isWithin90DayWindow(beginDate) || isWithin90DayWindow(endDate);
  }

  /**
   * Check if a quarter should be synced for a specific table (90-day rule)
   */
  shouldSyncQuarter(year: number, quarter: number, tableName: string): boolean {
    // Regular tables are always synced (no quarter boundaries)
    if (this.isRegularTable(tableName)) {
      return true;
    }

    // For permanent tables, check if quarter has any dates within 90-day window
    if (this.isPermanentTable(tableName)) {
      const { beginDate, endDate } = this.getQuarterDateRange(year, quarter);
      
      // Check if any part of the quarter is within 90-day window
      const window = this.get90DayWindow();
      const quarterStart = new Date(beginDate);
      const quarterEnd = new Date(endDate);
      const windowStart = new Date(window.startDate);
      const windowEnd = new Date(window.endDate);
      
      // Quarter overlaps with 90-day window if:
      // Quarter start <= window end AND quarter end >= window start
      return quarterStart <= windowEnd && quarterEnd >= windowStart;
    }

    // Unknown table - default to no sync
    return false;
  }

  /**
   * Get current quarter information
   */
  getCurrentQuarter(): QuarterInfo {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1; // JavaScript months are 0-based
    
    const quarter = Math.ceil(month / 3);
    
    return this.getQuarterInfo(year, quarter);
  }

  /**
   * Get quarter information with boundary classification
   */
  getQuarterInfo(year: number, quarter: number): QuarterInfo {
    const { beginDate, endDate } = this.getQuarterDateRange(year, quarter);
    const current = this.getCurrentQuarter();
    
    return {
      year,
      quarter,
      beginDate,
      endDate,
      isPermanent: this.isPermanentQuarter(year, quarter),
      isOngoing: this.isOngoingQuarter(year, quarter),
      isCurrentQuarter: year === current.year && quarter === current.quarter
    };
  }

  /**
   * Get date range for a quarter
   */
  getQuarterDateRange(year: number, quarter: number): { beginDate: string; endDate: string } {
    const quarterStartMonth = (quarter - 1) * 3 + 1;
    const quarterEndMonth = quarter * 3;
    
    // Last day of the quarter
    const lastDay = new Date(year, quarterEndMonth, 0).getDate();
    
    const beginDate = `${year}-${quarterStartMonth.toString().padStart(2, '0')}-01`;
    const endDate = `${year}-${quarterEndMonth.toString().padStart(2, '0')}-${lastDay.toString().padStart(2, '0')}`;
    
    return { beginDate, endDate };
  }

  /**
   * Generate quarters for ongoing sync (2025 Q2+)
   */
  generateOngoingQuarters(endYear?: number): QuarterInfo[] {
    const { year: startYear, quarter: startQuarter } = this.config.ongoingSyncStartQuarter;
    const currentYear = endYear || new Date().getFullYear();
    
    const quarters: QuarterInfo[] = [];
    
    for (let year = startYear; year <= currentYear; year++) {
      const firstQuarter = year === startYear ? startQuarter : 1;
      const lastQuarter = 4;
      
      for (let quarter = firstQuarter; quarter <= lastQuarter; quarter++) {
        quarters.push(this.getQuarterInfo(year, quarter));
      }
    }
    
    return quarters;
  }

  /**
   * Generate quarters for permanent data (2007-2025 Q1)
   */
  generatePermanentQuarters(): QuarterInfo[] {
    const { year: endYear, quarter: endQuarter } = this.config.permanentDataEndQuarter;
    
    const quarters: QuarterInfo[] = [];
    
    for (let year = 2007; year <= endYear; year++) {
      const lastQuarter = year === endYear ? endQuarter : 4;
      
      for (let quarter = 1; quarter <= lastQuarter; quarter++) {
        quarters.push(this.getQuarterInfo(year, quarter));
      }
    }
    
    return quarters;
  }

  /**
   * Filter quarters based on table and sync type
   */
  filterQuartersForTable(quarters: QuarterInfo[], tableName: string): QuarterInfo[] {
    // Regular tables don't use quarters (full refresh)
    if (this.isRegularTable(tableName)) {
      return [];
    }

    // Permanent tables only use ongoing quarters
    if (this.isPermanentTable(tableName)) {
      return quarters.filter(q => q.isOngoing);
    }

    // Unknown table - default to ongoing quarters
    return quarters.filter(q => q.isOngoing);
  }

  /**
   * Get total ongoing quarters for progress calculation
   */
  getTotalOngoingQuarters(tables: string[], endYear?: number): number {
    const ongoingQuarters = this.generateOngoingQuarters(endYear);
    const validTables = tables.filter(table => this.isPermanentTable(table));
    
    return ongoingQuarters.length * validTables.length;
  }

  /**
   * Check if permanent data is complete for a table
   */
  isPermanentDataComplete(tableName: string): boolean {
    // Regular tables don't have permanent data
    if (this.isRegularTable(tableName)) {
      return true;
    }

    // For permanent tables, check if permanent data download is complete
    // This would typically check database status or a flag
    // For now, assume it's complete if permanent data download script has run
    return this.isPermanentTable(tableName);
  }

  /**
   * Get sync boundaries configuration with dynamic 90-day values
   */
  getConfig(): SyncBoundaryConfig {
    const dynamicConfig = { ...this.config };
    
    // Update deprecated fields with current 90-day calculations
    dynamicConfig.permanentDataCutoffDate = this.getPermanentDataCutoff();
    dynamicConfig.ongoingSyncStartDate = this.getRegularSyncStartDate();
    
    return dynamicConfig;
  }

  /**
   * Update sync boundaries configuration
   */
  updateConfig(updates: Partial<SyncBoundaryConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get 90-day boundary status for monitoring
   */
  getBoundaryStatus(): {
    permanentDataCutoff: string;
    regularSyncStart: string;
    currentDate: string;
    dynamicBoundaryDays: number;
    permanentTablesCount: number;
    regularTablesCount: number;
    syncWindow: { startDate: string; endDate: string };
    totalDaysInWindow: number;
  } {
    const currentDate = new Date().toISOString().split('T')[0];
    const window = this.get90DayWindow();
    const windowStart = new Date(window.startDate);
    const windowEnd = new Date(window.endDate);
    const totalDays = Math.ceil((windowEnd.getTime() - windowStart.getTime()) / (1000 * 60 * 60 * 24));
    
    return {
      permanentDataCutoff: this.getPermanentDataCutoff(),
      regularSyncStart: this.getRegularSyncStartDate(),
      currentDate,
      dynamicBoundaryDays: this.config.dynamicBoundaryDays,
      permanentTablesCount: this.config.permanentTables.length,
      regularTablesCount: this.config.regularTables.length,
      syncWindow: window,
      totalDaysInWindow: totalDays
    };
  }

  /**
   * Validate quarter for sync operation using 90-day rule
   */
  validateQuarterForSync(
    year: number, 
    quarter: number, 
    tableName: string
  ): {
    valid: boolean;
    reason?: string;
    action: 'sync' | 'skip' | 'error';
  } {
    // Validate quarter range
    if (quarter < 1 || quarter > 4) {
      return {
        valid: false,
        reason: `Invalid quarter: ${quarter}. Must be 1-4.`,
        action: 'error'
      };
    }

    // Regular tables are always valid (no quarter boundaries)
    if (this.isRegularTable(tableName)) {
      return {
        valid: true,
        action: 'sync'
      };
    }

    // For permanent tables, check 90-day rule
    if (this.isPermanentTable(tableName)) {
      if (this.shouldSyncQuarter(year, quarter, tableName)) {
        return {
          valid: true,
          action: 'sync'
        };
      }
      
      const { beginDate, endDate } = this.getQuarterDateRange(year, quarter);
      const cutoff = this.getPermanentDataCutoff();
      
      // Check if entire quarter is before cutoff (permanent)
      if (endDate < cutoff) {
        return {
          valid: false,
          reason: `Quarter ${year} Q${quarter} (${beginDate} to ${endDate}) is older than 90 days (cutoff: ${cutoff}) and considered permanent data for ${tableName}.`,
          action: 'skip'
        };
      }
      
      return {
        valid: false,
        reason: `Quarter ${year} Q${quarter} is outside the 90-day sync window for ${tableName}.`,
        action: 'skip'
      };
    }

    // Unknown table
    return {
      valid: false,
      reason: `Unknown table: ${tableName}`,
      action: 'error'
    };
  }
}

// Global sync boundaries manager instance
export const syncBoundariesManager = new SyncBoundariesManager();

// Helper functions for backward compatibility
export const isPermanentTable = (tableName: string): boolean => 
  syncBoundariesManager.isPermanentTable(tableName);

export const isRegularTable = (tableName: string): boolean => 
  syncBoundariesManager.isRegularTable(tableName);

export const isPermanentQuarter = (year: number, quarter: number): boolean => 
  syncBoundariesManager.isPermanentQuarter(year, quarter);

export const isOngoingQuarter = (year: number, quarter: number): boolean => 
  syncBoundariesManager.isOngoingQuarter(year, quarter);

export const shouldSyncQuarter = (year: number, quarter: number, tableName: string): boolean => 
  syncBoundariesManager.shouldSyncQuarter(year, quarter, tableName);

// New 90-day rule helper functions
export { 
  getPermanentDataCutoff, 
  getRegularSyncStartDate, 
  get90DayWindow, 
  isWithin90DayWindow, 
  isPermanentDate, 
  validateSyncBoundary 
};

export const getCurrentQuarter = (): QuarterInfo => 
  syncBoundariesManager.getCurrentQuarter();

export const getQuarterInfo = (year: number, quarter: number): QuarterInfo => 
  syncBoundariesManager.getQuarterInfo(year, quarter);

export const generateOngoingQuarters = (endYear?: number): QuarterInfo[] => 
  syncBoundariesManager.generateOngoingQuarters(endYear);

export const getTotalOngoingQuarters = (tables: string[], endYear?: number): number => 
  syncBoundariesManager.getTotalOngoingQuarters(tables, endYear);

export const validateQuarterForSync = (year: number, quarter: number, tableName: string) => 
  syncBoundariesManager.validateQuarterForSync(year, quarter, tableName);

export default syncBoundariesManager;

/**
 * Enhanced helper for getting begin date with 90-day rule
 * Replaces the old 3-month calculation
 */
export function getBeginDateFor90DaySync(): string {
  const window = get90DayWindow();
  const [year, month, day] = window.startDate.split('-');
  return `${day}.${month}.${year}`; // Convert to Turkish format DD.MM.YYYY
}

/**
 * Check if sync should use 90-day window instead of custom date
 */
export function shouldUse90DayWindow(tableName: string, requestedDate?: string): {
  use90Day: boolean;
  suggestedDate?: string;
  reason: string;
} {
  if (!['satislar', 'alislar'].includes(tableName)) {
    return {
      use90Day: false,
      reason: `Table ${tableName} is not subject to 90-day rule`
    };
  }
  
  if (!requestedDate) {
    const suggested = getBeginDateFor90DaySync();
    return {
      use90Day: true,
      suggestedDate: suggested,
      reason: 'No date provided, using 90-day window for permanent table'
    };
  }
  
  // Parse Turkish date format DD.MM.YYYY to YYYY-MM-DD
  const dateParts = requestedDate.split('.');
  if (dateParts.length === 3) {
    const isoDate = `${dateParts[2]}-${dateParts[1].padStart(2, '0')}-${dateParts[0].padStart(2, '0')}`;
    
    if (isPermanentDate(isoDate)) {
      const suggested = getBeginDateFor90DaySync();
      return {
        use90Day: true,
        suggestedDate: suggested,
        reason: `Requested date ${requestedDate} is older than 90 days, using 90-day window instead`
      };
    }
  }
  
  return {
    use90Day: false,
    reason: 'Requested date is within 90-day window'
  };
}