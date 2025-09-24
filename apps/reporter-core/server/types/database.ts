/**
 * Database Type Definitions
 * Turkish Business Reporter System
 */

// Database connection types
export interface DatabaseConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  max: number;
  idleTimeoutMillis: number;
  connectionTimeoutMillis: number;
  ssl?: any;
}

// Query result types
export interface QueryResult<T = any> {
  rows: T[];
  rowCount: number;
  command: string;
  fields: any[];
}

export interface DatabaseMetrics {
  totalConnections: number;
  activeConnections: number;
  idleConnections: number;
  waitingCount: number;
  totalQueries: number;
  averageQueryTime: number;
  slowQueries: number;
}

// Migration types
export interface Migration {
  id: string;
  name: string;
  version: string;
  executedAt: Date;
  checksum: string;
}

export interface MigrationStatus {
  current: string;
  pending: Migration[];
  applied: Migration[];
}

// Database table schemas
export interface TableSchema {
  tableName: string;
  columns: ColumnDefinition[];
  indexes: IndexDefinition[];
  constraints: ConstraintDefinition[];
}

export interface ColumnDefinition {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue?: any;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  references?: {
    table: string;
    column: string;
  };
}

export interface IndexDefinition {
  name: string;
  columns: string[];
  unique: boolean;
  type: 'btree' | 'hash' | 'gin' | 'gist';
}

export interface ConstraintDefinition {
  name: string;
  type: 'primary_key' | 'foreign_key' | 'unique' | 'check';
  columns: string[];
  condition?: string;
}