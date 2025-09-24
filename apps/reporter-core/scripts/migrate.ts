#!/usr/bin/env tsx

/**
 * Database Migration System for Reporter Artsistem
 * Turkish Business Database Migration Management
 * 
 * Features:
 * - Version-controlled migrations
 * - Rollback functionality
 * - Turkish business compliance
 * - Safe deployment procedures
 */

import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
// Database configuration for migrations
function createDbConfig(usePgBouncer = false) {
  return {
    host: process.env.DB_HOST || 'localhost',
    port: usePgBouncer 
      ? parseInt(process.env.PGBOUNCER_PORT || '6432')
      : parseInt(process.env.DB_PORT || '5432'),
    user: process.env.DB_ADMIN_USER || 'artsistem_admin',
    password: process.env.DB_ADMIN_PASSWORD || '',
    database: process.env.DB_NAME || 'artsistem',
    ssl: false
  };
}

interface Migration {
  id: number;
  name: string;
  filename: string;
  sql: string;
  rollback_sql?: string;
  executed_at?: Date;
  checksum: string;
}

interface MigrationRecord {
  id: number;
  name: string;
  filename: string;
  checksum: string;
  executed_at: Date;
  execution_time_ms: number;
}

class MigrationManager {
  private pool: Pool;
  private migrationsDir: string;

  constructor() {
    // Load environment variables
    require('dotenv').config({ path: path.join(__dirname, '../../../.env') });
    
    // Use admin credentials for migrations
    const config = createDbConfig(false);
    config.user = process.env.DB_ADMIN_USER || 'artsistem_admin';
    config.password = process.env.DB_ADMIN_PASSWORD || 'admin_secure_2024';
    
    this.pool = new Pool(config);
    this.migrationsDir = path.join(__dirname, '../../../migrations');
  }

  /**
   * Initialize migration tracking table
   */
  async initializeMigrationTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        filename VARCHAR(255) NOT NULL,
        checksum VARCHAR(64) NOT NULL,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        execution_time_ms INTEGER NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );

      CREATE INDEX IF NOT EXISTS idx_schema_migrations_name ON schema_migrations(name);
      CREATE INDEX IF NOT EXISTS idx_schema_migrations_executed_at ON schema_migrations(executed_at);

      COMMENT ON TABLE schema_migrations IS 'Tracks database schema migrations for Turkish business system';
    `;

    try {
      await this.pool.query(sql);
      console.log('✅ Migration tracking table initialized');
    } catch (error) {
      console.error('❌ Failed to initialize migration table:', error);
      throw error;
    }
  }

  /**
   * Get list of executed migrations
   */
  async getExecutedMigrations(): Promise<MigrationRecord[]> {
    const result = await this.pool.query(
      'SELECT * FROM schema_migrations ORDER BY id ASC'
    );
    return result.rows;
  }

  /**
   * Load migration files from directory
   */
  loadMigrationFiles(): Migration[] {
    if (!fs.existsSync(this.migrationsDir)) {
      fs.mkdirSync(this.migrationsDir, { recursive: true });
      console.log(`📁 Created migrations directory: ${this.migrationsDir}`);
    }

    const files = fs.readdirSync(this.migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    const migrations: Migration[] = [];

    for (const file of files) {
      const filePath = path.join(this.migrationsDir, file);
      const content = fs.readFileSync(filePath, 'utf8');
      
      // Extract migration ID from filename (e.g., 001_create_tables.sql)
      const match = file.match(/^(\d+)_(.+)\.sql$/);
      if (!match) {
        console.warn(`⚠️ Skipping invalid migration filename: ${file}`);
        continue;
      }

      const id = parseInt(match[1], 10);
      const name = match[2].replace(/_/g, ' ');

      // Split content by rollback marker
      const parts = content.split('-- ROLLBACK');
      const sql = parts[0].trim();
      const rollback_sql = parts[1]?.trim();

      // Calculate checksum
      const checksum = require('crypto')
        .createHash('md5')
        .update(sql)
        .digest('hex');

      migrations.push({
        id,
        name,
        filename: file,
        sql,
        rollback_sql,
        checksum
      });
    }

    return migrations.sort((a, b) => a.id - b.id);
  }

  /**
   * Execute a single migration
   */
  async executeMigration(migration: Migration): Promise<void> {
    const startTime = Date.now();
    const client = await this.pool.connect();

    try {
      console.log(`🔄 Executing migration: ${migration.filename}`);
      
      await client.query('BEGIN');

      // Execute migration SQL
      await client.query(migration.sql);

      // Record migration execution
      await client.query(
        `INSERT INTO schema_migrations (name, filename, checksum, execution_time_ms)
         VALUES ($1, $2, $3, $4)`,
        [
          migration.name,
          migration.filename,
          migration.checksum,
          Date.now() - startTime
        ]
      );

      await client.query('COMMIT');
      
      console.log(`✅ Migration completed: ${migration.filename} (${Date.now() - startTime}ms)`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`❌ Migration failed: ${migration.filename}`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Rollback a single migration
   */
  async rollbackMigration(migration: Migration, executedMigration: MigrationRecord): Promise<void> {
    if (!migration.rollback_sql) {
      throw new Error(`No rollback script available for migration: ${migration.filename}`);
    }

    const startTime = Date.now();
    const client = await this.pool.connect();

    try {
      console.log(`🔄 Rolling back migration: ${migration.filename}`);
      
      await client.query('BEGIN');

      // Execute rollback SQL
      await client.query(migration.rollback_sql);

      // Remove migration record
      await client.query(
        'DELETE FROM schema_migrations WHERE name = $1',
        [executedMigration.name]
      );

      await client.query('COMMIT');
      
      console.log(`✅ Rollback completed: ${migration.filename} (${Date.now() - startTime}ms)`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`❌ Rollback failed: ${migration.filename}`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Run pending migrations
   */
  async migrate(): Promise<void> {
    console.log('🚀 Starting database migration...');
    
    await this.initializeMigrationTable();

    const availableMigrations = this.loadMigrationFiles();
    const executedMigrations = await this.getExecutedMigrations();
    
    console.log(`📊 Found ${availableMigrations.length} migration files`);
    console.log(`📊 ${executedMigrations.length} migrations already executed`);

    const executedNames = new Set(executedMigrations.map(m => m.name));
    const pendingMigrations = availableMigrations.filter(m => !executedNames.has(m.name));

    if (pendingMigrations.length === 0) {
      console.log('✅ No pending migrations to execute');
      return;
    }

    console.log(`🔄 Executing ${pendingMigrations.length} pending migrations...`);

    for (const migration of pendingMigrations) {
      await this.executeMigration(migration);
    }

    console.log('✅ All migrations completed successfully');
  }

  /**
   * Rollback last migration or specific migration
   */
  async rollback(migrationName?: string): Promise<void> {
    console.log('🔄 Starting migration rollback...');

    const availableMigrations = this.loadMigrationFiles();
    const executedMigrations = await this.getExecutedMigrations();

    if (executedMigrations.length === 0) {
      console.log('⚠️ No migrations to rollback');
      return;
    }

    let targetMigration: MigrationRecord;
    
    if (migrationName) {
      const found = executedMigrations.find(m => m.name === migrationName);
      if (!found) {
        throw new Error(`Migration not found: ${migrationName}`);
      }
      targetMigration = found;
    } else {
      // Rollback last migration
      targetMigration = executedMigrations[executedMigrations.length - 1];
    }

    const migrationFile = availableMigrations.find(m => m.name === targetMigration.name);
    if (!migrationFile) {
      throw new Error(`Migration file not found for: ${targetMigration.name}`);
    }

    await this.rollbackMigration(migrationFile, targetMigration);
    console.log('✅ Rollback completed successfully');
  }

  /**
   * Show migration status
   */
  async status(): Promise<void> {
    console.log('📊 Migration Status Report');
    console.log('========================');

    const availableMigrations = this.loadMigrationFiles();
    const executedMigrations = await this.getExecutedMigrations();
    const executedNames = new Set(executedMigrations.map(m => m.name));

    console.log(`\nAvailable migrations: ${availableMigrations.length}`);
    console.log(`Executed migrations: ${executedMigrations.length}`);
    console.log(`Pending migrations: ${availableMigrations.filter(m => !executedNames.has(m.name)).length}`);

    console.log('\n📋 Migration Details:');
    console.log('--------------------');

    for (const migration of availableMigrations) {
      const isExecuted = executedNames.has(migration.name);
      const status = isExecuted ? '✅ EXECUTED' : '⏳ PENDING';
      const executedInfo = isExecuted 
        ? ` (${executedMigrations.find(m => m.name === migration.name)?.executed_at})`
        : '';
      
      console.log(`${status} ${migration.filename}${executedInfo}`);
    }

    // Show database health
    try {
      const healthResult = await this.pool.query(`
        SELECT 
          schemaname,
          tablename,
          n_tup_ins as inserts,
          n_tup_upd as updates,
          n_tup_del as deletes
        FROM pg_stat_user_tables
        WHERE schemaname = 'public'
        ORDER BY tablename
      `);

      console.log('\n🏥 Database Health:');
      console.log('------------------');
      healthResult.rows.forEach(row => {
        console.log(`📊 ${row.tablename}: ${row.inserts} inserts, ${row.updates} updates, ${row.deletes} deletes`);
      });
    } catch (error) {
      console.warn('⚠️ Could not retrieve database health information');
    }
  }

  /**
   * Create a new migration file
   */
  createMigration(name: string): void {
    const migrationId = String(Date.now()).slice(-6); // Use timestamp-based ID
    const filename = `${migrationId}_${name.replace(/\s+/g, '_').toLowerCase()}.sql`;
    const filePath = path.join(this.migrationsDir, filename);

    const template = `-- Migration: ${name}
-- Created: ${new Date().toISOString()}
-- Turkish Business Reporter System

-- Forward migration
-- ==================

-- Add your migration SQL here
-- Example:
-- CREATE TABLE example_table (
--   id BIGSERIAL PRIMARY KEY,
--   name VARCHAR(255) NOT NULL,
--   created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
-- );

-- ROLLBACK
-- ========

-- Add your rollback SQL here
-- Example:
-- DROP TABLE IF EXISTS example_table;
`;

    fs.writeFileSync(filePath, template);
    console.log(`✅ Created migration file: ${filename}`);
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    await this.pool.end();
  }
}

// Main execution
async function main() {
  const migrationManager = new MigrationManager();

  try {
    const args = process.argv.slice(2);
    const command = args[0];

    switch (command) {
      case '--rollback':
        const migrationName = args[1];
        await migrationManager.rollback(migrationName);
        break;
      
      case '--status':
        await migrationManager.status();
        break;
      
      case '--create':
        const name = args.slice(1).join(' ');
        if (!name) {
          console.error('❌ Migration name is required');
          process.exit(1);
        }
        migrationManager.createMigration(name);
        break;
      
      default:
        await migrationManager.migrate();
        break;
    }
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await migrationManager.close();
  }
}

if (require.main === module) {
  main();
}

export { MigrationManager };