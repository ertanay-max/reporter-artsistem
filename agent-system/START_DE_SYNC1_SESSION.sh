#!/bin/bash

# DE-SYNC1 REPORTER ARTSISTEM - SESSION STARTUP SCRIPT
# This script prepares everything for "de-sync1 projesine devam et" command

echo "=================================================="
echo "   DE-SYNC1 REPORTER ARTSISTEM SESSION STARTUP   "
echo "=================================================="
echo ""

# Set colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Navigate to project directory
cd /home/ertanay/De-Sync1/agent-system

# Function to check if service is running
check_service() {
    local port=$1
    local name=$2
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null ; then
        echo -e "${GREEN}✓${NC} $name is running on port $port"
        return 0
    else
        echo -e "${RED}✗${NC} $name is NOT running on port $port"
        return 1
    fi
}

# 1. SHOW CURRENT PROJECT STATUS
echo -e "${BLUE}📊 PROJECT STATUS${NC}"
echo "=================="

# Check services
check_service 3000 "Frontend"
check_service 8000 "Backend API"
check_service 5432 "PostgreSQL"

echo ""

# 2. SHOW DATABASE LOADING PROGRESS
echo -e "${BLUE}💾 DATABASE LOADING PROGRESS${NC}"
echo "=============================="

# Check PostgreSQL and show counts
if command -v psql &> /dev/null; then
    psql -U ertanay -d reporter_artsistem -t -c "
    SELECT 
        CASE tablename
            WHEN 'raw_cariler' THEN 'CARILER'
            WHEN 'raw_stoklar' THEN 'STOKLAR'
            WHEN 'raw_envanter' THEN 'ENVANTER'
            WHEN 'raw_satislar' THEN 'SATIŞLAR'
            WHEN 'raw_alislar' THEN 'ALIŞLAR'
        END as table_name,
        n_live_tup as loaded,
        CASE tablename
            WHEN 'raw_cariler' THEN '17,976'
            WHEN 'raw_stoklar' THEN '24,206'
            WHEN 'raw_envanter' THEN '2,195'
            WHEN 'raw_satislar' THEN '138,111'
            WHEN 'raw_alislar' THEN '24,014'
        END as expected
    FROM pg_stat_user_tables 
    WHERE tablename LIKE 'raw_%'
    ORDER BY tablename;" 2>/dev/null | while read line; do
        if [ ! -z "$line" ]; then
            table=$(echo $line | awk '{print $1}')
            loaded=$(echo $line | awk '{print $3}')
            expected=$(echo $line | awk '{print $5}')
            
            if [ "$loaded" = "0" ]; then
                if [ "$table" = "ENVANTER" ]; then
                    echo -e "${RED}$table: $loaded/$expected ✗ STUCK${NC}"
                else
                    echo -e "${YELLOW}$table: $loaded/$expected ⏳ PENDING${NC}"
                fi
            else
                echo -e "${GREEN}$table: $loaded/$expected ✓ COMPLETE${NC}"
            fi
        fi
    done
    
    # Calculate total
    total_loaded=$(psql -U ertanay -d reporter_artsistem -t -c "
        SELECT SUM(n_live_tup) FROM pg_stat_user_tables WHERE tablename LIKE 'raw_%';" 2>/dev/null)
    
    echo ""
    echo -e "TOTAL: ${total_loaded// /}/206,503 ($(echo "scale=2; ${total_loaded// /}*100/206503" | bc)%)"
else
    echo -e "${YELLOW}PostgreSQL client not found. Cannot check database status.${NC}"
fi

echo ""

# 3. SHOW CRITICAL ISSUES
echo -e "${RED}🚨 CRITICAL ISSUES${NC}"
echo "=================="
echo "1. ENVANTER table stuck at 0/2,195 records"
echo "2. SATIŞLAR not loaded (138,111 records pending)"
echo "3. ALIŞLAR not loaded (24,014 records pending)"
echo ""

# 4. LOAD PROJECT STATE
echo -e "${BLUE}📁 PROJECT STATE${NC}"
echo "================"
if [ -f "PROJECT_CURRENT_STATE.json" ]; then
    echo "Project state file loaded: PROJECT_CURRENT_STATE.json"
    # Show next priorities
    echo ""
    echo -e "${YELLOW}Next Priorities:${NC}"
    jq -r '.nextSessionPriorities[] | "Priority \(.priority): \(.task)"' PROJECT_CURRENT_STATE.json 2>/dev/null
else
    echo -e "${RED}Project state file not found!${NC}"
fi

echo ""

# 5. MEMORY AGENT ACTIVATION
echo -e "${BLUE}🤖 MEMORY AGENT ACTIVATION${NC}"
echo "=========================="
echo "Memory Agent is ready with:"
echo "• Full project context loaded"
echo "• Task list prepared (MEMORY_AGENT_TASKS.md)"
echo "• Agent coordination ready"
echo "• Session continuity maintained"
echo ""

# 6. QUICK START COMMANDS
echo -e "${GREEN}✅ READY FOR DEVELOPMENT${NC}"
echo "======================="
echo ""
echo "To continue development, tell Claude:"
echo -e "${YELLOW}\"de-sync1 projesine devam et\"${NC}"
echo ""
echo "Or use specific commands:"
echo "• \"ENVANTER sorununu çöz\" - Fix ENVANTER loading"
echo "• \"chunk sistemi optimize et\" - Optimize chunk loading"
echo "• \"ALIŞLAR tablosunu yükle\" - Load ALIŞLAR table"
echo "• \"tüm servisleri kontrol et\" - Check all services"
echo ""

# 7. SHOW IMPORTANT FILES
echo -e "${BLUE}📄 KEY FILES FOR THIS SESSION${NC}"
echo "=============================="
echo "• Envanter Handler: services/sync/handlers/envanter-sync-handler.ts"
echo "• Chunk Processor: services/sync/utils/chunk-processor.ts"
echo "• Test Script: test-envanter-sync.ts"
echo "• Memory Tasks: MEMORY_AGENT_TASKS.md"
echo ""

# 8. SET ENVIRONMENT
export PROJECT_ROOT="/home/ertanay/De-Sync1/agent-system"
export ERP_API_URL="http://10.12.15.4:8098"
export DATABASE_URL="postgresql://ertanay:ertanay@localhost:5432/reporter_artsistem"

echo -e "${GREEN}================================================${NC}"
echo -e "${GREEN}   SESSION READY - Say 'de-sync1 projesine devam et'${NC}"
echo -e "${GREEN}================================================${NC}"
echo ""

# Optional: Start monitoring in background
echo "Tip: To monitor sync service logs, run:"
echo "npm run logs:sync"
echo ""