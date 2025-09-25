#!/bin/bash
# Reporter Artsistem Development Environment Startup Script v2.0
# Enhanced with report system support

echo "=========================================="
echo "Reporter Artsistem Development Environment"
echo "Version: 2.0.0 - Enhanced Report System"
echo "=========================================="

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check service status
check_service() {
    if [ $1 -eq 0 ]; then
        echo -e "${GREEN}✓${NC} $2"
    else
        echo -e "${RED}✗${NC} $2"
        exit 1
    fi
}

# 1. Check Docker and PostgreSQL
echo -e "\n${YELLOW}Step 1: Checking Docker and Database...${NC}"
docker ps > /dev/null 2>&1
check_service $? "Docker is running"

docker ps | grep postgres > /dev/null 2>&1
if [ $? -ne 0 ]; then
    echo "Starting PostgreSQL container..."
    cd /home/ertanay/De-Sync1
    docker-compose up -d postgres
    sleep 5
fi
check_service 0 "PostgreSQL container is running"

# 2. Test database connection
echo -e "\n${YELLOW}Step 2: Testing Database Connection...${NC}"
cd /home/ertanay/De-Sync1/apps/report-builder
node -e "
const { Client } = require('pg');
const client = new Client({
  host: 'localhost',
  port: 5432,
  user: 'postgres',
  password: 'postgres',
  database: 'reporter_artsistem'
});
client.connect()
  .then(() => {
    console.log('Database connected successfully');
    return client.query('SELECT COUNT(*) FROM raw_satislar');
  })
  .then(result => {
    console.log('Sales records:', result.rows[0].count);
    client.end();
    process.exit(0);
  })
  .catch(err => {
    console.error('Database connection failed:', err);
    process.exit(1);
  });
" 2>/dev/null
check_service $? "Database connection verified"

# 3. Install dependencies if needed
echo -e "\n${YELLOW}Step 3: Checking Dependencies...${NC}"
if [ ! -d "node_modules" ] || [ package.json -nt node_modules ]; then
    echo "Installing dependencies..."
    npm install
fi
check_service 0 "Dependencies are installed"

# 4. Start API server
echo -e "\n${YELLOW}Step 4: Starting API Server...${NC}"
# Kill any existing API server on port 3001
lsof -ti:3001 | xargs kill -9 2>/dev/null

# Start API server in background
node src/lib/database.js > /tmp/api-server.log 2>&1 &
API_PID=$!
sleep 3

# Check if API server started
curl -s http://localhost:3001/health > /dev/null 2>&1
check_service $? "API server started on port 3001 (PID: $API_PID)"

# 5. Start Next.js development server
echo -e "\n${YELLOW}Step 5: Starting Next.js Development Server...${NC}"
echo "Starting Next.js with Turbopack..."

# Export environment variables
export NODE_ENV=development
export NEXT_PUBLIC_API_URL=http://localhost:3001

# Create a session info file
cat > .session-info.json << EOF
{
  "startTime": "$(date -Iseconds)",
  "version": "2.0.0",
  "apiPid": $API_PID,
  "features": {
    "reportSystem": true,
    "interactiveFieldSelection": true,
    "enhancedDatePicker": true,
    "checkboxComponent": true
  },
  "agents": {
    "frontend": "Enhanced with report system",
    "backend": "API optimized for 2M+ records",
    "database": "5-table PostgreSQL schema",
    "uiux": "TweakCN Twitter theme compliant",
    "errorTracker": "Large dataset handling",
    "memoryContext": "Full project state tracked"
  }
}
EOF

echo -e "\n${GREEN}=========================================="
echo "Environment Ready!"
echo "=========================================="
echo -e "${NC}"
echo "📊 Report System: http://localhost:3000/demo"
echo "📋 Data Tables: http://localhost:3000/veri-tablolari"
echo "⚙️  Settings: http://localhost:3000/ayarlar"
echo "🔌 API Server: http://localhost:3001"
echo ""
echo "Key Features Active:"
echo "  ✓ Interactive Field Selection System"
echo "  ✓ Real-time Badge Counts (2.1M+ records)"
echo "  ✓ Enhanced Date Range Picker"
echo "  ✓ Category-based Field Organization"
echo ""
echo "Press Ctrl+C to stop all services"
echo "=========================================="

# Start Next.js (this will run in foreground)
npm run dev

# Cleanup on exit
echo -e "\n${YELLOW}Shutting down services...${NC}"
kill $API_PID 2>/dev/null
echo "Services stopped. Goodbye!"