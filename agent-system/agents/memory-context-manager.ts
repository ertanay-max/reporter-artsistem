/**
 * Memory Context Manager Agent - Minimal 5-Table System
 * Simple session management for PostgreSQL raw data import system
 */

import { BaseAgent, AgentRole, AgentCapabilities, AgentTask, AgentMessage, MessageType, TaskPriority } from '../core/agent-orchestrator';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

// Minimal memory interfaces for 5-table system
interface MinimalProjectMemory {
  // Core identification
  projectId: string;
  projectName: string;
  version: string;
  lastSessionId: string;
  lastUpdated: Date;
  
  // Session management
  sessionHistory: SessionRecord[];
  currentSession: CurrentSessionState;
  
  // Minimal database state
  databaseState: MinimalDatabaseState;
  
  // Minimal API state
  apiState: MinimalAPIState;
  
  // Task management
  taskHistory: TaskRecord[];
  pendingTasks: PriorityTask[];
  
  // Environment state
  environmentConfig: EnvironmentConfiguration;
}

interface CurrentSessionState {
  sessionId: string;
  startTime: Date;
  activeAgents: AgentRole[];
  currentTasks: TaskRecord[];
  sessionGoals: string[];
  completedGoals: string[];
  sessionNotes: string[];
  criticalIssues: string[];
}

interface MinimalDatabaseState {
  tables: {
    raw_stoklar: TableStatus;
    raw_cariler: TableStatus;
    raw_satislar: TableStatus;
    raw_alislar: TableStatus;
    raw_envanter: TableStatus;
  };
  connectionStatus: 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
  lastSyncTime: Date;
}

interface TableStatus {
  name: string;
  rowCount: number;
  lastUpdated: Date;
  status: 'READY' | 'SYNCING' | 'ERROR';
}

interface MinimalAPIState {
  endpoints: {
    stoklar: EndpointStatus;
    cariler: EndpointStatus;
    satislar: EndpointStatus;
    alislar: EndpointStatus;
    envanter: EndpointStatus;
    sync_status: EndpointStatus;
  };
  serverStatus: 'RUNNING' | 'STOPPED' | 'ERROR';
  port: number;
}

interface EndpointStatus {
  path: string;
  method: string;
  status: 'WORKING' | 'ERROR';
  lastTested: Date;
}

interface PriorityTask {
  id: string;
  name: string;
  description: string;
  priority: TaskPriority;
  estimatedEffort: number;
  dependencies: string[];
  assignedAgent: AgentRole;
  businessImpact: 'HIGH' | 'MEDIUM' | 'LOW';
  deadline?: Date;
}

interface EnvironmentConfiguration {
  nodeVersion: string;
  environment: 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';
  
  requiredEnvVars: {
    name: string;
    set: boolean;
    description: string;
  }[];
  
  projectStructure: {
    rootPath: string;
    importantPaths: { [key: string]: string };
  };
}

interface SessionRecord {
  id: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  tasksCompleted: string[];
  filesModified: string[];
  achievements: string[];
  notes: string;
}

interface TaskRecord {
  taskId: string;
  taskName: string;
  description: string;
  startTime: Date;
  endTime?: Date;
  completedBy: AgentRole;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED';
  duration?: number;
  success: boolean;
  output?: any;
}

export class MinimalMemoryContextManager extends BaseAgent {
  private memory: MinimalProjectMemory;
  private memoryFile: string;
  private backupDir: string;
  private autoSaveInterval?: NodeJS.Timeout;

  constructor() {
    const capabilities: AgentCapabilities = {
      role: AgentRole.MEMORY,
      name: 'Minimal Memory Context Manager',
      description: 'Simple session management for 5-table PostgreSQL system',
      capabilities: [
        'Session state management',
        'Database status tracking',
        'API endpoint monitoring',
        'Task history tracking',
        'Environment configuration'
      ],
      supportedMessageTypes: [
        MessageType.MEMORY_SYNC,
        MessageType.PROGRESS_UPDATE,
        MessageType.STATUS_REQUEST
      ],
      maxConcurrentTasks: 5,
      specializations: [
        'session-management',
        'state-tracking',
        'database-status'
      ]
    };

    super(AgentRole.MEMORY, capabilities);
    
    this.memoryFile = path.join(process.cwd(), 'memory', 'minimal-project-memory.json');
    this.backupDir = path.join(process.cwd(), 'memory', 'backups');
    
    this.initializeMemorySystem();
    this.startAutoSave();
  }

  private initializeMemorySystem(): void {
    // Create memory directory structure
    const memoryDir = path.dirname(this.memoryFile);
    if (!fs.existsSync(memoryDir)) {
      fs.mkdirSync(memoryDir, { recursive: true });
    }
    if (!fs.existsSync(this.backupDir)) {
      fs.mkdirSync(this.backupDir, { recursive: true });
    }
    
    // Load or initialize memory
    this.memory = this.loadMemory();
    
    // Start new session
    this.initializeNewSession();
  }

  private loadMemory(): MinimalProjectMemory {
    try {
      if (fs.existsSync(this.memoryFile)) {
        const data = fs.readFileSync(this.memoryFile, 'utf8');
        const loaded = JSON.parse(data, this.dateReviver);
        console.log(`Loaded existing memory from session ${loaded.lastSessionId}`);
        return loaded;
      }
    } catch (error) {
      console.error('Error loading memory:', error);
      this.createBackup('error-recovery');
    }

    // Initialize with default memory
    return this.createDefaultMemory();
  }

  private createDefaultMemory(): MinimalProjectMemory {
    const sessionId = this.generateSessionId();
    
    return {
      projectId: 'reporter-artsistem-minimal',
      projectName: 'Reporter Artsistem - Minimal 5-Table System',
      version: '3.0.0',
      lastSessionId: sessionId,
      lastUpdated: new Date(),
      
      sessionHistory: [],
      currentSession: {
        sessionId: sessionId,
        startTime: new Date(),
        activeAgents: [AgentRole.MEMORY],
        currentTasks: [],
        sessionGoals: [],
        completedGoals: [],
        sessionNotes: ['Minimal 5-table system initialized'],
        criticalIssues: []
      },
      
      databaseState: this.createInitialDatabaseState(),
      apiState: this.createInitialAPIState(),
      
      taskHistory: [],
      pendingTasks: [],
      
      environmentConfig: this.captureEnvironmentConfig()
    };
  }

  private createInitialDatabaseState(): MinimalDatabaseState {
    return {
      tables: {
        raw_stoklar: { name: 'raw_stoklar', rowCount: 0, lastUpdated: new Date(), status: 'READY' },
        raw_cariler: { name: 'raw_cariler', rowCount: 0, lastUpdated: new Date(), status: 'READY' },
        raw_satislar: { name: 'raw_satislar', rowCount: 0, lastUpdated: new Date(), status: 'READY' },
        raw_alislar: { name: 'raw_alislar', rowCount: 0, lastUpdated: new Date(), status: 'READY' },
        raw_envanter: { name: 'raw_envanter', rowCount: 0, lastUpdated: new Date(), status: 'READY' }
      },
      connectionStatus: 'DISCONNECTED',
      lastSyncTime: new Date()
    };
  }

  private createInitialAPIState(): MinimalAPIState {
    return {
      endpoints: {
        stoklar: { path: '/api/stoklar', method: 'GET', status: 'WORKING', lastTested: new Date() },
        cariler: { path: '/api/cariler', method: 'GET', status: 'WORKING', lastTested: new Date() },
        satislar: { path: '/api/satislar', method: 'GET', status: 'WORKING', lastTested: new Date() },
        alislar: { path: '/api/alislar', method: 'GET', status: 'WORKING', lastTested: new Date() },
        envanter: { path: '/api/envanter', method: 'GET', status: 'WORKING', lastTested: new Date() },
        sync_status: { path: '/api/sync/status', method: 'GET', status: 'WORKING', lastTested: new Date() }
      },
      serverStatus: 'STOPPED',
      port: 8000
    };
  }

  private captureEnvironmentConfig(): EnvironmentConfiguration {
    return {
      nodeVersion: process.version,
      environment: 'DEVELOPMENT',
      
      requiredEnvVars: [
        { name: 'DATABASE_URL', set: false, description: 'PostgreSQL connection string' },
        { name: 'API_BASE_URL', set: false, description: 'ERP API endpoint' },
        { name: 'API_KEY', set: false, description: 'API authentication key' }
      ],
      
      projectStructure: {
        rootPath: process.cwd(),
        importantPaths: {
          schema: '/minimal-schema.sql',
          backend: '/apps/reporter-core/server',
          frontend: '/apps/reporter-core/src',
          agents: '/agent-system/agents'
        }
      }
    };
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  }

  private initializeNewSession(): void {
    const sessionId = this.generateSessionId();
    
    // Close previous session if exists
    if (this.memory.currentSession.sessionId) {
      this.closeCurrentSession();
    }
    
    // Initialize new session
    this.memory.currentSession = {
      sessionId: sessionId,
      startTime: new Date(),
      activeAgents: [AgentRole.MEMORY],
      currentTasks: [],
      sessionGoals: [],
      completedGoals: [],
      sessionNotes: ['Session initialized by Minimal Memory Context Manager'],
      criticalIssues: []
    };
    
    this.memory.lastSessionId = sessionId;
    console.log(`New session started: ${sessionId}`);
  }

  private closeCurrentSession(): void {
    const session = this.memory.currentSession;
    
    const sessionRecord: SessionRecord = {
      id: session.sessionId,
      startTime: session.startTime,
      endTime: new Date(),
      duration: Date.now() - session.startTime.getTime(),
      tasksCompleted: session.currentTasks.filter(t => t.status === 'COMPLETED').map(t => t.taskName),
      filesModified: [],
      achievements: session.completedGoals,
      notes: session.sessionNotes.join('; ')
    };
    
    this.memory.sessionHistory.push(sessionRecord);
    
    // Keep only last 50 sessions
    if (this.memory.sessionHistory.length > 50) {
      this.memory.sessionHistory = this.memory.sessionHistory.slice(-50);
    }
  }

  public async processTask(task: AgentTask): Promise<any> {
    const taskRecord: TaskRecord = {
      taskId: task.id,
      taskName: task.name,
      description: task.description,
      startTime: new Date(),
      completedBy: AgentRole.MEMORY,
      status: 'IN_PROGRESS',
      success: false
    };
    
    this.memory.currentSession.currentTasks.push(taskRecord);
    
    try {
      let result: any;
      
      switch (task.name) {
        case 'get_status':
          result = this.getSystemStatus();
          break;
        case 'update_database_status':
          result = this.updateDatabaseStatus(task.payload);
          break;
        case 'update_api_status':
          result = this.updateAPIStatus(task.payload);
          break;
        case 'get_context':
          result = this.getContext(task.description);
          break;
        case 'add_task':
          result = this.addTask(task.payload);
          break;
        default:
          throw new Error(`Unknown task: ${task.name}`);
      }
      
      taskRecord.status = 'COMPLETED';
      taskRecord.success = true;
      taskRecord.endTime = new Date();
      taskRecord.duration = Date.now() - taskRecord.startTime.getTime();
      taskRecord.output = result;
      
      this.memory.taskHistory.push(taskRecord);
      
      return result;
      
    } catch (error) {
      taskRecord.status = 'FAILED';
      taskRecord.success = false;
      taskRecord.endTime = new Date();
      taskRecord.duration = Date.now() - taskRecord.startTime.getTime();
      
      this.memory.taskHistory.push(taskRecord);
      throw error;
    }
  }

  private getSystemStatus(): any {
    return {
      projectInfo: {
        id: this.memory.projectId,
        name: this.memory.projectName,
        version: this.memory.version
      },
      session: {
        id: this.memory.currentSession.sessionId,
        startTime: this.memory.currentSession.startTime,
        goals: this.memory.currentSession.sessionGoals,
        completed: this.memory.currentSession.completedGoals
      },
      database: this.memory.databaseState,
      api: this.memory.apiState,
      environment: this.memory.environmentConfig,
      tasks: {
        pending: this.memory.pendingTasks.length,
        completed: this.memory.taskHistory.filter(t => t.success).length,
        failed: this.memory.taskHistory.filter(t => !t.success).length
      }
    };
  }

  private updateDatabaseStatus(statusData: any): void {
    if (statusData.connectionStatus) {
      this.memory.databaseState.connectionStatus = statusData.connectionStatus;
    }
    
    if (statusData.tableData) {
      for (const [tableName, data] of Object.entries(statusData.tableData)) {
        if (this.memory.databaseState.tables[tableName as keyof typeof this.memory.databaseState.tables]) {
          Object.assign(this.memory.databaseState.tables[tableName as keyof typeof this.memory.databaseState.tables], data);
        }
      }
    }
    
    if (statusData.lastSyncTime) {
      this.memory.databaseState.lastSyncTime = new Date(statusData.lastSyncTime);
    }
    
    this.saveMemory();
  }

  private updateAPIStatus(statusData: any): void {
    if (statusData.serverStatus) {
      this.memory.apiState.serverStatus = statusData.serverStatus;
    }
    
    if (statusData.endpointData) {
      for (const [endpointName, data] of Object.entries(statusData.endpointData)) {
        if (this.memory.apiState.endpoints[endpointName as keyof typeof this.memory.apiState.endpoints]) {
          Object.assign(this.memory.apiState.endpoints[endpointName as keyof typeof this.memory.apiState.endpoints], data);
        }
      }
    }
    
    this.saveMemory();
  }

  private getContext(query: string): any {
    const context: any = {
      projectInfo: {
        id: this.memory.projectId,
        name: this.memory.projectName,
        version: this.memory.version
      },
      currentSession: this.memory.currentSession
    };
    
    // Add specific context based on query
    if (query.includes('database')) {
      context.databaseState = this.memory.databaseState;
    }
    
    if (query.includes('api')) {
      context.apiState = this.memory.apiState;
    }
    
    if (query.includes('task')) {
      context.pendingTasks = this.memory.pendingTasks;
      context.recentTasks = this.memory.taskHistory.slice(-5);
    }
    
    return context;
  }

  private addTask(taskData: any): void {
    const task: PriorityTask = {
      id: `task_${Date.now()}`,
      name: taskData.name,
      description: taskData.description,
      priority: taskData.priority || TaskPriority.MEDIUM,
      estimatedEffort: taskData.estimatedEffort || 30,
      dependencies: taskData.dependencies || [],
      assignedAgent: taskData.assignedAgent || AgentRole.BACKEND,
      businessImpact: taskData.businessImpact || 'MEDIUM'
    };
    
    this.memory.pendingTasks.push(task);
    this.saveMemory();
  }

  public async handleMessage(message: AgentMessage): Promise<void> {
    // Process message based on type
    switch (message.type) {
      case MessageType.MEMORY_SYNC:
        await this.handleMemorySync(message);
        break;
      case MessageType.PROGRESS_UPDATE:
        await this.handleProgressUpdate(message);
        break;
      default:
        console.warn(`Unhandled message type: ${message.type}`);
    }
  }

  private async handleMemorySync(message: AgentMessage): Promise<void> {
    const response: AgentMessage = {
      id: `msg_${Date.now()}`,
      type: MessageType.MEMORY_SYNC,
      from: AgentRole.MEMORY,
      to: message.from,
      priority: message.priority,
      timestamp: new Date(),
      correlationId: message.id,
      payload: {
        memory: this.memory,
        context: this.getContext(message.payload?.query || '')
      }
    };
    
    this.sendMessage(response);
  }

  private async handleProgressUpdate(message: AgentMessage): Promise<void> {
    if (message.payload?.task) {
      const task = message.payload.task;
      
      // Update task in current session
      const sessionTask = this.memory.currentSession.currentTasks.find(t => t.taskId === task.id);
      if (sessionTask) {
        sessionTask.status = task.status || sessionTask.status;
        sessionTask.endTime = task.completed ? new Date() : sessionTask.endTime;
      }
      
      // Update pending tasks
      if (task.status === 'COMPLETED') {
        this.memory.pendingTasks = this.memory.pendingTasks.filter(t => t.id !== task.id);
        
        if (task.goal) {
          this.memory.currentSession.completedGoals.push(task.goal);
        }
      }
    }
  }

  private startAutoSave(): void {
    // Auto-save every 2 minutes
    this.autoSaveInterval = setInterval(() => {
      this.saveMemory();
    }, 2 * 60 * 1000);
  }

  private saveMemory(): void {
    try {
      // Create backup before saving
      this.createBackup('auto');
      
      // Save current memory
      fs.writeFileSync(this.memoryFile, JSON.stringify(this.memory, null, 2));
      this.memory.lastUpdated = new Date();
      
    } catch (error) {
      console.error('Error saving memory:', error);
    }
  }

  private createBackup(type: string): void {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupFile = path.join(this.backupDir, `memory-${type}-${timestamp}.json`);
      
      if (fs.existsSync(this.memoryFile)) {
        fs.copyFileSync(this.memoryFile, backupFile);
      }
      
      // Clean old backups (keep last 10)
      this.cleanOldBackups();
      
    } catch (error) {
      console.error('Error creating backup:', error);
    }
  }

  private cleanOldBackups(): void {
    try {
      const files = fs.readdirSync(this.backupDir)
        .filter(f => f.startsWith('memory-'))
        .sort()
        .reverse();
      
      if (files.length > 10) {
        const toDelete = files.slice(10);
        for (const file of toDelete) {
          fs.unlinkSync(path.join(this.backupDir, file));
        }
      }
    } catch (error) {
      console.error('Error cleaning backups:', error);
    }
  }

  private dateReviver(key: string, value: any): any {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
      return new Date(value);
    }
    return value;
  }

  public validateTask(task: AgentTask): boolean {
    const validTasks = [
      'get_status',
      'update_database_status',
      'update_api_status',
      'get_context',
      'add_task'
    ];
    
    return validTasks.includes(task.name);
  }

  public destroy(): void {
    // Close current session
    this.closeCurrentSession();
    
    // Save final state
    this.saveMemory();
    
    // Clear intervals
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
    }
    
    console.log('Minimal Memory Context Manager shut down gracefully');
  }
}

// Export for use in agent system
export default MinimalMemoryContextManager;