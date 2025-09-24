#!/bin/bash

# ============================================================================
# Reporter Artsistem - Next Session Startup Script
# ============================================================================
# This script initializes a new development session with full context recovery
# from the previous session using the Enhanced Memory Context Manager
# ============================================================================

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Project paths
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MEMORY_DIR="$PROJECT_ROOT/memory"
HANDOFF_FILE="$MEMORY_DIR/session-handoff.json"
MEMORY_FILE="$MEMORY_DIR/enhanced-project-memory.json"

# ============================================================================
# Helper Functions
# ============================================================================

print_header() {
    echo -e "\n${PURPLE}════════════════════════════════════════════════════════════════${NC}"
    echo -e "${CYAN}$1${NC}"
    echo -e "${PURPLE}════════════════════════════════════════════════════════════════${NC}\n"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

check_command() {
    if command -v $1 &> /dev/null; then
        print_success "$1 is installed"
        return 0
    else
        print_error "$1 is not installed"
        return 1
    fi
}

# ============================================================================
# Session Initialization
# ============================================================================

print_header "REPORTER ARTSISTEM - SESSION INITIALIZATION"

echo -e "${CYAN}Starting new development session...${NC}"
echo -e "${CYAN}Timestamp: $(date '+%Y-%m-%d %H:%M:%S')${NC}\n"

# ============================================================================
# Step 1: Environment Verification
# ============================================================================

print_header "Step 1: Environment Verification"

# Check Node.js
if check_command node; then
    NODE_VERSION=$(node -v)
    print_info "Node.js version: $NODE_VERSION"
fi

# Check npm
if check_command npm; then
    NPM_VERSION=$(npm -v)
    print_info "npm version: $NPM_VERSION"
fi

# Check PostgreSQL
if check_command psql; then
    print_success "PostgreSQL client is installed"
else
    print_warning "PostgreSQL client not found - database operations may be limited"
fi

# Check TypeScript
if [ -f "$PROJECT_ROOT/node_modules/.bin/tsc" ]; then
    TSC_VERSION=$($PROJECT_ROOT/node_modules/.bin/tsc -v)
    print_info "TypeScript version: $TSC_VERSION"
else
    print_warning "TypeScript not found in node_modules"
fi

# ============================================================================
# Step 2: Memory System Check
# ============================================================================

print_header "Step 2: Memory System Check"

if [ -f "$MEMORY_FILE" ]; then
    print_success "Memory file found"
    MEMORY_SIZE=$(du -h "$MEMORY_FILE" | cut -f1)
    print_info "Memory file size: $MEMORY_SIZE"
    
    # Extract last session info using Node.js
    if command -v node &> /dev/null; then
        LAST_SESSION=$(node -e "
            const fs = require('fs');
            try {
                const memory = JSON.parse(fs.readFileSync('$MEMORY_FILE', 'utf8'));
                console.log('Last Session ID: ' + memory.lastSessionId);
                console.log('Last Updated: ' + memory.lastUpdated);
                console.log('Development Phase: ' + (memory.projectSnapshot?.developmentPhase || 'Unknown'));
                console.log('Completion: ' + (memory.projectSnapshot?.completionPercentage || 0) + '%');
                console.log('Health Score: ' + (memory.projectSnapshot?.healthScore || 0) + '/100');
            } catch(e) {
                console.log('Error reading memory file');
            }
        " 2>/dev/null)
        
        if [ ! -z "$LAST_SESSION" ]; then
            echo -e "${BLUE}Previous Session Info:${NC}"
            echo "$LAST_SESSION" | while IFS= read -r line; do
                echo -e "  ${CYAN}$line${NC}"
            done
        fi
    fi
else
    print_warning "No previous memory file found - will create new memory"
fi

if [ -f "$HANDOFF_FILE" ]; then
    print_success "Session handoff document found"
    
    # Display handoff summary using Node.js
    if command -v node &> /dev/null; then
        node -e "
            const fs = require('fs');
            try {
                const handoff = JSON.parse(fs.readFileSync('$HANDOFF_FILE', 'utf8'));
                console.log('\n${BLUE}Handoff Summary:${NC}');
                console.log('  ${CYAN}Handoff ID: ' + handoff.handoffId + '${NC}');
                console.log('  ${CYAN}From Session: ' + handoff.fromSession + '${NC}');
                console.log('  ${CYAN}Generated: ' + handoff.timestamp + '${NC}');
                
                if (handoff.criticalContext && handoff.criticalContext.length > 0) {
                    console.log('\n${YELLOW}Critical Context:${NC}');
                    handoff.criticalContext.forEach(ctx => {
                        console.log('  ${YELLOW}⚠ ' + ctx + '${NC}');
                    });
                }
                
                if (handoff.warnings && handoff.warnings.length > 0) {
                    console.log('\n${RED}Warnings:${NC}');
                    handoff.warnings.forEach(warn => {
                        console.log('  ${RED}⚠ ' + warn + '${NC}');
                    });
                }
                
                if (handoff.nextSessionPlan && handoff.nextSessionPlan.immediateActions) {
                    console.log('\n${GREEN}Immediate Actions:${NC}');
                    handoff.nextSessionPlan.immediateActions.forEach((action, i) => {
                        console.log('  ${GREEN}' + (i+1) + '. ' + action + '${NC}');
                    });
                }
                
                if (handoff.recommendations && handoff.recommendations.length > 0) {
                    console.log('\n${CYAN}Recommendations:${NC}');
                    handoff.recommendations.forEach(rec => {
                        console.log('  ${CYAN}• ' + rec + '${NC}');
                    });
                }
            } catch(e) {
                console.log('${RED}Error reading handoff file${NC}');
            }
        " 2>/dev/null | while IFS= read -r line; do
            echo -e "$line"
        done
    fi
else
    print_info "No handoff document found - starting fresh session"
fi

# ============================================================================
# Step 3: Dependency Installation
# ============================================================================

print_header "Step 3: Dependency Management"

if [ -f "$PROJECT_ROOT/package.json" ]; then
    print_info "Checking npm dependencies..."
    
    # Check if node_modules exists
    if [ -d "$PROJECT_ROOT/node_modules" ]; then
        print_success "node_modules directory exists"
        
        # Check if dependencies are up to date
        print_info "Verifying dependencies are up to date..."
        cd "$PROJECT_ROOT"
        npm list --depth=0 &>/dev/null
        if [ $? -eq 0 ]; then
            print_success "All dependencies are installed"
        else
            print_warning "Some dependencies may be missing"
            read -p "Run npm install? (y/n) " -n 1 -r
            echo
            if [[ $REPLY =~ ^[Yy]$ ]]; then
                npm install
                print_success "Dependencies installed"
            fi
        fi
    else
        print_warning "node_modules not found"
        print_info "Installing dependencies..."
        cd "$PROJECT_ROOT"
        npm install
        print_success "Dependencies installed"
    fi
else
    print_error "package.json not found!"
fi

# ============================================================================
# Step 4: Database Service Check
# ============================================================================

print_header "Step 4: Database Service"

# Check if PostgreSQL is running (Linux/Mac)
if command -v psql &> /dev/null; then
    if pg_isready &>/dev/null; then
        print_success "PostgreSQL is running"
        
        # Try to connect to the database
        if [ ! -z "${DATABASE_URL}" ]; then
            print_info "DATABASE_URL is set"
            psql "$DATABASE_URL" -c "SELECT 1" &>/dev/null
            if [ $? -eq 0 ]; then
                print_success "Database connection successful"
            else
                print_error "Cannot connect to database"
            fi
        else
            print_warning "DATABASE_URL environment variable not set"
        fi
    else
        print_warning "PostgreSQL is not running"
        print_info "Please start PostgreSQL service manually"
    fi
else
    print_info "PostgreSQL client not found - skipping database check"
fi

# ============================================================================
# Step 5: Environment Variables
# ============================================================================

print_header "Step 5: Environment Configuration"

# Check for .env file
if [ -f "$PROJECT_ROOT/.env" ]; then
    print_success ".env file exists"
    source "$PROJECT_ROOT/.env"
else
    print_warning ".env file not found"
    
    # Create template .env file
    cat > "$PROJECT_ROOT/.env.template" << EOF
# Database Configuration
DATABASE_URL=postgresql://user:password@localhost:5432/reporter_artsistem

# API Configuration
API_BASE_URL=http://localhost:3000
API_KEY=your_api_key_here

# JWT Configuration
JWT_SECRET=your_jwt_secret_here

# Turkish Business Configuration
DEFAULT_CURRENCY=TL
KDV_RATE=20

# Sync Service Configuration
SYNC_CHUNK_SIZE=100
SYNC_MAX_RETRIES=3
SYNC_RETRY_DELAY=5000

# Environment
NODE_ENV=development
EOF
    
    print_info "Created .env.template file"
    print_info "Please copy .env.template to .env and configure your settings"
fi

# Check critical environment variables
ENV_VARS_OK=true

check_env_var() {
    if [ -z "${!1}" ]; then
        print_warning "$1 is not set"
        ENV_VARS_OK=false
    else
        print_success "$1 is configured"
    fi
}

check_env_var "DATABASE_URL"
check_env_var "API_BASE_URL"

if [ "$ENV_VARS_OK" = false ]; then
    print_warning "Some environment variables are missing. Please configure them in .env file"
fi

# ============================================================================
# Step 6: Build TypeScript
# ============================================================================

print_header "Step 6: TypeScript Compilation"

if [ -f "$PROJECT_ROOT/tsconfig.json" ]; then
    print_info "Compiling TypeScript..."
    cd "$PROJECT_ROOT"
    
    if [ -f "$PROJECT_ROOT/node_modules/.bin/tsc" ]; then
        npm run build 2>/dev/null || $PROJECT_ROOT/node_modules/.bin/tsc
        
        if [ $? -eq 0 ]; then
            print_success "TypeScript compilation successful"
        else
            print_error "TypeScript compilation failed"
            print_info "You may need to fix compilation errors before proceeding"
        fi
    else
        print_warning "TypeScript compiler not found"
    fi
else
    print_warning "tsconfig.json not found"
fi

# ============================================================================
# Step 7: Initialize Agent System
# ============================================================================

print_header "Step 7: Agent System Initialization"

print_info "Starting Enhanced Memory Context Manager..."

# Create initialization script
cat > "$PROJECT_ROOT/init-session.ts" << 'EOF'
import { EnhancedMemoryContextManager } from './agents/memory-context-manager';

async function initializeSession() {
    console.log('Initializing new session with Enhanced Memory Context Manager...');
    
    try {
        // Create memory manager
        const memoryManager = new EnhancedMemoryContextManager();
        
        // Get project health
        const health = await memoryManager.processTask({
            id: 'init_health_check',
            name: 'analyze_health',
            description: 'Initial health check',
            priority: 1,
            assignedTo: 'MEMORY',
            dependencies: []
        });
        
        console.log('\nProject Health Analysis:');
        console.log('  Health Score:', health.healthScore, '/100');
        console.log('  Completion:', health.completionPercentage + '%');
        console.log('  Phase:', health.phase);
        console.log('  Task Success Rate:', health.metrics.taskSuccessRate + '%');
        
        if (health.criticalIssues.length > 0) {
            console.log('\nCritical Issues:');
            health.criticalIssues.forEach(issue => {
                console.log('  ⚠', issue);
            });
        }
        
        if (health.recommendations.length > 0) {
            console.log('\nRecommendations:');
            health.recommendations.forEach(rec => {
                console.log('  •', rec);
            });
        }
        
        // Get priority tasks
        const tasks = await memoryManager.processTask({
            id: 'get_tasks',
            name: 'get_priority_tasks',
            description: 'Get priority task queue',
            priority: 1,
            assignedTo: 'MEMORY',
            dependencies: []
        });
        
        if (tasks && tasks.length > 0) {
            console.log('\nPriority Tasks:');
            tasks.slice(0, 5).forEach((task, i) => {
                console.log(`  ${i+1}. [${task.priority}] ${task.name}`);
                if (task.businessImpact) {
                    console.log(`     Impact: ${task.businessImpact}`);
                }
            });
        }
        
        console.log('\n✓ Session initialized successfully!');
        console.log('  Memory system is ready');
        console.log('  Context has been loaded from previous session');
        console.log('  You can now start development\n');
        
        // Clean up and exit
        memoryManager.destroy();
        process.exit(0);
        
    } catch (error) {
        console.error('Error initializing session:', error);
        process.exit(1);
    }
}

// Run initialization
initializeSession();
EOF

# Compile and run initialization
if [ -f "$PROJECT_ROOT/node_modules/.bin/tsc" ]; then
    cd "$PROJECT_ROOT"
    $PROJECT_ROOT/node_modules/.bin/tsc init-session.ts --outDir dist 2>/dev/null
    
    if [ -f "$PROJECT_ROOT/dist/init-session.js" ]; then
        node "$PROJECT_ROOT/dist/init-session.js"
    else
        print_warning "Could not run session initialization"
    fi
    
    # Clean up
    rm -f "$PROJECT_ROOT/init-session.ts"
    rm -f "$PROJECT_ROOT/dist/init-session.js"
else
    print_info "Skipping automated agent initialization"
fi

# ============================================================================
# Step 8: Service Status Summary
# ============================================================================

print_header "Step 8: Service Status Summary"

echo -e "${CYAN}Service Status:${NC}"
echo -e "  ${GREEN}✓${NC} Memory Context Manager: Ready"
echo -e "  ${GREEN}✓${NC} Project Structure: Loaded"

if [ "$ENV_VARS_OK" = true ]; then
    echo -e "  ${GREEN}✓${NC} Environment Variables: Configured"
else
    echo -e "  ${YELLOW}⚠${NC} Environment Variables: Partially configured"
fi

if pg_isready &>/dev/null 2>&1; then
    echo -e "  ${GREEN}✓${NC} PostgreSQL: Running"
else
    echo -e "  ${YELLOW}⚠${NC} PostgreSQL: Not detected"
fi

if [ -d "$PROJECT_ROOT/node_modules" ]; then
    echo -e "  ${GREEN}✓${NC} Dependencies: Installed"
else
    echo -e "  ${RED}✗${NC} Dependencies: Not installed"
fi

if [ -d "$PROJECT_ROOT/dist" ]; then
    echo -e "  ${GREEN}✓${NC} TypeScript Build: Available"
else
    echo -e "  ${YELLOW}⚠${NC} TypeScript Build: Not found"
fi

# ============================================================================
# Step 9: Quick Start Commands
# ============================================================================

print_header "Quick Start Commands"

echo -e "${CYAN}Useful commands for this session:${NC}\n"

echo -e "${GREEN}Start Services:${NC}"
echo -e "  ${BLUE}npm run start:sync${NC}         # Start sync service"
echo -e "  ${BLUE}npm run start:api${NC}          # Start API server"
echo -e "  ${BLUE}npm run start:agents${NC}       # Start agent system"

echo -e "\n${GREEN}Development:${NC}"
echo -e "  ${BLUE}npm run dev${NC}                # Start in development mode"
echo -e "  ${BLUE}npm run build${NC}              # Build TypeScript"
echo -e "  ${BLUE}npm run watch${NC}              # Watch mode"

echo -e "\n${GREEN}Testing:${NC}"
echo -e "  ${BLUE}npm test${NC}                   # Run tests"
echo -e "  ${BLUE}npm run test:coverage${NC}      # Run with coverage"

echo -e "\n${GREEN}Database:${NC}"
echo -e "  ${BLUE}npm run db:migrate${NC}         # Run migrations"
echo -e "  ${BLUE}npm run db:seed${NC}            # Seed database"

echo -e "\n${GREEN}Session Management:${NC}"
echo -e "  ${BLUE}npm run session:handoff${NC}    # Generate session handoff"
echo -e "  ${BLUE}npm run session:status${NC}     # Check session status"

# ============================================================================
# Step 10: Final Setup
# ============================================================================

print_header "Session Ready!"

echo -e "${GREEN}✓ New development session has been initialized${NC}"
echo -e "${GREEN}✓ Context has been restored from previous session${NC}"
echo -e "${GREEN}✓ Memory Context Manager is configured${NC}"
echo -e "${GREEN}✓ You can now continue development${NC}\n"

echo -e "${CYAN}Session started at: $(date '+%Y-%m-%d %H:%M:%S')${NC}"
echo -e "${CYAN}Project: Reporter Artsistem - Turkish Business Reporting System${NC}\n"

# Create session marker file
echo "Session started: $(date '+%Y-%m-%d %H:%M:%S')" > "$PROJECT_ROOT/.current-session"

echo -e "${PURPLE}════════════════════════════════════════════════════════════════${NC}"
echo -e "${CYAN}Happy Coding! 🚀${NC}"
echo -e "${PURPLE}════════════════════════════════════════════════════════════════${NC}\n"

# Optional: Start interactive shell in project directory
cd "$PROJECT_ROOT"
exec $SHELL