/**
 * API Validation Utilities
 * Turkish Business Reporter - Input validation for API endpoints
 */

import { SalesQueryParams, PurchasesQueryParams } from '../src/lib/types';

interface ValidationResult<T> {
  isValid: boolean;
  data?: T;
  errors?: string[];
}

// Constants for validation
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 1000;
const MIN_PAGE_SIZE = 10;

/**
 * Validate sales query parameters
 */
export function validateSalesParams(rawParams: Partial<SalesQueryParams>): ValidationResult<SalesQueryParams> {
  const errors: string[] = [];
  
  // Validate page
  const page = Number(rawParams.page) || 1;
  if (page < 1) {
    errors.push('Page must be greater than 0');
  }
  
  // Validate limit
  const limit = Number(rawParams.limit) || DEFAULT_PAGE_SIZE;
  if (limit < MIN_PAGE_SIZE || limit > MAX_PAGE_SIZE) {
    errors.push(`Limit must be between ${MIN_PAGE_SIZE} and ${MAX_PAGE_SIZE}`);
  }
  
  // Validate date format if provided
  if (rawParams.beginDate && !isValidDate(rawParams.beginDate)) {
    errors.push('Invalid beginDate format. Use YYYY-MM-DD');
  }
  
  if (rawParams.endDate && !isValidDate(rawParams.endDate)) {
    errors.push('Invalid endDate format. Use YYYY-MM-DD');
  }
  
  // Validate currency type
  if (rawParams.doviz && !['USD', 'TL', 'EUR'].includes(rawParams.doviz)) {
    errors.push('Invalid currency type. Use USD, TL, or EUR');
  }
  
  const data: SalesQueryParams = {
    page,
    limit,
    beginDate: rawParams.beginDate,
    endDate: rawParams.endDate,
    cari_kodu: rawParams.cari_kodu,
    stok_kodu: rawParams.stok_kodu,
    marka: rawParams.marka,
    doviz: rawParams.doviz as 'USD' | 'TL' | 'EUR',
    sync: Boolean(rawParams.sync),
    cache: rawParams.cache !== false
  };
  
  return {
    isValid: errors.length === 0,
    data: errors.length === 0 ? data : undefined,
    errors: errors.length > 0 ? errors : undefined
  };
}

/**
 * Validate purchases query parameters
 */
export function validatePurchasesParams(rawParams: Partial<PurchasesQueryParams>): ValidationResult<PurchasesQueryParams> {
  const errors: string[] = [];
  
  // Validate page
  const page = Number(rawParams.page) || 1;
  if (page < 1) {
    errors.push('Page must be greater than 0');
  }
  
  // Validate limit
  const limit = Number(rawParams.limit) || DEFAULT_PAGE_SIZE;
  if (limit < MIN_PAGE_SIZE || limit > MAX_PAGE_SIZE) {
    errors.push(`Limit must be between ${MIN_PAGE_SIZE} and ${MAX_PAGE_SIZE}`);
  }
  
  // Validate date format if provided
  if (rawParams.beginDate && !isValidDate(rawParams.beginDate)) {
    errors.push('Invalid beginDate format. Use YYYY-MM-DD');
  }
  
  if (rawParams.endDate && !isValidDate(rawParams.endDate)) {
    errors.push('Invalid endDate format. Use YYYY-MM-DD');
  }
  
  // Validate currency type
  if (rawParams.al_doviz && !['USD', 'TL', 'EUR'].includes(rawParams.al_doviz)) {
    errors.push('Invalid currency type. Use USD, TL, or EUR');
  }
  
  const data: PurchasesQueryParams = {
    page,
    limit,
    beginDate: rawParams.beginDate,
    endDate: rawParams.endDate,
    cari_kod: rawParams.cari_kod,
    cari_adi: rawParams.cari_adi,
    stok_kod: rawParams.stok_kod,
    stok_adi: rawParams.stok_adi,
    al_doviz: rawParams.al_doviz as 'USD' | 'TL' | 'EUR',
    sync: Boolean(rawParams.sync),
    cache: rawParams.cache !== false
  };
  
  return {
    isValid: errors.length === 0,
    data: errors.length === 0 ? data : undefined,
    errors: errors.length > 0 ? errors : undefined
  };
}

/**
 * Build WHERE conditions for SQL queries
 */
export function buildWhereConditions(params: SalesQueryParams | PurchasesQueryParams): {
  conditions: string[];
  params: any[];
  paramIndex: number;
} {
  const conditions: string[] = [];
  const sqlParams: any[] = [];
  let paramIndex = 1;
  
  // Date range filtering
  if (params.beginDate) {
    conditions.push(`tarih >= $${paramIndex}`);
    sqlParams.push(params.beginDate);
    paramIndex++;
  }
  
  if (params.endDate) {
    conditions.push(`tarih <= $${paramIndex}`);
    sqlParams.push(params.endDate);
    paramIndex++;
  }
  
  // Common filters for both sales and purchases
  if ('cari_kodu' in params && params.cari_kodu) {
    conditions.push(`cari_kodu ILIKE $${paramIndex}`);
    sqlParams.push(`%${params.cari_kodu}%`);
    paramIndex++;
  }
  
  if ('cari_kod' in params && params.cari_kod) {
    conditions.push(`cari_kod ILIKE $${paramIndex}`);
    sqlParams.push(`%${params.cari_kod}%`);
    paramIndex++;
  }
  
  if ('stok_kodu' in params && params.stok_kodu) {
    conditions.push(`stok_kodu ILIKE $${paramIndex}`);
    sqlParams.push(`%${params.stok_kodu}%`);
    paramIndex++;
  }
  
  if ('stok_kod' in params && params.stok_kod) {
    conditions.push(`stok_kod ILIKE $${paramIndex}`);
    sqlParams.push(`%${params.stok_kod}%`);
    paramIndex++;
  }
  
  // Sales-specific filters
  if ('marka' in params && params.marka) {
    conditions.push(`marka ILIKE $${paramIndex}`);
    sqlParams.push(`%${params.marka}%`);
    paramIndex++;
  }
  
  if ('doviz' in params && params.doviz && params.doviz !== 'all') {
    conditions.push(`doviz = $${paramIndex}`);
    sqlParams.push(params.doviz);
    paramIndex++;
  }
  
  // Purchases-specific filters
  if ('cari_adi' in params && params.cari_adi) {
    conditions.push(`cari_adi ILIKE $${paramIndex}`);
    sqlParams.push(`%${params.cari_adi}%`);
    paramIndex++;
  }
  
  if ('stok_adi' in params && params.stok_adi) {
    conditions.push(`stok_adi ILIKE $${paramIndex}`);
    sqlParams.push(`%${params.stok_adi}%`);
    paramIndex++;
  }
  
  if ('al_doviz' in params && params.al_doviz && params.al_doviz !== 'all') {
    conditions.push(`al_doviz = $${paramIndex}`);
    sqlParams.push(params.al_doviz);
    paramIndex++;
  }
  
  // Filter out inactive records
  conditions.push('is_active = true');
  
  return {
    conditions,
    params: sqlParams,
    paramIndex
  };
}

/**
 * Helper function to validate date strings
 */
function isValidDate(dateString: string): boolean {
  const regex = /^\d{4}-\d{2}-\d{2}$/;
  if (!regex.test(dateString)) {
    return false;
  }
  
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}