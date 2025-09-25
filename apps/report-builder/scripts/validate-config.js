#!/usr/bin/env node
/**
 * Configuration Validation Script
 * Prevents startup script errors by validating configuration before running
 * Reporter Artsistem - Development Environment
 */

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const RED = '\033[0;31m';
const GREEN = '\033[0;32m';
const YELLOW = '\033[1;33m';
const NC = '\033[0m'; // No Color

class ConfigValidator {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.checks = [];
  }

  error(message) {
    this.errors.push(message);
    console.log(`${RED}✗${NC} ${message}`);
  }

  warning(message) {
    this.warnings.push(message);
    console.log(`${YELLOW}⚠${NC} ${message}`);
  }

  success(message) {
    this.checks.push(message);
    console.log(`${GREEN}✓${NC} ${message}`);
  }

  async validateNodeVersion() {
    const currentVersion = process.version.slice(1); // Remove 'v' prefix
    const [major] = currentVersion.split('.').map(Number);
    
    if (major >= 20) {
      this.success(`Node.js ${currentVersion} (compatible)`);
    } else if (major >= 18) {
      this.warning(`Node.js ${currentVersion} detected. Version 20+ recommended for optimal compatibility`);
    } else {
      this.error(`Node.js ${currentVersion} is too old. Version 18+ required, 20+ recommended`);
    }
  }

  validateProjectStructure() {
    const requiredFiles = [
      'package.json',
      'next.config.ts',
      'tsconfig.json',
      'src/lib/database.ts',
      'src/app/api',
    ];

    const requiredDirectories = [
      'src/app/api/data',
      'src/app/veri-tablolari',
      'src/components/ui',
      'src/lib',
    ];

    let allValid = true;

    // Check required files
    requiredFiles.forEach(file => {
      if (fs.existsSync(file)) {
        this.success(`Required file: ${file}`);
      } else {
        this.error(`Missing required file: ${file}`);
        allValid = false;
      }
    });

    // Check required directories
    requiredDirectories.forEach(dir => {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
        this.success(`Required directory: ${dir}`);
      } else {
        this.error(`Missing required directory: ${dir}`);
        allValid = false;
      }
    });

    return allValid;
  }

  validatePackageJson() {
    try {
      const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
      
      // Check Next.js version
      if (pkg.dependencies?.next) {
        const nextVersion = pkg.dependencies.next.replace(/[\^~]/, '');
        this.success(`Next.js version: ${nextVersion}`);
      } else {
        this.error('Next.js not found in dependencies');
      }

      // Check for required scripts
      const requiredScripts = ['dev', 'build', 'start'];
      requiredScripts.forEach(script => {
        if (pkg.scripts?.[script]) {
          this.success(`Script available: ${script}`);
        } else {
          this.error(`Missing required script: ${script}`);
        }
      });

      // Check for security vulnerabilities in xlsx
      if (pkg.dependencies?.xlsx) {
        this.error('Vulnerable xlsx package detected. Use exceljs instead');
      } else if (pkg.dependencies?.exceljs) {
        this.success('Using secure exceljs package for Excel exports');
      }

      return true;
    } catch (error) {
      this.error(`Error reading package.json: ${error.message}`);
      return false;
    }
  }

  async validateDatabase() {
    const config = {
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5433'),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'artsistem',
      connectionTimeoutMillis: 5000,
    };

    try {
      const client = new Client(config);
      await client.connect();
      
      // Test basic query
      const result = await client.query('SELECT current_database(), current_user');
      const { current_database, current_user } = result.rows[0];
      
      this.success(`Database connection: ${current_user}@${config.host}:${config.port}/${current_database}`);
      
      // Check for required tables
      const tableResult = await client.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name IN ('raw_satislar', 'raw_alislar', 'raw_stoklar', 'raw_cariler', 'raw_envanter')
      `);
      
      const foundTables = tableResult.rows.map(row => row.table_name);
      const expectedTables = ['raw_satislar', 'raw_alislar', 'raw_stoklar', 'raw_cariler', 'raw_envanter'];
      
      expectedTables.forEach(table => {
        if (foundTables.includes(table)) {
          this.success(`Table exists: ${table}`);
        } else {
          this.warning(`Table not found: ${table} (may not be loaded yet)`);
        }
      });
      
      await client.end();
      return true;
    } catch (error) {
      this.error(`Database connection failed: ${error.message}`);
      this.warning('Ensure PostgreSQL is running and accessible');
      return false;
    }
  }

  validateEnvironment() {
    const envVars = [
      { name: 'NODE_ENV', default: 'development', required: false },
      { name: 'NEXT_PUBLIC_API_URL', default: 'http://localhost:3000', required: false },
      { name: 'DB_HOST', default: 'localhost', required: false },
      { name: 'DB_PORT', default: '5433', required: false },
      { name: 'DB_USER', default: 'postgres', required: false },
      { name: 'DB_NAME', default: 'artsistem', required: false },
    ];

    envVars.forEach(({ name, default: defaultValue, required }) => {
      const value = process.env[name];
      if (value) {
        this.success(`Environment variable: ${name}=${value}`);
      } else if (required) {
        this.error(`Missing required environment variable: ${name}`);
      } else {
        this.warning(`Environment variable ${name} not set, will default to: ${defaultValue}`);
      }
    });
  }

  async runAllValidations() {
    console.log('==========================================');
    console.log('Reporter Artsistem - Configuration Validation');
    console.log('==========================================\n');

    console.log(`${YELLOW}Validating Node.js version...${NC}`);
    await this.validateNodeVersion();

    console.log(`\n${YELLOW}Validating project structure...${NC}`);
    this.validateProjectStructure();

    console.log(`\n${YELLOW}Validating package.json...${NC}`);
    this.validatePackageJson();

    console.log(`\n${YELLOW}Validating environment variables...${NC}`);
    this.validateEnvironment();

    console.log(`\n${YELLOW}Validating database connection...${NC}`);
    await this.validateDatabase();

    // Summary
    console.log('\n==========================================');
    console.log('Validation Summary');
    console.log('==========================================');
    console.log(`${GREEN}Checks passed: ${this.checks.length}${NC}`);
    console.log(`${YELLOW}Warnings: ${this.warnings.length}${NC}`);
    console.log(`${RED}Errors: ${this.errors.length}${NC}`);

    if (this.errors.length > 0) {
      console.log('\nErrors must be resolved before starting the development server.');
      process.exit(1);
    } else if (this.warnings.length > 0) {
      console.log('\nWarnings detected but system should still function.');
      console.log('Consider addressing warnings for optimal performance.');
    } else {
      console.log('\nAll validations passed! System is ready to start.');
    }
  }
}

// Run validation if called directly
if (require.main === module) {
  const validator = new ConfigValidator();
  validator.runAllValidations().catch(error => {
    console.error(`${RED}Validation failed:${NC}`, error.message);
    process.exit(1);
  });
}

module.exports = ConfigValidator;