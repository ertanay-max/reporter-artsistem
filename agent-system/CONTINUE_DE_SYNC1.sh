#!/bin/bash

# DE-SYNC1 CONTINUE SCRIPT - For "de-sync1 projesine devam et" command
# This script is executed by Memory Agent to continue the project

echo "=================================================="
echo "   CONTINUING DE-SYNC1 REPORTER ARTSISTEM       "
echo "=================================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Navigate to project
cd /home/ertanay/De-Sync1/agent-system

# 1. LOAD PROJECT STATE
echo -e "${BLUE}Loading Project State...${NC}"
if [ -f "PROJECT_CURRENT_STATE.json" ]; then
    # Show critical status
    echo ""
    echo -e "${RED}CRITICAL STATUS:${NC}"
    jq -r '.currentStatus.blockers[]' PROJECT_CURRENT_STATE.json
    echo ""
    
    # Show database progress
    echo -e "${YELLOW}DATABASE PROGRESS:${NC}"
    jq -r '.databaseProgress.summary | "Total: \(.percentComplete) complete (\(.totalRecordsLoaded)/\(.totalRecordsExpected))"' PROJECT_CURRENT_STATE.json
    echo ""
    
    # Show table status
    echo "Table Status:"
    jq -r '.databaseProgress.tables | to_entries[] | "\(.key): \(.value.loaded)/\(.value.expected) - \(.value.status)"' PROJECT_CURRENT_STATE.json
    echo ""
fi

# 2. CHECK SERVICES
echo -e "${BLUE}Checking Services...${NC}"
services_ok=true

if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo -e "${GREEN}✓ Frontend running on port 3000${NC}"
else
    echo -e "${RED}✗ Frontend NOT running${NC}"
    services_ok=false
fi

if lsof -Pi :8000 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo -e "${GREEN}✓ Backend API running on port 8000${NC}"
else
    echo -e "${RED}✗ Backend API NOT running${NC}"
    services_ok=false
fi

if lsof -Pi :5432 -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo -e "${GREEN}✓ PostgreSQL running on port 5432${NC}"
else
    echo -e "${RED}✗ PostgreSQL NOT running${NC}"
    services_ok=false
fi

echo ""

# 3. START SERVICES IF NEEDED
if [ "$services_ok" = false ]; then
    echo -e "${YELLOW}Some services are not running. Starting them...${NC}"
    
    # Start PostgreSQL if needed
    if ! lsof -Pi :5432 -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "Starting PostgreSQL..."
        sudo service postgresql start 2>/dev/null || echo "Could not start PostgreSQL automatically"
    fi
    
    # Start Backend if needed
    if ! lsof -Pi :8000 -sTCP:LISTEN -t >/dev/null 2>&1; then
        echo "Starting Backend API..."
        npm run dev:backend > /tmp/backend.log 2>&1 &
        sleep 3
    fi
    
    echo ""
fi

# 4. SHOW NEXT ACTION
echo -e "${BLUE}NEXT ACTION REQUIRED:${NC}"
echo "=============================="
echo ""
echo -e "${RED}PRIORITY 1: Fix ENVANTER Loading${NC}"
echo "The ENVANTER table is stuck at 0/2,195 records."
echo ""
echo "Suggested debugging steps:"
echo "1. Test direct API call:"
echo "   curl http://10.12.15.4:8098/envanter | jq '.[0]'"
echo ""
echo "2. Check sync handler:"
echo "   cat services/sync/handlers/envanter-sync-handler.ts"
echo ""
echo "3. Run test script:"
echo "   node test-envanter-sync.ts"
echo ""

# 5. MEMORY AGENT INSTRUCTIONS
echo -e "${GREEN}MEMORY AGENT READY${NC}"
echo "==================="
echo "Memory Agent has loaded:"
echo "• Full project context from PROJECT_CURRENT_STATE.json"
echo "• Task list from MEMORY_AGENT_TASKS.md"
echo "• Critical issues and priorities"
echo "• Agent coordination plan"
echo ""
echo "To proceed with ENVANTER fix, Memory Agent will:"
echo "1. Coordinate with Backend Agent for API debugging"
echo "2. Work with Database Agent to verify schema"
echo "3. Test and fix the sync handler"
echo "4. Document the solution for future reference"
echo ""

# 6. QUICK ACTIONS
echo -e "${YELLOW}QUICK ACTIONS:${NC}"
echo "=============="
echo "• View ENVANTER handler: code services/sync/handlers/envanter-sync-handler.ts"
echo "• Check sync logs: npm run logs:sync | grep envanter"
echo "• Test API directly: curl http://10.12.15.4:8098/envanter | head"
echo "• Run test script: node test-envanter-sync.ts"
echo ""

echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}   PROJECT LOADED - READY TO FIX ENVANTER      ${NC}"
echo -e "${GREEN}================================================${NC}"

# Export environment variables
export PROJECT_ROOT="/home/ertanay/De-Sync1/agent-system"
export CURRENT_ISSUE="ENVANTER_STUCK"
export PRIORITY_TABLE="raw_envanter"

# Return status
exit 0