/**
 * Backend API Specialist Agent
 * Handles server logic, API development, and database integration
 */

import { BaseAgent, AgentRole, AgentCapabilities, AgentTask, AgentMessage, MessageType, TaskPriority } from '../core/agent-orchestrator';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface APIEndpoint {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  path: string;
  handler: string;
  middleware?: string[];
  validation?: any;
  documentation?: string;
}

interface DatabaseQuery {
  name: string;
  query: string;
  params?: string[];
  returns: string;
}

interface ServerConfiguration {
  port: number;
  cors: boolean;
  rateLimit?: {
    windowMs: number;
    max: number;
  };
  authentication?: {
    type: 'jwt' | 'session' | 'api-key';
    config: any;
  };
}

export class BackendAgent extends BaseAgent {
  private serverConfig: ServerConfiguration;
  private apiEndpoints: Map<string, APIEndpoint>;
  private databaseQueries: Map<string, DatabaseQuery>;
  private projectRoot: string;

  constructor() {
    const capabilities: AgentCapabilities = {
      role: AgentRole.BACKEND,
      name: 'Backend API Specialist',
      description: 'Handles server logic, API development, and database integration',
      capabilities: [
        'API endpoint creation',
        'Database integration',
        'Authentication & security',
        'Performance optimization',
        'Turkish business logic implementation',
        'Error handling and logging'
      ],
      supportedMessageTypes: [
        MessageType.TASK_ASSIGNMENT,
        MessageType.RESOURCE_REQUEST,
        MessageType.COORDINATION_SYNC,
        MessageType.ERROR_NOTIFICATION
      ],
      maxConcurrentTasks: 3,
      specializations: ['express', 'typescript', 'postgresql', 'api-design']
    };

    super(AgentRole.BACKEND, capabilities);
    
    this.projectRoot = process.cwd();
    this.serverConfig = this.loadServerConfig();
    this.apiEndpoints = new Map();
    this.databaseQueries = new Map();
    this.loadExistingEndpoints();
  }

  private loadServerConfig(): ServerConfiguration {
    return {
      port: 3001,
      cors: true,
      rateLimit: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        max: 100
      },
      authentication: {
        type: 'jwt',
        config: {
          secret: process.env.JWT_SECRET || 'development-secret',
          expiresIn: '24h'
        }
      }
    };
  }

  private loadExistingEndpoints(): void {
    // Load existing API endpoints from reporter-core
    const endpoints = [
      { method: 'GET', path: '/api/stoklar', handler: 'getStoklar' },
      { method: 'GET', path: '/api/cariler', handler: 'getCariler' },
      { method: 'GET', path: '/api/alislar', handler: 'getAlislar' },
      { method: 'GET', path: '/api/satislar', handler: 'getSatislar' },
      { method: 'GET', path: '/api/envanter', handler: 'getEnvanter' }
    ];

    endpoints.forEach(ep => {
      this.apiEndpoints.set(`${ep.method}:${ep.path}`, {
        ...ep,
        method: ep.method as APIEndpoint['method'],
        middleware: ['authenticate', 'validateRequest'],
        documentation: `Turkish business ${ep.path.split('/').pop()} endpoint`
      });
    });
  }

  public async processTask(task: AgentTask): Promise<any> {
    switch (task.name) {
      case 'create_api_endpoint':
        return this.createAPIEndpoint(task.description);
      
      case 'implement_business_logic':
        return this.implementBusinessLogic(task.description);
      
      case 'optimize_database_query':
        return this.optimizeDatabaseQuery(task.description);
      
      case 'add_authentication':
        return this.addAuthentication(task.description);
      
      case 'implement_validation':
        return this.implementValidation(task.description);
      
      case 'setup_error_handling':
        return this.setupErrorHandling(task.description);
      
      case 'run_tests':
        return this.runTests(task.description);
      
      default:
        throw new Error(`Unknown task: ${task.name}`);
    }
  }

  public async handleMessage(message: AgentMessage): Promise<void> {
    switch (message.type) {
      case MessageType.TASK_ASSIGNMENT:
        await this.handleTaskAssignment(message);
        break;
      
      case MessageType.RESOURCE_REQUEST:
        await this.handleResourceRequest(message);
        break;
      
      case MessageType.COORDINATION_SYNC:
        await this.handleCoordinationSync(message);
        break;
      
      case MessageType.ERROR_NOTIFICATION:
        await this.handleErrorNotification(message);
        break;
      
      default:
        console.warn(`Unhandled message type: ${message.type}`);
    }
  }

  public validateTask(task: AgentTask): boolean {
    const validTasks = [
      'create_api_endpoint',
      'implement_business_logic',
      'optimize_database_query',
      'add_authentication',
      'implement_validation',
      'setup_error_handling',
      'run_tests'
    ];
    
    return validTasks.includes(task.name);
  }

  private async createAPIEndpoint(config: any): Promise<any> {
    const endpoint: APIEndpoint = {
      method: config.method || 'GET',
      path: config.path,
      handler: config.handler,
      middleware: config.middleware || ['authenticate'],
      validation: config.validation,
      documentation: config.documentation
    };

    // Generate TypeScript code for the endpoint
    const code = this.generateEndpointCode(endpoint);
    
    // Determine file path
    const routeFile = path.join(
      this.projectRoot,
      'apps/reporter-core/server/routes',
      `${endpoint.path.split('/').pop()}.route.ts`
    );

    // Write the route file
    fs.writeFileSync(routeFile, code);

    // Update router index
    await this.updateRouterIndex(endpoint);

    // Store endpoint reference
    this.apiEndpoints.set(`${endpoint.method}:${endpoint.path}`, endpoint);

    return {
      success: true,
      endpoint: endpoint,
      file: routeFile
    };
  }

  private generateEndpointCode(endpoint: APIEndpoint): string {
    return `/**
 * ${endpoint.documentation || endpoint.path + ' endpoint'}
 * Auto-generated by Backend Agent
 */

import { Request, Response, NextFunction } from 'express';
import { query } from '../../lib/db';
import { AppError } from '../../utils/errors';
import { validate } from '../../middleware/validation';

export const ${endpoint.handler} = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    // Turkish business logic implementation
    const { page = 1, limit = 10, ...filters } = req.query;
    
    // Build query with Turkish business rules
    let queryStr = \`SELECT * FROM ${endpoint.path.split('/').pop()}\`;
    const queryParams: any[] = [];
    
    // Add filters if provided
    if (Object.keys(filters).length > 0) {
      const conditions = Object.entries(filters).map(([key, value], index) => {
        queryParams.push(value);
        return \`\${key} = $\${index + 1}\`;
      });
      queryStr += ' WHERE ' + conditions.join(' AND ');
    }
    
    // Add pagination
    const offset = (Number(page) - 1) * Number(limit);
    queryStr += \` LIMIT $\${queryParams.length + 1} OFFSET $\${queryParams.length + 2}\`;
    queryParams.push(limit, offset);
    
    // Execute query
    const result = await query(queryStr, queryParams);
    
    // Turkish currency formatting if needed
    const formattedResult = result.rows.map(row => {
      if (row.tutar) {
        row.tutar_formatted = new Intl.NumberFormat('tr-TR', {
          style: 'currency',
          currency: row.doviz || 'TRY'
        }).format(row.tutar);
      }
      return row;
    });
    
    res.json({
      success: true,
      data: formattedResult,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: result.rowCount
      }
    });
  } catch (error) {
    next(new AppError('Database query failed', 500));
  }
};

// Validation schema
export const ${endpoint.handler}Validation = {
  query: {
    page: { type: 'number', min: 1, optional: true },
    limit: { type: 'number', min: 1, max: 100, optional: true }
  }
};`;
  }

  private async updateRouterIndex(endpoint: APIEndpoint): Promise<void> {
    const indexFile = path.join(
      this.projectRoot,
      'apps/reporter-core/server/routes/index.ts'
    );

    let content = '';
    if (fs.existsSync(indexFile)) {
      content = fs.readFileSync(indexFile, 'utf8');
    }

    const importStatement = `import { ${endpoint.handler} } from './${endpoint.path.split('/').pop()}.route';`;
    const routeStatement = `router.${endpoint.method.toLowerCase()}('${endpoint.path}', ${endpoint.middleware?.map(m => m).join(', ')}, ${endpoint.handler});`;

    if (!content.includes(importStatement)) {
      // Add import at the top
      const lines = content.split('\n');
      const importIndex = lines.findIndex(line => line.startsWith('import'));
      lines.splice(importIndex + 1, 0, importStatement);
      
      // Add route
      const routerIndex = lines.findIndex(line => line.includes('export default router'));
      lines.splice(routerIndex, 0, routeStatement);
      
      fs.writeFileSync(indexFile, lines.join('\n'));
    }
  }

  private async implementBusinessLogic(config: any): Promise<any> {
    const businessLogic = {
      kdvCalculation: this.generateKDVCalculation(),
      currencyConversion: this.generateCurrencyConversion(),
      vknValidation: this.generateVKNValidation(),
      invoiceNumbering: this.generateInvoiceNumbering()
    };

    const utilsFile = path.join(
      this.projectRoot,
      'apps/reporter-core/server/utils/turkish-business.ts'
    );

    const code = `/**
 * Turkish Business Logic Utilities
 * Auto-generated by Backend Agent
 */

${businessLogic.kdvCalculation}

${businessLogic.currencyConversion}

${businessLogic.vknValidation}

${businessLogic.invoiceNumbering}

export {
  calculateKDV,
  convertCurrency,
  validateVKN,
  generateInvoiceNumber
};`;

    fs.writeFileSync(utilsFile, code);

    return {
      success: true,
      file: utilsFile,
      functions: Object.keys(businessLogic)
    };
  }

  private generateKDVCalculation(): string {
    return `// KDV (VAT) calculation for Turkish business
export const calculateKDV = (amount: number, kdvRate: number = 20): {
  netAmount: number;
  kdvAmount: number;
  totalAmount: number;
} => {
  const kdvAmount = amount * (kdvRate / 100);
  const totalAmount = amount + kdvAmount;
  
  return {
    netAmount: amount,
    kdvAmount: Math.round(kdvAmount * 100) / 100,
    totalAmount: Math.round(totalAmount * 100) / 100
  };
};`;
  }

  private generateCurrencyConversion(): string {
    return `// Currency conversion with Turkish Lira
export const convertCurrency = (
  amount: number,
  fromCurrency: 'TRY' | 'USD' | 'EUR',
  toCurrency: 'TRY' | 'USD' | 'EUR',
  rates: { USD: number; EUR: number }
): number => {
  if (fromCurrency === toCurrency) return amount;
  
  // Convert to TRY first
  let tryAmount = amount;
  if (fromCurrency === 'USD') tryAmount = amount * rates.USD;
  if (fromCurrency === 'EUR') tryAmount = amount * rates.EUR;
  
  // Convert from TRY to target currency
  let result = tryAmount;
  if (toCurrency === 'USD') result = tryAmount / rates.USD;
  if (toCurrency === 'EUR') result = tryAmount / rates.EUR;
  
  return Math.round(result * 100) / 100;
};`;
  }

  private generateVKNValidation(): string {
    return `// VKN (Tax Number) validation for Turkish companies
export const validateVKN = (vkn: string): boolean => {
  if (!vkn || vkn.length !== 10) return false;
  
  const digits = vkn.split('').map(Number);
  if (digits.some(isNaN)) return false;
  
  // Turkish VKN validation algorithm
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    const digit = digits[i];
    const temp = (digit + (10 - (i + 1))) % 10;
    sum += temp === 0 ? 10 : temp;
  }
  
  const checkDigit = sum % 10;
  return checkDigit === digits[9];
};`;
  }

  private generateInvoiceNumbering(): string {
    return `// Turkish invoice numbering system
export const generateInvoiceNumber = (
  series: string = 'A',
  lastNumber: number = 0
): string => {
  const year = new Date().getFullYear();
  const nextNumber = String(lastNumber + 1).padStart(9, '0');
  return \`\${series}\${year}\${nextNumber}\`;
};`;
  }

  private async optimizeDatabaseQuery(config: any): Promise<any> {
    const query: DatabaseQuery = {
      name: config.name,
      query: config.query,
      params: config.params,
      returns: config.returns
    };

    // Analyze and optimize query
    const optimized = await this.analyzeAndOptimizeQuery(query);

    // Store optimized query
    this.databaseQueries.set(query.name, optimized);

    // Generate query function
    const queryFile = path.join(
      this.projectRoot,
      'apps/reporter-core/server/queries',
      `${query.name}.query.ts`
    );

    const code = `/**
 * Optimized database query: ${query.name}
 * Auto-generated by Backend Agent
 */

import { query } from '../../lib/db';

export const ${query.name} = async (${query.params?.map(p => `${p}: any`).join(', ') || ''}): Promise<${query.returns}> => {
  const sql = \`${optimized.query}\`;
  const params = [${query.params?.join(', ') || ''}];
  
  const result = await query(sql, params);
  return result.rows;
};

// Query performance hints
export const ${query.name}Hints = {
  expectedTime: ${optimized.expectedTime || 100}ms,
  indexesUsed: ${JSON.stringify(optimized.indexesUsed || [])},
  optimizationNotes: "${optimized.notes || 'None'}"
};`;

    fs.writeFileSync(queryFile, code);

    return {
      success: true,
      file: queryFile,
      optimization: optimized
    };
  }

  private async analyzeAndOptimizeQuery(query: DatabaseQuery): Promise<any> {
    // Simulate query analysis
    const optimizations = [];

    // Check for missing indexes
    if (query.query.includes('WHERE') && !query.query.includes('INDEX')) {
      optimizations.push('Consider adding index on WHERE clause columns');
    }

    // Check for SELECT *
    if (query.query.includes('SELECT *')) {
      optimizations.push('Specify exact columns instead of SELECT *');
    }

    // Check for JOIN optimization
    if (query.query.includes('JOIN')) {
      optimizations.push('Ensure foreign key indexes exist');
    }

    return {
      ...query,
      query: query.query, // In real implementation, would return optimized query
      expectedTime: 50,
      indexesUsed: ['primary_key'],
      notes: optimizations.join('; ')
    };
  }

  private async addAuthentication(config: any): Promise<any> {
    const authFile = path.join(
      this.projectRoot,
      'apps/reporter-core/server/middleware/auth.ts'
    );

    const code = `/**
 * Authentication middleware
 * Auto-generated by Backend Agent
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/errors';

interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
    companyVKN?: string;
  };
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token) {
      throw new AppError('Authentication required', 401);
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'development-secret') as any;
    req.user = decoded;
    
    next();
  } catch (error) {
    next(new AppError('Invalid or expired token', 401));
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions', 403));
    }
    next();
  };
};`;

    fs.writeFileSync(authFile, code);

    return {
      success: true,
      file: authFile,
      middleware: ['authenticate', 'authorize']
    };
  }

  private async implementValidation(config: any): Promise<any> {
    const validationFile = path.join(
      this.projectRoot,
      'apps/reporter-core/server/middleware/validation.ts'
    );

    const code = `/**
 * Request validation middleware
 * Auto-generated by Backend Agent
 */

import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';

interface ValidationSchema {
  body?: { [key: string]: any };
  query?: { [key: string]: any };
  params?: { [key: string]: any };
}

export const validate = (schema: ValidationSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Validate body
      if (schema.body) {
        validateObject(req.body, schema.body, 'body');
      }
      
      // Validate query
      if (schema.query) {
        validateObject(req.query, schema.query, 'query');
      }
      
      // Validate params
      if (schema.params) {
        validateObject(req.params, schema.params, 'params');
      }
      
      next();
    } catch (error: any) {
      next(new AppError(error.message, 400));
    }
  };
};

const validateObject = (data: any, schema: any, location: string): void => {
  for (const [key, rules] of Object.entries(schema)) {
    const value = data[key];
    const r = rules as any;
    
    // Check required
    if (!r.optional && (value === undefined || value === null)) {
      throw new Error(\`\${location}.\${key} is required\`);
    }
    
    if (value !== undefined && value !== null) {
      // Type validation
      if (r.type && typeof value !== r.type) {
        throw new Error(\`\${location}.\${key} must be of type \${r.type}\`);
      }
      
      // Min/max validation
      if (r.min !== undefined && Number(value) < r.min) {
        throw new Error(\`\${location}.\${key} must be at least \${r.min}\`);
      }
      
      if (r.max !== undefined && Number(value) > r.max) {
        throw new Error(\`\${location}.\${key} must be at most \${r.max}\`);
      }
      
      // Pattern validation
      if (r.pattern && !new RegExp(r.pattern).test(String(value))) {
        throw new Error(\`\${location}.\${key} format is invalid\`);
      }
      
      // Turkish specific validations
      if (r.vkn && !validateVKN(String(value))) {
        throw new Error(\`\${location}.\${key} is not a valid VKN\`);
      }
    }
  }
};

const validateVKN = (vkn: string): boolean => {
  // VKN validation logic here
  return vkn.length === 10;
};`;

    fs.writeFileSync(validationFile, code);

    return {
      success: true,
      file: validationFile
    };
  }

  private async setupErrorHandling(config: any): Promise<any> {
    const errorFile = path.join(
      this.projectRoot,
      'apps/reporter-core/server/utils/errors.ts'
    );

    const code = `/**
 * Error handling utilities
 * Auto-generated by Backend Agent
 */

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

export const errorHandler = (err: any, req: any, res: any, next: any) => {
  let { statusCode = 500, message } = err;

  // Turkish error messages
  const turkishErrors: { [key: string]: string } = {
    'Authentication required': 'Kimlik doğrulama gerekli',
    'Invalid credentials': 'Geçersiz kimlik bilgileri',
    'Resource not found': 'Kaynak bulunamadı',
    'Validation error': 'Doğrulama hatası',
    'Database error': 'Veritabanı hatası'
  };

  // Log error
  console.error('ERROR:', {
    message,
    statusCode,
    stack: err.stack,
    timestamp: new Date().toISOString()
  });

  // Send response
  res.status(statusCode).json({
    success: false,
    error: {
      message,
      turkishMessage: turkishErrors[message] || message,
      statusCode,
      timestamp: new Date().toISOString()
    }
  });
};

export const asyncHandler = (fn: Function) => {
  return (req: any, res: any, next: any) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};`;

    fs.writeFileSync(errorFile, code);

    return {
      success: true,
      file: errorFile
    };
  }

  private async runTests(config: any): Promise<any> {
    try {
      const testCommand = config.command || 'npm test';
      const testDir = config.directory || 'apps/reporter-core';

      const { stdout, stderr } = await execAsync(testCommand, {
        cwd: path.join(this.projectRoot, testDir)
      });

      return {
        success: !stderr || stderr.length === 0,
        output: stdout,
        errors: stderr
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  private async handleTaskAssignment(message: AgentMessage): Promise<void> {
    // Process assigned task
    const task = message.payload?.task;
    if (task) {
      await this.assignTask(task);
    }
  }

  private async handleResourceRequest(message: AgentMessage): Promise<void> {
    // Provide requested resources
    const resourceType = message.payload?.type;
    
    let resources: any = {};

    switch (resourceType) {
      case 'endpoints':
        resources = Array.from(this.apiEndpoints.values());
        break;
      
      case 'queries':
        resources = Array.from(this.databaseQueries.values());
        break;
      
      case 'config':
        resources = this.serverConfig;
        break;
    }

    const response: AgentMessage = {
      id: Date.now().toString(),
      type: MessageType.RESOURCE_REQUEST,
      from: AgentRole.BACKEND,
      to: message.from,
      priority: message.priority,
      timestamp: new Date(),
      correlationId: message.id,
      payload: resources
    };

    this.sendMessage(response);
  }

  private async handleCoordinationSync(message: AgentMessage): Promise<void> {
    // Coordinate with other agents
    console.log(`Backend agent coordinating with ${message.from}`);
  }

  private async handleErrorNotification(message: AgentMessage): Promise<void> {
    // Handle error from other agents
    const error = message.payload?.error;
    console.error(`Backend agent received error notification:`, error);
    
    // Implement recovery strategies
    if (error?.type === 'database') {
      // Reconnect to database
      console.log('Attempting database reconnection...');
    }
  }
}