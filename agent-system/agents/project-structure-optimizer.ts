/**
 * Project Structure Optimizer Agent
 * Specialized agent for organizing and optimizing the Reporter Artsistem project structure
 */

import { BaseAgent, AgentRole, AgentCapabilities, AgentTask, AgentMessage, MessageType, TaskPriority } from '../core/agent-orchestrator';
import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';

const readdir = promisify(fs.readdir);
const stat = promisify(fs.stat);
const mkdir = promisify(fs.mkdir);
const copyFile = promisify(fs.copyFile);
const rename = promisify(fs.rename);
const readFile = promisify(fs.readFile);
const writeFile = promisify(fs.writeFile);

interface FileInfo {
  path: string;
  name: string;
  size: number;
  type: 'file' | 'directory';
  extension?: string;
  lines?: number;
  isLarge?: boolean;
  category?: string;
  dependencies?: string[];
}

interface DirectoryStructure {
  name: string;
  path: string;
  files: FileInfo[];
  subdirectories: DirectoryStructure[];
  totalSize: number;
  fileCount: number;
}

interface OptimizationPlan {
  id: string;
  type: 'split_file' | 'move_file' | 'create_directory' | 'merge_files' | 'create_index';
  description: string;
  source: string;
  target: string;
  reason: string;
  priority: number;
  estimatedImpact: 'low' | 'medium' | 'high';
}

interface ProjectConfig {
  projectRoot: string;
  excludePatterns: string[];
  largeFileThreshold: number; // lines
  maxFilesPerDirectory: number;
  turkishBusinessModules: string[];
  agentWorkingDirectories: string[];
}

export class ProjectStructureOptimizer extends BaseAgent {
  private projectConfig: ProjectConfig;
  private currentStructure?: DirectoryStructure;
  private optimizationPlans: OptimizationPlan[] = [];
  private backupDirectory: string;

  constructor() {
    const capabilities: AgentCapabilities = {
      role: AgentRole.FILE,
      name: 'Project Structure Optimizer',
      description: 'Analyzes and optimizes project file structure for efficiency and maintainability',
      capabilities: [
        'File structure analysis',
        'Large file chunking',
        'Directory optimization',
        'Turkish business module organization',
        'Documentation generation',
        'Agent integration preparation',
        'Automated backup and rollback',
        'Dependency mapping'
      ],
      supportedMessageTypes: [
        MessageType.TASK_ASSIGNMENT,
        MessageType.RESOURCE_REQUEST,
        MessageType.COORDINATION_SYNC,
        MessageType.COMPLETION_REPORT
      ],
      maxConcurrentTasks: 2,
      specializations: ['file-system', 'project-organization', 'turkish-business', 'agent-integration']
    };

    super(AgentRole.FILE, capabilities);
    
    this.projectConfig = this.loadProjectConfig();
    this.backupDirectory = path.join(this.projectConfig.projectRoot, '.backups');
  }

  private loadProjectConfig(): ProjectConfig {
    return {
      projectRoot: process.cwd(),
      excludePatterns: [
        'node_modules',
        '.git',
        'dist',
        'build',
        '*.log',
        '.env*',
        '.cache',
        'coverage'
      ],
      largeFileThreshold: 500, // lines
      maxFilesPerDirectory: 20,
      turkishBusinessModules: [
        'kdv-calculation',
        'currency-conversion',
        'vkn-validation',
        'invoice-numbering',
        'turkish-localization',
        'erp-integration'
      ],
      agentWorkingDirectories: [
        'agents',
        'core',
        'services',
        'shared',
        'utils',
        'types'
      ]
    };
  }

  public async processTask(task: AgentTask): Promise<any> {
    switch (task.name) {
      case 'analyze_structure':
        return this.analyzeProjectStructure();
      
      case 'optimize_large_files':
        return this.optimizeLargeFiles();
      
      case 'reorganize_directories':
        return this.reorganizeDirectoriesTask();
      
      case 'organize_turkish_modules':
        return this.organizeTurkishBusinessModules();
      
      case 'generate_documentation':
        return this.generateDocumentation();
      
      case 'prepare_agent_structure':
        return this.prepareAgentStructure();
      
      case 'create_backup':
        return this.createBackup();
      
      case 'apply_optimizations':
        return this.applyOptimizations();
      
      case 'rollback_changes':
        return this.rollbackChanges(task.description);
      
      case 'generate_dependency_map':
        return this.generateDependencyMap();
      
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
      
      default:
        console.warn(`Unhandled message type: ${message.type}`);
    }
  }

  public validateTask(task: AgentTask): boolean {
    const validTasks = [
      'analyze_structure',
      'optimize_large_files',
      'reorganize_directories',
      'organize_turkish_modules',
      'generate_documentation',
      'prepare_agent_structure',
      'create_backup',
      'apply_optimizations',
      'rollback_changes',
      'generate_dependency_map'
    ];
    
    return validTasks.includes(task.name);
  }

  private async analyzeProjectStructure(): Promise<any> {
    console.log('🔍 Analyzing project structure...');
    
    this.currentStructure = await this.scanDirectory(this.projectConfig.projectRoot);
    
    // Identify issues
    const issues = this.identifyStructuralIssues(this.currentStructure);
    
    // Generate optimization plans
    this.optimizationPlans = this.generateOptimizationPlans(issues);
    
    return {
      success: true,
      structure: this.currentStructure,
      issues: issues,
      optimizationPlans: this.optimizationPlans.length,
      recommendations: this.generateRecommendations()
    };
  }

  private async scanDirectory(dirPath: string): Promise<DirectoryStructure> {
    const stats = await stat(dirPath);
    const name = path.basename(dirPath);
    
    if (!stats.isDirectory()) {
      throw new Error(`${dirPath} is not a directory`);
    }

    const structure: DirectoryStructure = {
      name,
      path: dirPath,
      files: [],
      subdirectories: [],
      totalSize: 0,
      fileCount: 0
    };

    try {
      const entries = await readdir(dirPath);
      
      for (const entry of entries) {
        const entryPath = path.join(dirPath, entry);
        
        // Skip excluded patterns
        if (this.shouldExclude(entry)) {
          continue;
        }

        const entryStats = await stat(entryPath);
        
        if (entryStats.isDirectory()) {
          const subdirectory = await this.scanDirectory(entryPath);
          structure.subdirectories.push(subdirectory);
          structure.totalSize += subdirectory.totalSize;
          structure.fileCount += subdirectory.fileCount;
        } else {
          const fileInfo = await this.analyzeFile(entryPath, entryStats);
          structure.files.push(fileInfo);
          structure.totalSize += fileInfo.size;
          structure.fileCount += 1;
        }
      }
    } catch (error) {
      console.warn(`Error reading directory ${dirPath}:`, error);
    }

    return structure;
  }

  private async analyzeFile(filePath: string, stats: fs.Stats): Promise<FileInfo> {
    const name = path.basename(filePath);
    const extension = path.extname(filePath);
    
    const fileInfo: FileInfo = {
      path: filePath,
      name,
      size: stats.size,
      type: 'file',
      extension
    };

    // Count lines for text files
    if (this.isTextFile(extension)) {
      try {
        const content = await readFile(filePath, 'utf8');
        fileInfo.lines = content.split('\n').length;
        fileInfo.isLarge = fileInfo.lines > this.projectConfig.largeFileThreshold;
        fileInfo.category = this.categorizeFile(filePath, extension);
        fileInfo.dependencies = await this.extractDependencies(filePath, content);
      } catch (error) {
        console.warn(`Error analyzing file ${filePath}:`, error);
      }
    }

    return fileInfo;
  }

  private shouldExclude(entry: string): boolean {
    return this.projectConfig.excludePatterns.some(pattern => {
      if (pattern.includes('*')) {
        const regex = new RegExp(pattern.replace(/\*/g, '.*'));
        return regex.test(entry);
      }
      return entry.includes(pattern);
    });
  }

  private isTextFile(extension: string): boolean {
    const textExtensions = ['.ts', '.js', '.tsx', '.jsx', '.json', '.md', '.txt', '.sql', '.css', '.scss', '.html', '.xml', '.yaml', '.yml'];
    return textExtensions.includes(extension.toLowerCase());
  }

  private categorizeFile(filePath: string, extension: string): string {
    const relativePath = path.relative(this.projectConfig.projectRoot, filePath);
    
    if (relativePath.includes('test') || relativePath.includes('spec')) {
      return 'test';
    }
    
    if (relativePath.includes('config') || extension === '.json') {
      return 'config';
    }
    
    if (extension === '.md' || extension === '.txt') {
      return 'documentation';
    }
    
    if (extension === '.ts' || extension === '.js') {
      if (relativePath.includes('agent')) return 'agent';
      if (relativePath.includes('service')) return 'service';
      if (relativePath.includes('util')) return 'utility';
      if (relativePath.includes('type')) return 'types';
      if (relativePath.includes('turkish') || relativePath.includes('business')) return 'turkish-business';
      return 'source';
    }
    
    if (extension === '.sql') {
      return 'database';
    }
    
    return 'other';
  }

  private async extractDependencies(filePath: string, content: string): Promise<string[]> {
    const dependencies: string[] = [];
    
    // Extract import statements
    const importRegex = /import.*from\s+['"`]([^'"`]+)['"`]/g;
    let match;
    
    while ((match = importRegex.exec(content)) !== null) {
      const importPath = match[1];
      
      // Convert relative imports to absolute paths
      if (importPath.startsWith('.')) {
        const absolutePath = path.resolve(path.dirname(filePath), importPath);
        dependencies.push(absolutePath);
      } else {
        dependencies.push(importPath);
      }
    }
    
    return dependencies;
  }

  private identifyStructuralIssues(structure: DirectoryStructure): any[] {
    const issues: any[] = [];
    
    this.findLargeFiles(structure, issues);
    this.findOverpopulatedDirectories(structure, issues);
    this.findMisplacedFiles(structure, issues);
    this.findDuplicateFiles(structure, issues);
    
    return issues;
  }

  private findLargeFiles(structure: DirectoryStructure, issues: any[]): void {
    // Check files in current directory
    for (const file of structure.files) {
      if (file.isLarge && file.lines && file.lines > this.projectConfig.largeFileThreshold) {
        issues.push({
          type: 'large_file',
          file: file.path,
          lines: file.lines,
          recommendation: 'Split into smaller modules'
        });
      }
    }
    
    // Recursively check subdirectories
    for (const subdir of structure.subdirectories) {
      this.findLargeFiles(subdir, issues);
    }
  }

  private findOverpopulatedDirectories(structure: DirectoryStructure, issues: any[]): void {
    if (structure.files.length > this.projectConfig.maxFilesPerDirectory) {
      issues.push({
        type: 'overpopulated_directory',
        directory: structure.path,
        fileCount: structure.files.length,
        recommendation: 'Organize files into subdirectories'
      });
    }
    
    // Recursively check subdirectories
    for (const subdir of structure.subdirectories) {
      this.findOverpopulatedDirectories(subdir, issues);
    }
  }

  private findMisplacedFiles(structure: DirectoryStructure, issues: any[]): void {
    for (const file of structure.files) {
      const expectedCategory = this.categorizeFile(file.path, file.extension || '');
      const currentDir = path.basename(structure.path);
      
      // Check if file is in wrong directory based on its category
      if (expectedCategory === 'test' && !currentDir.includes('test')) {
        issues.push({
          type: 'misplaced_file',
          file: file.path,
          currentLocation: structure.path,
          suggestedLocation: 'tests directory',
          recommendation: 'Move to appropriate test directory'
        });
      }
      
      if (expectedCategory === 'config' && !currentDir.includes('config')) {
        issues.push({
          type: 'misplaced_file',
          file: file.path,
          currentLocation: structure.path,
          suggestedLocation: 'config directory',
          recommendation: 'Move to config directory'
        });
      }
    }
    
    // Recursively check subdirectories
    for (const subdir of structure.subdirectories) {
      this.findMisplacedFiles(subdir, issues);
    }
  }

  private findDuplicateFiles(structure: DirectoryStructure, issues: any[]): void {
    const fileNames = new Map<string, string[]>();
    
    // Collect all file names and their paths
    this.collectFileNames(structure, fileNames);
    
    // Find duplicates
    for (const [name, paths] of fileNames) {
      if (paths.length > 1) {
        issues.push({
          type: 'duplicate_files',
          fileName: name,
          locations: paths,
          recommendation: 'Review and consolidate duplicate files'
        });
      }
    }
  }

  private collectFileNames(structure: DirectoryStructure, fileNames: Map<string, string[]>): void {
    for (const file of structure.files) {
      if (!fileNames.has(file.name)) {
        fileNames.set(file.name, []);
      }
      fileNames.get(file.name)!.push(file.path);
    }
    
    for (const subdir of structure.subdirectories) {
      this.collectFileNames(subdir, fileNames);
    }
  }

  private generateOptimizationPlans(issues: any[]): OptimizationPlan[] {
    const plans: OptimizationPlan[] = [];
    let planId = 1;
    
    for (const issue of issues) {
      switch (issue.type) {
        case 'large_file':
          plans.push({
            id: `opt-${planId++}`,
            type: 'split_file',
            description: `Split large file (${issue.lines} lines)`,
            source: issue.file,
            target: this.generateChunkPaths(issue.file),
            reason: 'File exceeds recommended size limit',
            priority: issue.lines > 1000 ? 1 : 2,
            estimatedImpact: issue.lines > 1000 ? 'high' : 'medium'
          });
          break;
          
        case 'overpopulated_directory':
          plans.push({
            id: `opt-${planId++}`,
            type: 'create_directory',
            description: `Organize ${issue.fileCount} files into subdirectories`,
            source: issue.directory,
            target: this.generateSubdirectories(issue.directory),
            reason: 'Directory contains too many files',
            priority: 2,
            estimatedImpact: 'medium'
          });
          break;
          
        case 'misplaced_file':
          plans.push({
            id: `opt-${planId++}`,
            type: 'move_file',
            description: `Move ${path.basename(issue.file)} to ${issue.suggestedLocation}`,
            source: issue.file,
            target: this.generateTargetPath(issue.file, issue.suggestedLocation),
            reason: 'File is in wrong directory category',
            priority: 3,
            estimatedImpact: 'low'
          });
          break;
      }
    }
    
    return plans;
  }

  private generateChunkPaths(filePath: string): string {
    const dir = path.dirname(filePath);
    const name = path.basename(filePath, path.extname(filePath));
    const ext = path.extname(filePath);
    
    return path.join(dir, `${name}-chunks/index${ext}`);
  }

  private generateSubdirectories(dirPath: string): string {
    return JSON.stringify([
      path.join(dirPath, 'components'),
      path.join(dirPath, 'services'),
      path.join(dirPath, 'utilities'),
      path.join(dirPath, 'types')
    ]);
  }

  private generateTargetPath(filePath: string, suggestedLocation: string): string {
    const fileName = path.basename(filePath);
    const projectRoot = this.projectConfig.projectRoot;
    
    if (suggestedLocation.includes('test')) {
      return path.join(projectRoot, 'tests', fileName);
    }
    
    if (suggestedLocation.includes('config')) {
      return path.join(projectRoot, 'config', fileName);
    }
    
    return path.join(projectRoot, 'misc', fileName);
  }

  private generateRecommendations(): string[] {
    const recommendations: string[] = [];
    
    if (this.optimizationPlans.length > 0) {
      recommendations.push(`Found ${this.optimizationPlans.length} optimization opportunities`);
      
      const highPriorityPlans = this.optimizationPlans.filter(p => p.priority === 1);
      if (highPriorityPlans.length > 0) {
        recommendations.push(`${highPriorityPlans.length} high-priority optimizations recommended`);
      }
      
      const largeFiles = this.optimizationPlans.filter(p => p.type === 'split_file');
      if (largeFiles.length > 0) {
        recommendations.push(`${largeFiles.length} large files should be split into smaller modules`);
      }
    }
    
    recommendations.push('Consider implementing consistent naming conventions');
    recommendations.push('Organize Turkish business logic into dedicated modules');
    recommendations.push('Create agent-specific working directories');
    
    return recommendations;
  }

  private async reorganizeDirectoriesTask(): Promise<any> {
    console.log('📁 Reorganizing directories...');
    
    if (!this.currentStructure) {
      throw new Error('Project structure must be analyzed first');
    }
    
    const reorganizationPlans = this.optimizationPlans.filter(p => p.type === 'create_directory');
    const results: any[] = [];
    
    for (const plan of reorganizationPlans) {
      try {
        const result = await this.applyOptimizationPlan(plan);
        results.push({
          plan: plan.id,
          success: true,
          result
        });
      } catch (error) {
        results.push({
          plan: plan.id,
          success: false,
          error: (error as Error).message
        });
      }
    }
    
    return {
      success: true,
      reorganizedDirectories: results.filter(r => r.success).length,
      results
    };
  }

  private async optimizeLargeFiles(): Promise<any> {
    console.log('📄 Optimizing large files...');
    
    const largeFileOptimizations = this.optimizationPlans.filter(p => p.type === 'split_file');
    const results: any[] = [];
    
    for (const optimization of largeFileOptimizations) {
      try {
        const result = await this.splitLargeFile(optimization.source);
        results.push({
          file: optimization.source,
          success: true,
          chunks: result.chunks,
          indexFile: result.indexFile
        });
      } catch (error) {
        results.push({
          file: optimization.source,
          success: false,
          error: (error as Error).message
        });
      }
    }
    
    return {
      success: true,
      optimizedFiles: results.length,
      results
    };
  }

  private async splitLargeFile(filePath: string): Promise<any> {
    const content = await readFile(filePath, 'utf8');
    const lines = content.split('\n');
    
    const dir = path.dirname(filePath);
    const name = path.basename(filePath, path.extname(filePath));
    const ext = path.extname(filePath);
    
    // Create chunks directory
    const chunksDir = path.join(dir, `${name}-chunks`);
    await mkdir(chunksDir, { recursive: true });
    
    // Analyze file structure to determine logical chunks
    const chunks = this.analyzeFileForChunking(lines, ext);
    const chunkFiles: string[] = [];
    
    // Create chunk files
    for (let i = 0; i < chunks.length; i++) {
      const chunkName = chunks[i].name || `chunk-${i + 1}`;
      const chunkPath = path.join(chunksDir, `${chunkName}${ext}`);
      const chunkContent = chunks[i].lines.join('\n');
      
      await writeFile(chunkPath, chunkContent);
      chunkFiles.push(chunkPath);
    }
    
    // Create index file
    const indexPath = path.join(chunksDir, `index${ext}`);
    const indexContent = this.generateIndexFile(chunks, ext);
    await writeFile(indexPath, indexContent);
    
    return {
      chunks: chunkFiles,
      indexFile: indexPath,
      originalFile: filePath
    };
  }

  private analyzeFileForChunking(lines: string[], extension: string): any[] {
    const chunks: any[] = [];
    
    if (extension === '.ts' || extension === '.js') {
      return this.chunkTypeScriptFile(lines);
    }
    
    // Default chunking by line count
    const chunkSize = 100;
    for (let i = 0; i < lines.length; i += chunkSize) {
      chunks.push({
        name: `part-${Math.floor(i / chunkSize) + 1}`,
        lines: lines.slice(i, i + chunkSize)
      });
    }
    
    return chunks;
  }

  private chunkTypeScriptFile(lines: string[]): any[] {
    const chunks: any[] = [];
    let currentChunk: string[] = [];
    let currentChunkName = 'imports';
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Detect class definitions
      if (line.includes('export class') || line.includes('class ')) {
        if (currentChunk.length > 0) {
          chunks.push({ name: currentChunkName, lines: [...currentChunk] });
          currentChunk = [];
        }
        currentChunkName = this.extractClassName(line);
      }
      
      // Detect interface definitions
      else if (line.includes('export interface') || line.includes('interface ')) {
        if (currentChunk.length > 0) {
          chunks.push({ name: currentChunkName, lines: [...currentChunk] });
          currentChunk = [];
        }
        currentChunkName = this.extractInterfaceName(line);
      }
      
      // Detect function definitions
      else if (line.includes('export function') || line.includes('function ')) {
        if (currentChunk.length > 0 && currentChunk.length > 10) {
          chunks.push({ name: currentChunkName, lines: [...currentChunk] });
          currentChunk = [];
        }
        if (currentChunk.length === 0) {
          currentChunkName = this.extractFunctionName(line);
        }
      }
      
      currentChunk.push(line);
    }
    
    // Add remaining lines
    if (currentChunk.length > 0) {
      chunks.push({ name: currentChunkName, lines: currentChunk });
    }
    
    return chunks;
  }

  private extractClassName(line: string): string {
    const match = line.match(/class\s+(\w+)/);
    return match ? match[1].toLowerCase() : 'class';
  }

  private extractInterfaceName(line: string): string {
    const match = line.match(/interface\s+(\w+)/);
    return match ? match[1].toLowerCase() : 'interface';
  }

  private extractFunctionName(line: string): string {
    const match = line.match(/function\s+(\w+)/);
    return match ? match[1].toLowerCase() : 'functions';
  }

  private generateIndexFile(chunks: any[], extension: string): string {
    if (extension === '.ts' || extension === '.js') {
      const exports = chunks
        .map(chunk => `export * from './${chunk.name}';`)
        .join('\n');
      
      return `/**
 * Auto-generated index file
 * Created by Project Structure Optimizer
 */

${exports}
`;
    }
    
    return chunks.map((chunk, index) => `// Chunk ${index + 1}: ${chunk.name}`).join('\n');
  }

  private async organizeTurkishBusinessModules(): Promise<any> {
    console.log('🇹🇷 Organizing Turkish business modules...');
    
    // Create Turkish business directory structure
    const turkishDir = path.join(this.projectConfig.projectRoot, 'turkish-business');
    await mkdir(turkishDir, { recursive: true });
    
    // Create subdirectories for each module
    const moduleDirectories: string[] = [];
    for (const module of this.projectConfig.turkishBusinessModules) {
      const moduleDir = path.join(turkishDir, module);
      await mkdir(moduleDir, { recursive: true });
      moduleDirectories.push(moduleDir);
      
      // Create module structure
      await this.createTurkishModuleStructure(moduleDir, module);
    }
    
    // Create main Turkish business index
    const indexContent = this.generateTurkishBusinessIndex();
    await writeFile(path.join(turkishDir, 'index.ts'), indexContent);
    
    return {
      success: true,
      turkishDirectory: turkishDir,
      modules: moduleDirectories,
      indexFile: path.join(turkishDir, 'index.ts')
    };
  }

  private async createTurkishModuleStructure(moduleDir: string, moduleName: string): Promise<void> {
    // Create module subdirectories
    const subdirs = ['types', 'services', 'utils', 'tests'];
    for (const subdir of subdirs) {
      await mkdir(path.join(moduleDir, subdir), { recursive: true });
    }
    
    // Create module index
    const moduleIndex = `/**
 * ${moduleName} module
 * Turkish business logic implementation
 */

export * from './types';
export * from './services';
export * from './utils';
`;
    
    await writeFile(path.join(moduleDir, 'index.ts'), moduleIndex);
    
    // Create types file
    const typesContent = this.generateTurkishModuleTypes(moduleName);
    await writeFile(path.join(moduleDir, 'types', 'index.ts'), typesContent);
    
    // Create service file
    const serviceContent = this.generateTurkishModuleService(moduleName);
    await writeFile(path.join(moduleDir, 'services', 'index.ts'), serviceContent);
    
    // Create utils file
    const utilsContent = this.generateTurkishModuleUtils(moduleName);
    await writeFile(path.join(moduleDir, 'utils', 'index.ts'), utilsContent);
  }

  private generateTurkishBusinessIndex(): string {
    return `/**
 * Turkish Business Logic Main Index
 * Reporter Artsistem - Turkish Business Reporting System
 */

${this.projectConfig.turkishBusinessModules.map(module => 
  `export * from './${module}';`
).join('\n')}

// Common Turkish business utilities
export * from './common/currency';
export * from './common/validation';
export * from './common/formatting';
`;
  }

  private generateTurkishModuleTypes(moduleName: string): string {
    const moduleTemplates: { [key: string]: string } = {
      'kdv-calculation': `
export interface KDVCalculation {
  netAmount: number;
  kdvRate: number;
  kdvAmount: number;
  totalAmount: number;
  currency: 'TRY' | 'USD' | 'EUR';
}

export interface KDVRate {
  standard: number;
  reduced: number;
  special: number;
}`,
      
      'currency-conversion': `
export interface CurrencyRate {
  currency: 'USD' | 'EUR' | 'GBP';
  rate: number;
  lastUpdated: Date;
}

export interface ConversionResult {
  originalAmount: number;
  convertedAmount: number;
  fromCurrency: string;
  toCurrency: string;
  rate: number;
}`,
      
      'vkn-validation': `
export interface VKNValidationResult {
  isValid: boolean;
  vkn: string;
  errors: string[];
}

export interface CompanyInfo {
  vkn: string;
  name: string;
  address: string;
  isActive: boolean;
}`
    };
    
    return moduleTemplates[moduleName] || `
export interface ${moduleName.charAt(0).toUpperCase() + moduleName.slice(1).replace('-', '')}Config {
  // Module-specific configuration
}`;
  }

  private generateTurkishModuleService(moduleName: string): string {
    return `/**
 * ${moduleName} service implementation
 */

export class ${moduleName.charAt(0).toUpperCase() + moduleName.slice(1).replace('-', '')}Service {
  // Service implementation
}`;
  }

  private generateTurkishModuleUtils(moduleName: string): string {
    return `/**
 * ${moduleName} utility functions
 */

export const ${moduleName.replace('-', '')}Utils = {
  // Utility functions
};`;
  }

  private async prepareAgentStructure(): Promise<any> {
    console.log('🤖 Preparing agent-optimized structure...');
    
    const agentStructure = {
      'agents': {
        'backend-agent': ['routes', 'middleware', 'services'],
        'frontend-agent': ['components', 'pages', 'hooks'],
        'database-agent': ['migrations', 'queries', 'models'],
        'memory-agent': ['storage', 'cache', 'sessions']
      },
      'shared': ['types', 'utils', 'constants'],
      'services': ['sync', 'api', 'business'],
      'config': ['environment', 'database', 'agents']
    };
    
    const createdDirectories: string[] = [];
    
    for (const [mainDir, subdirs] of Object.entries(agentStructure)) {
      const mainPath = path.join(this.projectConfig.projectRoot, mainDir);
      await mkdir(mainPath, { recursive: true });
      createdDirectories.push(mainPath);
      
      if (Array.isArray(subdirs)) {
        for (const subdir of subdirs) {
          const subPath = path.join(mainPath, subdir);
          await mkdir(subPath, { recursive: true });
          createdDirectories.push(subPath);
        }
      } else {
        for (const [agentDir, agentSubdirs] of Object.entries(subdirs)) {
          const agentPath = path.join(mainPath, agentDir);
          await mkdir(agentPath, { recursive: true });
          createdDirectories.push(agentPath);
          
          for (const agentSubdir of agentSubdirs) {
            const agentSubPath = path.join(agentPath, agentSubdir);
            await mkdir(agentSubPath, { recursive: true });
            createdDirectories.push(agentSubPath);
          }
        }
      }
    }
    
    return {
      success: true,
      createdDirectories,
      structure: agentStructure
    };
  }

  private async generateDocumentation(): Promise<any> {
    console.log('📚 Generating documentation...');
    
    const docsDir = path.join(this.projectConfig.projectRoot, 'docs');
    await mkdir(docsDir, { recursive: true });
    
    const documentationFiles: string[] = [];
    
    // Project structure documentation
    const structureDoc = this.generateStructureDocumentation();
    const structureDocPath = path.join(docsDir, 'PROJECT_STRUCTURE.md');
    await writeFile(structureDocPath, structureDoc);
    documentationFiles.push(structureDocPath);
    
    // Agent documentation
    const agentDoc = this.generateAgentDocumentation();
    const agentDocPath = path.join(docsDir, 'AGENT_SYSTEM.md');
    await writeFile(agentDocPath, agentDoc);
    documentationFiles.push(agentDocPath);
    
    // Turkish business documentation
    const turkishDoc = this.generateTurkishBusinessDocumentation();
    const turkishDocPath = path.join(docsDir, 'TURKISH_BUSINESS.md');
    await writeFile(turkishDocPath, turkishDoc);
    documentationFiles.push(turkishDocPath);
    
    return {
      success: true,
      documentationDirectory: docsDir,
      files: documentationFiles
    };
  }

  private generateStructureDocumentation(): string {
    return `# Project Structure Documentation

## Overview
This document describes the optimized project structure for Reporter Artsistem.

## Directory Structure

### Core Directories
- \`/agents/\` - AI agent implementations
- \`/core/\` - Core system components
- \`/services/\` - Business services
- \`/shared/\` - Shared utilities and types
- \`/turkish-business/\` - Turkish business logic modules

### Turkish Business Modules
${this.projectConfig.turkishBusinessModules.map(module => `- \`${module}/\` - ${module} implementation`).join('\n')}

### Agent Working Directories
${this.projectConfig.agentWorkingDirectories.map(dir => `- \`${dir}/\` - ${dir} components`).join('\n')}

## File Organization Guidelines

1. **Large files** should be split into logical modules
2. **Maximum ${this.projectConfig.maxFilesPerDirectory} files** per directory
3. **Turkish business logic** should be in dedicated modules
4. **Agent-specific code** should be in agent directories

## Naming Conventions

- Use kebab-case for directories
- Use PascalCase for TypeScript classes
- Use camelCase for functions and variables
- Use UPPER_CASE for constants

Generated by Project Structure Optimizer on ${new Date().toISOString()}
`;
  }

  private generateAgentDocumentation(): string {
    return `# Agent System Documentation

## Overview
The Reporter Artsistem agent system provides specialized AI agents for different aspects of the application.

## Available Agents

### Backend Agent
- API endpoint creation
- Database integration
- Authentication & security
- Turkish business logic implementation

### Memory Agent
- Session management
- Data persistence
- Cache management

### Project Structure Optimizer (This Agent)
- File structure analysis
- Large file optimization
- Directory organization
- Turkish business module organization

## Agent Communication

Agents communicate through the central orchestrator using standardized messages:

- Task assignments
- Resource requests
- Coordination sync
- Progress updates
- Error notifications

## Working with Agents

1. Register agents with the orchestrator
2. Create tasks using the orchestrator
3. Monitor agent status and health
4. Handle agent responses and errors

Generated by Project Structure Optimizer on ${new Date().toISOString()}
`;
  }

  private generateTurkishBusinessDocumentation(): string {
    return `# Turkish Business Logic Documentation

## Overview
This document describes the Turkish business logic implementation in Reporter Artsistem.

## Modules

${this.projectConfig.turkishBusinessModules.map(module => `
### ${module}
- **Purpose**: ${this.getModulePurpose(module)}
- **Location**: \`/turkish-business/${module}/\`
- **Structure**: types, services, utils, tests
`).join('\n')}

## Common Features

- **Currency Support**: TRY, USD, EUR
- **KDV Calculation**: Turkish VAT calculation
- **VKN Validation**: Turkish tax number validation
- **Invoice Numbering**: Turkish invoice number generation
- **Localization**: Turkish language support

## Integration

All Turkish business modules are exported from the main index:
\`\`\`typescript
import { kdvCalculation, currencyConversion } from 'turkish-business';
\`\`\`

Generated by Project Structure Optimizer on ${new Date().toISOString()}
`;
  }

  private getModulePurpose(module: string): string {
    const purposes: { [key: string]: string } = {
      'kdv-calculation': 'Turkish VAT calculation and tax management',
      'currency-conversion': 'Multi-currency support with Turkish Lira',
      'vkn-validation': 'Turkish tax number validation',
      'invoice-numbering': 'Turkish invoice number generation',
      'turkish-localization': 'Turkish language and locale support',
      'erp-integration': 'Integration with Turkish ERP systems'
    };
    
    return purposes[module] || 'Turkish business logic implementation';
  }

  private async createBackup(): Promise<any> {
    console.log('💾 Creating project backup...');
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const backupPath = path.join(this.backupDirectory, `backup-${timestamp}`);
    
    await mkdir(backupPath, { recursive: true });
    
    // Copy important files
    const filesToBackup = await this.collectFilesToBackup();
    const backedUpFiles: string[] = [];
    
    for (const file of filesToBackup) {
      try {
        const relativePath = path.relative(this.projectConfig.projectRoot, file);
        const backupFilePath = path.join(backupPath, relativePath);
        
        // Ensure directory exists
        await mkdir(path.dirname(backupFilePath), { recursive: true });
        
        // Copy file
        await copyFile(file, backupFilePath);
        backedUpFiles.push(backupFilePath);
      } catch (error) {
        console.warn(`Failed to backup file ${file}:`, error);
      }
    }
    
    // Create backup manifest
    const manifest = {
      timestamp: new Date().toISOString(),
      projectRoot: this.projectConfig.projectRoot,
      fileCount: backedUpFiles.length,
      files: backedUpFiles
    };
    
    await writeFile(
      path.join(backupPath, 'manifest.json'),
      JSON.stringify(manifest, null, 2)
    );
    
    return {
      success: true,
      backupPath,
      fileCount: backedUpFiles.length,
      manifest: path.join(backupPath, 'manifest.json')
    };
  }

  private async collectFilesToBackup(): Promise<string[]> {
    const files: string[] = [];
    
    if (this.currentStructure) {
      this.collectFilesFromStructure(this.currentStructure, files);
    }
    
    // Filter out excluded files
    return files.filter(file => {
      const relativePath = path.relative(this.projectConfig.projectRoot, file);
      return !this.shouldExclude(path.basename(file)) && 
             !this.projectConfig.excludePatterns.some(pattern => relativePath.includes(pattern));
    });
  }

  private collectFilesFromStructure(structure: DirectoryStructure, files: string[]): void {
    for (const file of structure.files) {
      files.push(file.path);
    }
    
    for (const subdir of structure.subdirectories) {
      this.collectFilesFromStructure(subdir, files);
    }
  }

  private async applyOptimizations(): Promise<any> {
    console.log('⚡ Applying optimizations...');
    
    const results: any[] = [];
    
    for (const plan of this.optimizationPlans) {
      try {
        const result = await this.applyOptimizationPlan(plan);
        results.push({
          plan: plan.id,
          success: true,
          result
        });
      } catch (error) {
        results.push({
          plan: plan.id,
          success: false,
          error: (error as Error).message
        });
      }
    }
    
    return {
      success: true,
      appliedOptimizations: results.filter(r => r.success).length,
      failedOptimizations: results.filter(r => !r.success).length,
      results
    };
  }

  private async applyOptimizationPlan(plan: OptimizationPlan): Promise<any> {
    switch (plan.type) {
      case 'split_file':
        return this.splitLargeFile(plan.source);
      
      case 'move_file':
        await mkdir(path.dirname(plan.target), { recursive: true });
        await rename(plan.source, plan.target);
        return { moved: plan.source, to: plan.target };
      
      case 'create_directory':
        const directories = JSON.parse(plan.target);
        for (const dir of directories) {
          await mkdir(dir, { recursive: true });
        }
        return { created: directories };
      
      default:
        throw new Error(`Unknown optimization type: ${plan.type}`);
    }
  }

  private async rollbackChanges(backupId: string): Promise<any> {
    console.log(`🔄 Rolling back changes using backup: ${backupId}`);
    
    const backupPath = path.join(this.backupDirectory, backupId);
    const manifestPath = path.join(backupPath, 'manifest.json');
    
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Backup manifest not found: ${manifestPath}`);
    }
    
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
    const restoredFiles: string[] = [];
    
    for (const backupFile of manifest.files) {
      try {
        const originalPath = path.join(
          this.projectConfig.projectRoot,
          path.relative(backupPath, backupFile)
        );
        
        await copyFile(backupFile, originalPath);
        restoredFiles.push(originalPath);
      } catch (error) {
        console.warn(`Failed to restore file ${backupFile}:`, error);
      }
    }
    
    return {
      success: true,
      restoredFiles: restoredFiles.length,
      backupUsed: backupId
    };
  }

  private async generateDependencyMap(): Promise<any> {
    console.log('🗺️ Generating dependency map...');
    
    if (!this.currentStructure) {
      throw new Error('Project structure must be analyzed first');
    }
    
    const dependencyMap = new Map<string, string[]>();
    this.buildDependencyMap(this.currentStructure, dependencyMap);
    
    // Generate dependency graph
    const graph = this.generateDependencyGraph(dependencyMap);
    
    // Save dependency map
    const mapPath = path.join(this.projectConfig.projectRoot, 'docs', 'DEPENDENCY_MAP.json');
    await mkdir(path.dirname(mapPath), { recursive: true });
    await writeFile(mapPath, JSON.stringify(graph, null, 2));
    
    return {
      success: true,
      dependencyMap: mapPath,
      totalFiles: dependencyMap.size,
      graph
    };
  }

  private buildDependencyMap(structure: DirectoryStructure, map: Map<string, string[]>): void {
    for (const file of structure.files) {
      if (file.dependencies) {
        map.set(file.path, file.dependencies);
      }
    }
    
    for (const subdir of structure.subdirectories) {
      this.buildDependencyMap(subdir, map);
    }
  }

  private generateDependencyGraph(dependencyMap: Map<string, string[]>): any {
    const graph: any = {
      nodes: [],
      edges: [],
      stats: {
        totalFiles: dependencyMap.size,
        totalDependencies: 0,
        circularDependencies: []
      }
    };
    
    // Add nodes
    for (const [file] of dependencyMap) {
      graph.nodes.push({
        id: file,
        label: path.basename(file),
        category: this.categorizeFile(file, path.extname(file))
      });
    }
    
    // Add edges
    for (const [file, dependencies] of dependencyMap) {
      for (const dep of dependencies) {
        graph.edges.push({
          from: file,
          to: dep,
          type: 'dependency'
        });
        graph.stats.totalDependencies++;
      }
    }
    
    return graph;
  }

  private async handleTaskAssignment(message: AgentMessage): Promise<void> {
    const task = message.payload?.task;
    if (task) {
      await this.assignTask(task);
    }
  }

  private async handleResourceRequest(message: AgentMessage): Promise<void> {
    const resourceType = message.payload?.type;
    let resources: any = {};
    
    switch (resourceType) {
      case 'structure':
        resources = this.currentStructure;
        break;
      
      case 'optimizations':
        resources = this.optimizationPlans;
        break;
      
      case 'config':
        resources = this.projectConfig;
        break;
    }
    
    const response: AgentMessage = {
      id: Date.now().toString(),
      type: MessageType.RESOURCE_REQUEST,
      from: AgentRole.FILE,
      to: message.from,
      priority: message.priority,
      timestamp: new Date(),
      correlationId: message.id,
      payload: resources
    };
    
    this.sendMessage(response);
  }

  private async handleCoordinationSync(message: AgentMessage): Promise<void> {
    console.log(`Project Structure Optimizer coordinating with ${message.from}`);
    
    // Share structure information with other agents
    if (this.currentStructure) {
      const syncResponse: AgentMessage = {
        id: Date.now().toString(),
        type: MessageType.COORDINATION_SYNC,
        from: AgentRole.FILE,
        to: message.from,
        priority: TaskPriority.MEDIUM,
        timestamp: new Date(),
        correlationId: message.id,
        payload: {
          structure: this.currentStructure,
          optimizations: this.optimizationPlans.length
        }
      };
      
      this.sendMessage(syncResponse);
    }
  }
}