#!/bin/bash
# Reporter Artsistem - System Restart and Task Continuation Script
# This script restarts all services and continues with the active task

echo "🚀 Reporter Artsistem - System Restart & Task Continuation"
echo "========================================================="

# Step 1: Start all required services
echo "📋 Step 1: Starting all services..."

# Change to project directory
cd /home/ertanay/De-Sync1/apps/report-builder

# Check if PostgreSQL is running
echo "🔍 Checking PostgreSQL status..."
if ! docker ps | grep -q postgres-artsistem; then
    echo "🐘 Starting PostgreSQL container..."
    docker start postgres-artsistem
    sleep 5
else
    echo "✅ PostgreSQL already running"
fi

# Start frontend development server
echo "🎨 Starting Frontend (Next.js)..."
PORT=3000 npm run dev &
FRONTEND_PID=$!
echo "✅ Frontend started on http://localhost:3000 (PID: $FRONTEND_PID)"

# Wait for frontend to be ready
echo "⏳ Waiting for frontend to be ready..."
sleep 10

# Check if frontend is accessible
if curl -s -o /dev/null -w "%{http_code}" http://localhost:3000 | grep -q "200"; then
    echo "✅ Frontend is accessible at http://localhost:3000"
else
    echo "⚠️  Frontend might need more time to start"
fi

echo ""
echo "🎯 ACTIVE TASK: Fix Cari Filter Width Issue"
echo "=========================================="
echo ""
echo "📁 File: /src/components/ui/multi-select-cari.tsx"
echo "🔧 Fix: Line 164 - Change 'w-full' to 'w-96'"
echo ""
echo "📝 Quick command to execute the fix:"
echo "claude-code 'Fix the cari filter width issue in multi-select-cari.tsx. Change line 164 from w-full to w-96 to match popover width consistency.'"
echo ""
echo "🔗 Useful URLs:"
echo "- Frontend: http://localhost:3000"
echo "- Reports Page: http://localhost:3000/raporlar"
echo "- Data Tables: http://localhost:3000/veri-tablolari"
echo "- Settings: http://localhost:3000/ayarlar"
echo ""
echo "📚 Memory Documents:"
echo "- PROJECT_STATE_MEMORY.md - Complete project state"
echo "- ACTIVE_TASK_WIDTH_FIX.md - Current task details"
echo "- AGENT_COORDINATION_UPDATE.md - Agent context"
echo ""
echo "✅ System ready! Continue with the active task."