/**
 * Common Type Definitions
 * Turkish Business Reporter System
 */

// Base response types
export interface BaseResponse {
  success: boolean;
  message: string;
  timestamp: string;
}

export interface SuccessResponse<T = any> extends BaseResponse {
  success: true;
  data: T;
}

export interface ErrorResponse extends BaseResponse {
  success: false;
  error: {
    code: string;
    details?: any;
  };
}

// Common field types
export type ID = string;
export type Timestamp = Date | string;
export type Currency = 'TRY' | 'USD' | 'EUR' | 'GBP';

// Turkish specific types
export type TurkishCity = 'İstanbul' | 'Ankara' | 'İzmir' | 'Bursa' | string;
export type TaxNumberType = 'VKN' | 'TCKN';

// Status enums
export enum ActiveStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  SUSPENDED = 'SUSPENDED'
}

export enum ProcessingStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED'
}

// Common utility types
export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;
export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;
export type Nullable<T> = T | null;
export type StringOrNumber = string | number;