/**
 * Memory Context Manager Agent
 * Maintains project state and context across sessions
 */

import { BaseAgent, AgentRole, AgentCapabilities, AgentTask, AgentMessage, MessageType, TaskPriority } from '../core/agent-orchestrator';
import * as fs from 'fs';
import * as path from 'path';

interface ProjectMemory {
  projectId: string;
  projectName: string;
  lastUpdated: Date;
  sessionHistory: SessionRecord[];
  codebaseState: CodebaseState;
  taskHistory: TaskRecord[];
  errorPatterns: ErrorPattern[];
  agentInteractions: AgentInteraction[];
  businessContext: TurkishBusinessContext;
}

interface SessionRecord {
  id: string;
  startTime: Date;
  endTime?: Date;
  tasksCompleted: string[];
  filesModified: string[];
  errors: any[];
  notes: string;
}

interface CodebaseState {
  totalFiles: number;
  totalLines: number;
  languages: { [key: string]: number };
  lastModified: { [file: string]: Date };
  dependencies: { [key: string]: string };
  apiEndpoints: string[];
  databaseTables: string[];
}

interface TaskRecord {
  taskId: string;
  taskName: string;
  completedBy: AgentRole;
  duration: number;
  success: boolean;
  learnings: string[];
}

interface ErrorPattern {
  pattern: string;
  frequency: number;
  lastOccurrence: Date;
  solutions: string[];
}

interface AgentInteraction {
  from: AgentRole;
  to: AgentRole;
  messageType: MessageType;
  timestamp: Date;
  success: boolean;
}

interface TurkishBusinessContext {
  currencyRates: { USD: number; EUR: number };
  taxRates: { KDV: number; OTV?: number };
  businessTerms: { [key: string]: string };
  complianceChecks: string[];
}

export class MemoryAgent extends BaseAgent {
  private memory: ProjectMemory;
  private memoryFile: string;
  private autoSaveInterval?: NodeJS.Timeout;

  constructor() {
    const capabilities: AgentCapabilities = {
      role: AgentRole.MEMORY,
      name: 'Memory Context Manager',
      description: 'Maintains project state and context across sessions',
      capabilities: [
        'Cross-session memory management',
        'Project state tracking',
        'Historical data analysis',
        'Context preservation',
        'Learning from past errors',
        'Agent interaction tracking'
      ],
      supportedMessageTypes: [
        MessageType.MEMORY_SYNC,
        MessageType.PROGRESS_UPDATE,
        MessageType.ERROR_NOTIFICATION,
        MessageType.COORDINATION_SYNC
      ],
      maxConcurrentTasks: 5,
      specializations: ['context-management', 'state-tracking', 'pattern-recognition']
    };

    super(AgentRole.MEMORY, capabilities);
    
    this.memoryFile = path.join(process.cwd(), 'agent-system', 'memory', 'project-memory.json');
    this.memory = this.loadMemory();
    this.startAutoSave();
  }

  private loadMemory(): ProjectMemory {
    try {
      if (fs.existsSync(this.memoryFile)) {
        const data = fs.readFileSync(this.memoryFile, 'utf8');
        const loaded = JSON.parse(data);
        // Convert date strings back to Date objects
        loaded.lastUpdated = new Date(loaded.lastUpdated);
        return loaded;
      }
    } catch (error) {
      console.error('Error loading memory:', error);
    }

    // Initialize with default memory
    return {
      projectId: 'reporter-artsistem',
      projectName: 'Reporter Artsistem - Turkish Business Reporting System',
      lastUpdated: new Date(),
      sessionHistory: [],
      codebaseState: {
        totalFiles: 0,
        totalLines: 0,
        languages: {},
        lastModified: {},
        dependencies: {},
        apiEndpoints: [
          '/api/stoklar',
          '/api/cariler',
          '/api/alislar',
          '/api/satislar',
          '/api/envanter'
        ],
        databaseTables: [
          'stoklar',
          'cariler',
          'alislar',
          'satislar',
          'envanter'
        ]
      },
      taskHistory: [],
      errorPatterns: [],
      agentInteractions: [],
      businessContext: {
        currencyRates: { USD: 34.25, EUR: 37.80 },
        taxRates: { KDV: 20, OTV: 18 },
        businessTerms: {
          'fatura': 'invoice',
          'irsaliye': 'delivery note',
          'cari': 'current account',
          'stok': 'stock',
          'alış': 'purchase',
          'satış': 'sale',
          'envanter': 'inventory'
        },
        complianceChecks: [
          'VKN validation',
          'KDV calculation',
          'Currency conversion',
          'Invoice numbering'
        ]
      }
    };
  }

  private saveMemory(): void {
    try {
      const dir = path.dirname(this.memoryFile);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      fs.writeFileSync(this.memoryFile, JSON.stringify(this.memory, null, 2));
      this.memory.lastUpdated = new Date();
    } catch (error) {
      console.error('Error saving memory:', error);
    }
  }

  private startAutoSave(): void {
    // Auto-save every 5 minutes
    this.autoSaveInterval = setInterval(() => {
      this.saveMemory();
    }, 5 * 60 * 1000);
  }

  public async processTask(task: AgentTask): Promise<any> {
    switch (task.name) {
      case 'retrieve_context':
        return this.retrieveContext(task.description);
      
      case 'store_session':
        return this.storeSession(task.description);
      
      case 'analyze_patterns':
        return this.analyzePatterns();
      
      case 'update_codebase_state':
        return this.updateCodebaseState(task.description);
      
      case 'record_error':
        return this.recordError(task.description);
      
      case 'get_business_context':
        return this.getBusinessContext();
      
      default:
        throw new Error(`Unknown task: ${task.name}`);
    }
  }

  public async handleMessage(message: AgentMessage): Promise<void> {
    switch (message.type) {
      case MessageType.MEMORY_SYNC:
        await this.handleMemorySync(message);
        break;
      
      case MessageType.PROGRESS_UPDATE:
        await this.handleProgressUpdate(message);
        break;
      
      case MessageType.ERROR_NOTIFICATION:
        await this.handleErrorNotification(message);
        break;
      
      case MessageType.COORDINATION_SYNC:
        await this.handleCoordinationSync(message);
        break;
      
      default:
        console.warn(`Unhandled message type: ${message.type}`);
    }
  }

  public validateTask(task: AgentTask): boolean {
    const validTasks = [
      'retrieve_context',
      'store_session',
      'analyze_patterns',
      'update_codebase_state',
      'record_error',
      'get_business_context'
    ];
    
    return validTasks.includes(task.name);
  }

  private retrieveContext(query: string): any {
    // Provide relevant context based on query
    const context = {
      projectInfo: {
        name: this.memory.projectName,
        lastUpdated: this.memory.lastUpdated
      },
      recentTasks: this.memory.taskHistory.slice(-10),
      codebaseState: this.memory.codebaseState,
      businessContext: this.memory.businessContext,
      relevantErrors: this.memory.errorPatterns.filter(e => 
        e.lastOccurrence > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // Last 7 days
      )
    };

    // Add specific context based on query
    if (query.includes('database')) {
      (context as any).databaseInfo = {
        tables: this.memory.codebaseState.databaseTables,
        recentQueries: [] // Would be tracked
      };
    }

    if (query.includes('api')) {
      (context as any).apiInfo = {
        endpoints: this.memory.codebaseState.apiEndpoints,
        recentCalls: [] // Would be tracked
      };
    }

    return context;
  }

  private storeSession(sessionData: any): void {
    const session: SessionRecord = {
      id: sessionData.id || Date.now().toString(),
      startTime: new Date(sessionData.startTime),
      endTime: sessionData.endTime ? new Date(sessionData.endTime) : undefined,
      tasksCompleted: sessionData.tasksCompleted || [],
      filesModified: sessionData.filesModified || [],
      errors: sessionData.errors || [],
      notes: sessionData.notes || ''
    };

    this.memory.sessionHistory.push(session);
    
    // Keep only last 100 sessions
    if (this.memory.sessionHistory.length > 100) {
      this.memory.sessionHistory = this.memory.sessionHistory.slice(-100);
    }

    this.saveMemory();
  }

  private analyzePatterns(): any {
    const analysis = {
      commonErrors: this.memory.errorPatterns
        .sort((a, b) => b.frequency - a.frequency)
        .slice(0, 5),
      
      mostActiveAgents: this.getAgentActivityStats(),
      
      taskSuccessRate: this.calculateTaskSuccessRate(),
      
      averageTaskDuration: this.calculateAverageTaskDuration(),
      
      fileModificationFrequency: this.calculateFileModificationFrequency()
    };

    return analysis;
  }

  private updateCodebaseState(updates: any): void {
    Object.assign(this.memory.codebaseState, updates);
    this.saveMemory();
  }

  private recordError(errorData: any): void {
    const pattern = errorData.pattern || errorData.message;
    
    const existing = this.memory.errorPatterns.find(e => e.pattern === pattern);
    
    if (existing) {
      existing.frequency++;
      existing.lastOccurrence = new Date();
      
      if (errorData.solution && !existing.solutions.includes(errorData.solution)) {
        existing.solutions.push(errorData.solution);
      }
    } else {
      this.memory.errorPatterns.push({
        pattern,
        frequency: 1,
        lastOccurrence: new Date(),
        solutions: errorData.solution ? [errorData.solution] : []
      });
    }

    this.saveMemory();
  }

  private getBusinessContext(): TurkishBusinessContext {
    return this.memory.businessContext;
  }

  private async handleMemorySync(message: AgentMessage): Promise<void> {
    // Sync memory with requesting agent
    const response: AgentMessage = {
      id: Date.now().toString(),
      type: MessageType.MEMORY_SYNC,
      from: AgentRole.MEMORY,
      to: message.from,
      priority: message.priority,
      timestamp: new Date(),
      correlationId: message.id,
      payload: {
        memory: this.memory,
        context: this.retrieveContext(message.payload?.query || '')
      }
    };

    this.sendMessage(response);
  }

  private async handleProgressUpdate(message: AgentMessage): Promise<void> {
    // Track task progress
    if (message.payload?.task) {
      const taskRecord: TaskRecord = {
        taskId: message.payload.task.id,
        taskName: message.payload.task.name,
        completedBy: message.from,
        duration: message.payload.task.duration || 0,
        success: message.payload.task.success !== false,
        learnings: message.payload.task.learnings || []
      };

      this.memory.taskHistory.push(taskRecord);
      this.saveMemory();
    }
  }

  private async handleErrorNotification(message: AgentMessage): Promise<void> {
    // Record error patterns
    if (message.payload?.error) {
      this.recordError(message.payload.error);
    }
  }

  private async handleCoordinationSync(message: AgentMessage): Promise<void> {
    // Track agent interactions
    const interaction: AgentInteraction = {
      from: message.from,
      to: Array.isArray(message.to) ? message.to[0] : message.to,
      messageType: message.type,
      timestamp: new Date(),
      success: message.payload?.success !== false
    };

    this.memory.agentInteractions.push(interaction);
    
    // Keep only last 1000 interactions
    if (this.memory.agentInteractions.length > 1000) {
      this.memory.agentInteractions = this.memory.agentInteractions.slice(-1000);
    }

    this.saveMemory();
  }

  private getAgentActivityStats(): { [key: string]: number } {
    const stats: { [key: string]: number } = {};
    
    for (const interaction of this.memory.agentInteractions) {
      const agent = interaction.from;
      stats[agent] = (stats[agent] || 0) + 1;
    }

    return stats;
  }

  private calculateTaskSuccessRate(): number {
    if (this.memory.taskHistory.length === 0) return 0;
    
    const successful = this.memory.taskHistory.filter(t => t.success).length;
    return (successful / this.memory.taskHistory.length) * 100;
  }

  private calculateAverageTaskDuration(): number {
    if (this.memory.taskHistory.length === 0) return 0;
    
    const total = this.memory.taskHistory.reduce((sum, t) => sum + t.duration, 0);
    return total / this.memory.taskHistory.length;
  }

  private calculateFileModificationFrequency(): { [key: string]: number } {
    const frequency: { [key: string]: number } = {};
    
    for (const session of this.memory.sessionHistory) {
      for (const file of session.filesModified) {
        frequency[file] = (frequency[file] || 0) + 1;
      }
    }

    return frequency;
  }

  public destroy(): void {
    if (this.autoSaveInterval) {
      clearInterval(this.autoSaveInterval);
    }
    this.saveMemory();
  }
}