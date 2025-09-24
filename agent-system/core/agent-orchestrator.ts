/**
 * Agent Orchestrator - Central coordination system for all AI agents
 * Reporter Artsistem - Turkish Business Reporting System
 */

import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';

// Agent Types and Roles
export enum AgentRole {
  ORCHESTRATOR = 'orchestrator',
  PLANNER = 'planner',
  MEMORY = 'memory',
  DATABASE = 'database',
  BACKEND = 'backend',
  FRONTEND = 'frontend',
  SHADCN = 'shadcn',
  TURKISH_BUSINESS = 'turkish_business',
  SESSION = 'session',
  FILE = 'file',
  ERROR = 'error',
  PROMPT = 'prompt',
  GENERAL = 'general'
}

// Agent Status
export enum AgentStatus {
  IDLE = 'idle',
  PROCESSING = 'processing',
  BUSY = 'busy',
  ERROR = 'error',
  OFFLINE = 'offline'
}

// Task Priority
export enum TaskPriority {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low'
}

// Message Types
export enum MessageType {
  TASK_ASSIGNMENT = 'task_assignment',
  PROGRESS_UPDATE = 'progress_update',
  COMPLETION_REPORT = 'completion_report',
  ERROR_NOTIFICATION = 'error_notification',
  RESOURCE_REQUEST = 'resource_request',
  COORDINATION_SYNC = 'coordination_sync',
  HANDOFF_REQUEST = 'handoff_request',
  MEMORY_SYNC = 'memory_sync',
  HEALTH_CHECK = 'health_check'
}

// Core Interfaces
export interface AgentMessage {
  id: string;
  type: MessageType;
  from: AgentRole;
  to: AgentRole | AgentRole[];
  priority: TaskPriority;
  timestamp: Date;
  payload: any;
  requiresResponse?: boolean;
  correlationId?: string;
}

export interface AgentTask {
  id: string;
  name: string;
  description: string;
  assignedTo: AgentRole;
  priority: TaskPriority;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  dependencies?: string[];
  estimatedTime?: number; // in minutes
  actualTime?: number;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  result?: any;
  error?: any;
}

export interface AgentCapabilities {
  role: AgentRole;
  name: string;
  description: string;
  capabilities: string[];
  supportedMessageTypes: MessageType[];
  maxConcurrentTasks: number;
  specializations?: string[];
}

export interface AgentHealthStatus {
  agentRole: AgentRole;
  status: AgentStatus;
  lastHeartbeat: Date;
  currentTasks: number;
  completedTasks: number;
  failedTasks: number;
  averageResponseTime: number; // ms
  memoryUsage?: number; // MB
  errorRate: number; // percentage
}

// Base Agent Class
export abstract class BaseAgent extends EventEmitter {
  protected id: string;
  protected role: AgentRole;
  protected status: AgentStatus;
  protected capabilities: AgentCapabilities;
  protected currentTasks: Map<string, AgentTask>;
  protected messageQueue: AgentMessage[];
  protected orchestrator?: AgentOrchestrator;

  constructor(role: AgentRole, capabilities: AgentCapabilities) {
    super();
    this.id = uuidv4();
    this.role = role;
    this.status = AgentStatus.IDLE;
    this.capabilities = capabilities;
    this.currentTasks = new Map();
    this.messageQueue = [];
  }

  // Abstract methods to be implemented by specific agents
  abstract processTask(task: AgentTask): Promise<any>;
  abstract handleMessage(message: AgentMessage): Promise<void>;
  abstract validateTask(task: AgentTask): boolean;

  // Common agent methods
  public getStatus(): AgentStatus {
    return this.status;
  }

  public setStatus(status: AgentStatus): void {
    this.status = status;
    this.emit('statusChange', { role: this.role, status });
  }

  public async assignTask(task: AgentTask): Promise<void> {
    if (!this.validateTask(task)) {
      throw new Error(`Invalid task for agent ${this.role}`);
    }

    if (this.currentTasks.size >= this.capabilities.maxConcurrentTasks) {
      throw new Error(`Agent ${this.role} is at maximum capacity`);
    }

    this.currentTasks.set(task.id, task);
    task.status = 'in_progress';
    task.startedAt = new Date();
    this.setStatus(AgentStatus.PROCESSING);

    try {
      const result = await this.processTask(task);
      task.result = result;
      task.status = 'completed';
      task.completedAt = new Date();
      task.actualTime = Math.round((task.completedAt.getTime() - task.startedAt.getTime()) / 60000);
      
      this.emit('taskCompleted', { task, agent: this.role });
    } catch (error) {
      task.error = error;
      task.status = 'failed';
      task.completedAt = new Date();
      
      this.emit('taskFailed', { task, agent: this.role, error });
    } finally {
      this.currentTasks.delete(task.id);
      
      if (this.currentTasks.size === 0) {
        this.setStatus(AgentStatus.IDLE);
      }
    }
  }

  public sendMessage(message: AgentMessage): void {
    if (this.orchestrator) {
      this.orchestrator.routeMessage(message);
    } else {
      this.messageQueue.push(message);
    }
  }

  public getHealthStatus(): AgentHealthStatus {
    return {
      agentRole: this.role,
      status: this.status,
      lastHeartbeat: new Date(),
      currentTasks: this.currentTasks.size,
      completedTasks: 0, // Would be tracked over time
      failedTasks: 0, // Would be tracked over time
      averageResponseTime: 0, // Would be calculated over time
      errorRate: 0 // Would be calculated over time
    };
  }

  public setOrchestrator(orchestrator: AgentOrchestrator): void {
    this.orchestrator = orchestrator;
    // Process queued messages
    while (this.messageQueue.length > 0) {
      const message = this.messageQueue.shift();
      if (message) {
        this.orchestrator.routeMessage(message);
      }
    }
  }
}

// Agent Orchestrator - Central Coordinator
export class AgentOrchestrator extends EventEmitter {
  private agents: Map<AgentRole, BaseAgent>;
  private taskQueue: AgentTask[];
  private messageLog: AgentMessage[];
  private taskHistory: Map<string, AgentTask>;
  private started: boolean;

  constructor() {
    super();
    this.agents = new Map();
    this.taskQueue = [];
    this.messageLog = [];
    this.taskHistory = new Map();
    this.started = false;
  }

  // Register an agent with the orchestrator
  public registerAgent(agent: BaseAgent): void {
    const role = agent['role'] as AgentRole;
    
    if (this.agents.has(role)) {
      throw new Error(`Agent with role ${role} is already registered`);
    }

    this.agents.set(role, agent);
    agent.setOrchestrator(this);

    // Listen to agent events
    agent.on('statusChange', (data) => this.handleAgentStatusChange(data));
    agent.on('taskCompleted', (data) => this.handleTaskCompleted(data));
    agent.on('taskFailed', (data) => this.handleTaskFailed(data));

    console.log(`✅ Agent registered: ${role}`);
  }

  // Unregister an agent
  public unregisterAgent(role: AgentRole): void {
    const agent = this.agents.get(role);
    if (agent) {
      agent.removeAllListeners();
      this.agents.delete(role);
      console.log(`🔴 Agent unregistered: ${role}`);
    }
  }

  // Get agent by role
  public getAgent(role: AgentRole): BaseAgent | undefined {
    return this.agents.get(role);
  }

  // Route messages between agents
  public routeMessage(message: AgentMessage): void {
    this.messageLog.push(message);
    
    const recipients = Array.isArray(message.to) ? message.to : [message.to];
    
    for (const recipient of recipients) {
      const agent = this.agents.get(recipient);
      
      if (agent) {
        agent.handleMessage(message).catch(error => {
          console.error(`Error handling message in agent ${recipient}:`, error);
          
          if (message.requiresResponse) {
            this.sendErrorResponse(message, error);
          }
        });
      } else {
        console.warn(`No agent found for role: ${recipient}`);
        
        if (message.requiresResponse) {
          this.sendErrorResponse(message, new Error(`Agent ${recipient} not available`));
        }
      }
    }
  }

  // Create and assign a task
  public async createTask(
    name: string,
    description: string,
    assignTo: AgentRole,
    priority: TaskPriority = TaskPriority.MEDIUM,
    dependencies?: string[]
  ): Promise<AgentTask> {
    const task: AgentTask = {
      id: uuidv4(),
      name,
      description,
      assignedTo: assignTo,
      priority,
      status: 'pending',
      dependencies,
      createdAt: new Date()
    };

    // Check if dependencies are completed
    if (dependencies && dependencies.length > 0) {
      const allDependenciesCompleted = dependencies.every(depId => {
        const dep = this.taskHistory.get(depId);
        return dep && dep.status === 'completed';
      });

      if (!allDependenciesCompleted) {
        this.taskQueue.push(task);
        return task;
      }
    }

    // Assign task to agent
    const agent = this.agents.get(assignTo);
    
    if (!agent) {
      throw new Error(`No agent available for role: ${assignTo}`);
    }

    await agent.assignTask(task);
    this.taskHistory.set(task.id, task);
    
    return task;
  }

  // Process task queue
  private async processTaskQueue(): Promise<void> {
    const pendingTasks = [...this.taskQueue];
    this.taskQueue = [];

    for (const task of pendingTasks) {
      // Check dependencies
      if (task.dependencies) {
        const allDependenciesCompleted = task.dependencies.every(depId => {
          const dep = this.taskHistory.get(depId);
          return dep && dep.status === 'completed';
        });

        if (!allDependenciesCompleted) {
          this.taskQueue.push(task);
          continue;
        }
      }

      // Try to assign task
      const agent = this.agents.get(task.assignedTo);
      
      if (agent && agent.getStatus() !== AgentStatus.BUSY) {
        try {
          await agent.assignTask(task);
          this.taskHistory.set(task.id, task);
        } catch (error) {
          console.error(`Failed to assign task ${task.id}:`, error);
          this.taskQueue.push(task);
        }
      } else {
        this.taskQueue.push(task);
      }
    }
  }

  // Handle agent status changes
  private handleAgentStatusChange(data: { role: AgentRole; status: AgentStatus }): void {
    console.log(`📊 Agent ${data.role} status changed to: ${data.status}`);
    
    if (data.status === AgentStatus.IDLE) {
      // Try to process queued tasks
      this.processTaskQueue().catch(error => {
        console.error('Error processing task queue:', error);
      });
    }

    this.emit('agentStatusChange', data);
  }

  // Handle task completion
  private handleTaskCompleted(data: { task: AgentTask; agent: AgentRole }): void {
    console.log(`✅ Task ${data.task.id} completed by ${data.agent}`);
    
    // Check if any queued tasks depend on this one
    this.processTaskQueue().catch(error => {
      console.error('Error processing task queue after completion:', error);
    });

    this.emit('taskCompleted', data);
  }

  // Handle task failure
  private handleTaskFailed(data: { task: AgentTask; agent: AgentRole; error: any }): void {
    console.error(`❌ Task ${data.task.id} failed in ${data.agent}:`, data.error);
    
    // Notify error tracking agent
    const errorAgent = this.agents.get(AgentRole.ERROR);
    if (errorAgent) {
      const errorMessage: AgentMessage = {
        id: uuidv4(),
        type: MessageType.ERROR_NOTIFICATION,
        from: AgentRole.ORCHESTRATOR,
        to: AgentRole.ERROR,
        priority: TaskPriority.HIGH,
        timestamp: new Date(),
        payload: {
          task: data.task,
          agent: data.agent,
          error: data.error
        }
      };
      
      this.routeMessage(errorMessage);
    }

    this.emit('taskFailed', data);
  }

  // Send error response for failed messages
  private sendErrorResponse(originalMessage: AgentMessage, error: Error): void {
    const errorResponse: AgentMessage = {
      id: uuidv4(),
      type: MessageType.ERROR_NOTIFICATION,
      from: AgentRole.ORCHESTRATOR,
      to: originalMessage.from,
      priority: TaskPriority.HIGH,
      timestamp: new Date(),
      correlationId: originalMessage.id,
      payload: {
        originalMessage,
        error: error.message
      }
    };

    this.routeMessage(errorResponse);
  }

  // Get system health status
  public getSystemHealth(): {
    agents: AgentHealthStatus[];
    queuedTasks: number;
    totalMessages: number;
    systemStatus: 'healthy' | 'degraded' | 'critical';
  } {
    const agentHealthStatuses: AgentHealthStatus[] = [];
    
    for (const [role, agent] of this.agents) {
      agentHealthStatuses.push(agent.getHealthStatus());
    }

    const offlineAgents = agentHealthStatuses.filter(a => a.status === AgentStatus.OFFLINE).length;
    const errorAgents = agentHealthStatuses.filter(a => a.status === AgentStatus.ERROR).length;
    
    let systemStatus: 'healthy' | 'degraded' | 'critical' = 'healthy';
    
    if (errorAgents > 0 || offlineAgents > this.agents.size / 2) {
      systemStatus = 'critical';
    } else if (offlineAgents > 0) {
      systemStatus = 'degraded';
    }

    return {
      agents: agentHealthStatuses,
      queuedTasks: this.taskQueue.length,
      totalMessages: this.messageLog.length,
      systemStatus
    };
  }

  // Start the orchestrator
  public start(): void {
    if (this.started) {
      console.warn('Orchestrator is already started');
      return;
    }

    this.started = true;
    console.log('🚀 Agent Orchestrator started');

    // Start health check interval
    setInterval(() => {
      const health = this.getSystemHealth();
      
      if (health.systemStatus !== 'healthy') {
        console.warn(`⚠️ System health status: ${health.systemStatus}`);
      }

      this.emit('healthCheck', health);
    }, 30000); // Every 30 seconds

    // Process any queued tasks
    this.processTaskQueue().catch(error => {
      console.error('Error processing initial task queue:', error);
    });
  }

  // Stop the orchestrator
  public stop(): void {
    if (!this.started) {
      return;
    }

    this.started = false;
    
    // Notify all agents
    for (const [role, agent] of this.agents) {
      agent.setStatus(AgentStatus.OFFLINE);
    }

    console.log('🛑 Agent Orchestrator stopped');
  }

  // Get task history
  public getTaskHistory(): AgentTask[] {
    return Array.from(this.taskHistory.values());
  }

  // Get message log
  public getMessageLog(): AgentMessage[] {
    return [...this.messageLog];
  }
}

// Export singleton instance
export const orchestrator = new AgentOrchestrator();