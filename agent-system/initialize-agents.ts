/**
 * Agent System Initialization and Coordination
 * Reporter Artsistem - Complete Agent Activation
 */

import { orchestrator, AgentRole, TaskPriority } from './core/agent-orchestrator';
import { MemoryAgent } from './agents/memory-agent';
import { BackendAgent } from './agents/backend-agent';
import { ProjectStructureOptimizer } from './agents/project-structure-optimizer';
import * as fs from 'fs';
import * as path from 'path';

// Agent activation phases
interface ActivationPhase {
  phase: number;
  name: string;
  agents: AgentRole[];
  dependencies?: number[];
  parallel: boolean;
}

const ACTIVATION_PHASES: ActivationPhase[] = [
  {
    phase: 1,
    name: 'Core Infrastructure',
    agents: [AgentRole.MEMORY, AgentRole.FILE],
    parallel: true
  },
  {
    phase: 2,
    name: 'Data Layer',
    agents: [AgentRole.BACKEND],
    dependencies: [1],
    parallel: true
  }
];

// Agent factory to create instances
class AgentFactory {
  static createAgent(role: AgentRole): any {
    switch (role) {
      case AgentRole.MEMORY:
        return new MemoryAgent();
      
      case AgentRole.BACKEND:
        return new BackendAgent();
      
      case AgentRole.FILE:
        return new ProjectStructureOptimizer();
      
      // Additional agents would be created here
      default:
        throw new Error(`Unknown agent role: ${role}`);
    }
  }
}

// Agent System Coordinator
export class AgentSystemCoordinator {
  private initialized: boolean = false;
  private activatedAgents: Set<AgentRole> = new Set();
  private systemConfig: any;

  constructor() {
    this.loadSystemConfig();
  }

  private loadSystemConfig(): void {
    const configPath = path.join(process.cwd(), 'agent-system', 'config', 'system.json');
    
    if (fs.existsSync(configPath)) {
      this.systemConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    } else {
      this.systemConfig = {
        maxAgents: 10,
        healthCheckInterval: 30000,
        taskTimeout: 300000, // 5 minutes
        retryAttempts: 3,
        logLevel: 'info'
      };
      
      // Save default config
      const dir = path.dirname(configPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(configPath, JSON.stringify(this.systemConfig, null, 2));
    }
  }

  /**
   * Initialize the complete agent system
   */
  public async initialize(): Promise<void> {
    if (this.initialized) {
      console.log('⚠️ Agent system is already initialized');
      return;
    }

    console.log('🚀 Starting Agent System Initialization...\n');
    console.log('=' .repeat(60));

    try {
      // Start orchestrator
      orchestrator.start();
      console.log('✅ Agent Orchestrator started\n');

      // Activate agents in phases
      for (const phase of ACTIVATION_PHASES) {
        await this.activatePhase(phase);
      }

      // Setup inter-agent communication protocols
      await this.setupCommunicationProtocols();

      // Initialize Turkish business context
      await this.initializeTurkishContext();

      // Setup monitoring and health checks
      this.setupMonitoring();

      this.initialized = true;
      
      console.log('=' .repeat(60));
      console.log('🎉 Agent System Initialization Complete!');
      console.log(`✅ ${this.activatedAgents.size} agents activated and ready`);
      
      // Display system status
      this.displaySystemStatus();

    } catch (error) {
      console.error('❌ Agent system initialization failed:', error);
      await this.shutdown();
      throw error;
    }
  }

  /**
   * Activate a phase of agents
   */
  private async activatePhase(phase: ActivationPhase): Promise<void> {
    console.log(`\n📍 Phase ${phase.phase}: ${phase.name}`);
    console.log('-' .repeat(40));

    // Check dependencies
    if (phase.dependencies) {
      for (const dep of phase.dependencies) {
        const depPhase = ACTIVATION_PHASES.find(p => p.phase === dep);
        if (depPhase) {
          const allActivated = depPhase.agents.every(agent => 
            this.activatedAgents.has(agent)
          );
          
          if (!allActivated) {
            throw new Error(`Phase ${phase.phase} depends on incomplete phase ${dep}`);
          }
        }
      }
    }

    // Activate agents
    if (phase.parallel) {
      // Activate in parallel
      const promises = phase.agents.map(role => this.activateAgent(role));
      await Promise.all(promises);
    } else {
      // Activate sequentially
      for (const role of phase.agents) {
        await this.activateAgent(role);
      }
    }
  }

  /**
   * Activate a single agent
   */
  private async activateAgent(role: AgentRole): Promise<void> {
    try {
      console.log(`  🔄 Activating ${role} agent...`);
      
      // Skip if already activated
      if (this.activatedAgents.has(role)) {
        console.log(`  ⚠️ ${role} agent already activated`);
        return;
      }

      // Create agent instance
      const agent = AgentFactory.createAgent(role);
      
      // Register with orchestrator
      orchestrator.registerAgent(agent);
      
      // Mark as activated
      this.activatedAgents.add(role);
      
      console.log(`  ✅ ${role} agent activated`);

      // Send initialization task
      await this.sendInitializationTask(role);

    } catch (error) {
      console.error(`  ❌ Failed to activate ${role} agent:`, error);
      
      // For critical agents, throw error
      if ([AgentRole.MEMORY, AgentRole.FILE].includes(role)) {
        throw error;
      }
      
      // For non-critical agents, log warning
      console.warn(`  ⚠️ Continuing without ${role} agent`);
    }
  }

  /**
   * Send initialization task to newly activated agent
   */
  private async sendInitializationTask(role: AgentRole): Promise<void> {
    const initTasks: { [key: string]: any } = {
      [AgentRole.MEMORY]: {
        name: 'retrieve_context',
        description: 'initial_load'
      },
      [AgentRole.BACKEND]: {
        name: 'run_tests',
        description: { command: 'npm run test:api' }
      },
      [AgentRole.FILE]: {
        name: 'analyze_structure',
        description: 'initial_project_analysis'
      }
    };

    const taskConfig = initTasks[role];
    if (taskConfig) {
      try {
        await orchestrator.createTask(
          taskConfig.name,
          taskConfig.description,
          role,
          TaskPriority.LOW
        );
      } catch (error) {
        console.warn(`  ⚠️ Initialization task for ${role} failed:`, error);
      }
    }
  }

  /**
   * Setup communication protocols between agents
   */
  private async setupCommunicationProtocols(): Promise<void> {
    console.log('\n🔗 Setting up Agent Communication Protocols...');
    
    const protocols = [
      {
        name: 'Memory Sync Protocol',
        description: 'Synchronizes context across all agents',
        frequency: 60000 // Every minute
      },
      {
        name: 'Error Escalation Protocol',
        description: 'Routes errors to appropriate handlers',
        frequency: 0 // Event-driven
      },
      {
        name: 'Task Handoff Protocol',
        description: 'Manages task transitions between agents',
        frequency: 0 // Event-driven
      },
      {
        name: 'Health Check Protocol',
        description: 'Monitors agent health and performance',
        frequency: 30000 // Every 30 seconds
      }
    ];

    for (const protocol of protocols) {
      console.log(`  📡 ${protocol.name}: ${protocol.description}`);
      
      if (protocol.frequency > 0) {
        // Setup recurring protocol
        setInterval(() => {
          this.executeProtocol(protocol.name);
        }, protocol.frequency);
      }
    }

    console.log('  ✅ Communication protocols established');
  }

  /**
   * Execute a communication protocol
   */
  private executeProtocol(protocolName: string): void {
    switch (protocolName) {
      case 'Memory Sync Protocol':
        // Sync memory across agents
        orchestrator.createTask(
          'sync_memory',
          'periodic_sync',
          AgentRole.MEMORY,
          TaskPriority.LOW
        );
        break;
      
      case 'Health Check Protocol':
        // Check system health
        const health = orchestrator.getSystemHealth();
        if (health.systemStatus !== 'healthy') {
          console.warn(`⚠️ System health: ${health.systemStatus}`);
        }
        break;
    }
  }

  /**
   * Initialize Turkish business context
   */
  private async initializeTurkishContext(): Promise<void> {
    console.log('\n🇹🇷 Initializing Turkish Business Context...');
    
    // Store Turkish business context in memory agent
    const turkishContext = {
      currency: {
        rates: { USD: 34.25, EUR: 37.80 },
        lastUpdated: new Date()
      },
      taxation: {
        KDV: 20,
        OTV: 18,
        stopaj: 15
      },
      compliance: [
        'VKN validation active',
        'E-invoice integration ready',
        'Turkish accounting standards loaded'
      ],
      localization: {
        dateFormat: 'DD.MM.YYYY',
        numberFormat: 'tr-TR',
        currency: 'TRY'
      }
    };

    // Store in memory agent if active
    if (this.activatedAgents.has(AgentRole.MEMORY)) {
      await orchestrator.createTask(
        'update_codebase_state',
        JSON.stringify({ key: 'turkish_business', data: turkishContext }),
        AgentRole.MEMORY,
        TaskPriority.HIGH
      );
    }

    console.log('  ✅ Turkish business context initialized');
  }

  /**
   * Setup monitoring and health checks
   */
  private setupMonitoring(): void {
    console.log('\n📊 Setting up Monitoring & Health Checks...');
    
    // Monitor orchestrator events
    orchestrator.on('taskCompleted', (data) => {
      console.log(`  ✅ Task completed: ${data.task.name} by ${data.agent}`);
    });

    orchestrator.on('taskFailed', (data) => {
      console.error(`  ❌ Task failed: ${data.task.name} in ${data.agent}`);
    });

    orchestrator.on('agentStatusChange', (data) => {
      if (data.status === 'error' || data.status === 'offline') {
        console.warn(`  ⚠️ Agent ${data.role} status: ${data.status}`);
      }
    });

    console.log('  ✅ Monitoring system active');
  }

  /**
   * Display system status
   */
  private displaySystemStatus(): void {
    const health = orchestrator.getSystemHealth();
    
    console.log('\n📊 System Status Dashboard');
    console.log('=' .repeat(60));
    console.log(`System Health: ${health.systemStatus.toUpperCase()}`);
    console.log(`Active Agents: ${this.activatedAgents.size}/${ACTIVATION_PHASES.flatMap(p => p.agents).length}`);
    console.log(`Queued Tasks: ${health.queuedTasks}`);
    console.log(`Total Messages: ${health.totalMessages}`);
    
    console.log('\nAgent Status:');
    for (const agent of health.agents) {
      const statusIcon = agent.status === 'idle' ? '🟢' : 
                        agent.status === 'processing' ? '🟡' : 
                        agent.status === 'error' ? '🔴' : '⚫';
      console.log(`  ${statusIcon} ${agent.agentRole}: ${agent.status} (${agent.currentTasks} tasks)`);
    }
  }

  /**
   * Create a complex task that requires multiple agents
   */
  public async createComplexTask(
    taskName: string,
    description: string,
    requiredAgents: AgentRole[],
    priority: TaskPriority = TaskPriority.MEDIUM
  ): Promise<string[]> {
    const taskIds: string[] = [];
    
    console.log(`\n🎯 Creating complex task: ${taskName}`);
    console.log(`  Required agents: ${requiredAgents.join(', ')}`);

    // Create tasks for each agent with dependencies
    let previousTaskId: string | undefined;
    
    for (const agent of requiredAgents) {
      const task = await orchestrator.createTask(
        taskName,
        description,
        agent,
        priority,
        previousTaskId ? [previousTaskId] : undefined
      );
      
      taskIds.push(task.id);
      previousTaskId = task.id;
      
      console.log(`  📋 Task ${task.id} assigned to ${agent}`);
    }

    return taskIds;
  }

  /**
   * Execute project optimization workflow
   */
  public async executeProjectOptimizationWorkflow(): Promise<void> {
    console.log(`\n⚡ Executing Project Optimization Workflow`);
    
    // Step 1: Analyze project structure
    await orchestrator.createTask(
      'analyze_structure',
      'Complete project structure analysis',
      AgentRole.FILE,
      TaskPriority.HIGH
    );
    
    // Step 2: Optimize large files
    await orchestrator.createTask(
      'optimize_large_files',
      'Split and optimize large files',
      AgentRole.FILE,
      TaskPriority.MEDIUM
    );
    
    // Step 3: Organize Turkish business modules
    await orchestrator.createTask(
      'organize_turkish_modules',
      'Organize Turkish business logic modules',
      AgentRole.FILE,
      TaskPriority.MEDIUM
    );
    
    // Step 4: Generate documentation
    await orchestrator.createTask(
      'generate_documentation',
      'Generate project documentation',
      AgentRole.FILE,
      TaskPriority.LOW
    );
  }

  /**
   * Get agent performance metrics
   */
  public getPerformanceMetrics(): any {
    const metrics: any = {
      agents: {},
      tasks: {
        total: orchestrator.getTaskHistory().length,
        completed: orchestrator.getTaskHistory().filter(t => t.status === 'completed').length,
        failed: orchestrator.getTaskHistory().filter(t => t.status === 'failed').length,
        pending: orchestrator.getTaskHistory().filter(t => t.status === 'pending').length
      },
      performance: {}
    };

    // Calculate per-agent metrics
    for (const task of orchestrator.getTaskHistory()) {
      const agent = task.assignedTo as string;
      
      if (!metrics.agents[agent]) {
        metrics.agents[agent] = {
          tasksCompleted: 0,
          tasksFailed: 0,
          totalTime: 0,
          averageTime: 0
        };
      }

      if (task.status === 'completed') {
        metrics.agents[agent].tasksCompleted++;
        metrics.agents[agent].totalTime += task.actualTime || 0;
      } else if (task.status === 'failed') {
        metrics.agents[agent].tasksFailed++;
      }
    }

    // Calculate averages
    for (const agent in metrics.agents) {
      const agentMetrics = metrics.agents[agent];
      if (agentMetrics.tasksCompleted > 0) {
        agentMetrics.averageTime = agentMetrics.totalTime / agentMetrics.tasksCompleted;
      }
    }

    return metrics;
  }

  /**
   * Shutdown the agent system gracefully
   */
  public async shutdown(): Promise<void> {
    console.log('\n🛑 Shutting down Agent System...');
    
    // Stop orchestrator
    orchestrator.stop();
    
    // Cleanup agents
    for (const agent of this.activatedAgents) {
      orchestrator.unregisterAgent(agent);
    }
    
    this.activatedAgents.clear();
    this.initialized = false;
    
    console.log('✅ Agent System shutdown complete');
  }
}

// Create and export singleton instance
export const agentSystem = new AgentSystemCoordinator();

// Auto-initialize if running directly
if (require.main === module) {
  (async () => {
    try {
      await agentSystem.initialize();
      
      // Example: Create a complex task for project structure optimization
      await agentSystem.createComplexTask(
        'optimize_project_structure',
        'Analyze and optimize Reporter Artsistem project structure',
        [
          AgentRole.FILE,
          AgentRole.MEMORY,
          AgentRole.BACKEND
        ],
        TaskPriority.HIGH
      );

      // Display metrics after some time
      setTimeout(() => {
        console.log('\n📈 Performance Metrics:');
        console.log(JSON.stringify(agentSystem.getPerformanceMetrics(), null, 2));
      }, 10000);

    } catch (error) {
      console.error('Failed to initialize agent system:', error);
      process.exit(1);
    }
  })();
}