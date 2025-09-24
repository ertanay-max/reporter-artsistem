#!/bin/bash

# Next Session Startup Script for Project Structure Optimizer
# Reporter Artsistem - Automated project optimization activation

echo "🚀 Reporter Artsistem - Project Structure Optimizer Activation"
echo "==============================================================="

# Navigate to agent system directory
cd /home/ertanay/De-Sync1/agent-system

# Check if Node.js and npm are available
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ to continue."
    exit 1
fi

if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm to continue."
    exit 1
fi

echo "✅ Node.js and npm are available"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
else
    echo "✅ Dependencies already installed"
fi

# Build TypeScript if needed
if [ ! -d "dist" ]; then
    echo "🔨 Building TypeScript project..."
    npm run build
else
    echo "✅ TypeScript build exists"
fi

echo ""
echo "🎯 Project Structure Optimizer Ready!"
echo ""
echo "Choose an option:"
echo "1. Run Simple Project Optimizer (Recommended)"
echo "2. Run Advanced Agent-Based Optimizer"  
echo "3. Just Analyze Structure (Safe)"
echo "4. Open Documentation"
echo ""

read -p "Enter your choice (1-4): " choice

case $choice in
    1)
        echo "🎮 Starting Simple Project Optimizer..."
        npm run optimize-structure
        ;;
    2)
        echo "🤖 Starting Advanced Agent-Based Optimizer..."
        echo "⚠️  This uses the full agent system!"
        npm run optimize-advanced
        ;;
    3)
        echo "🔍 Running Structure Analysis (Safe Mode)..."
        npm run structure-analysis
        ;;
    4)
        echo "📚 Opening Documentation..."
        if command -v code &> /dev/null; then
            code PROJECT_STRUCTURE_OPTIMIZER_README.md
        elif command -v cat &> /dev/null; then
            cat PROJECT_STRUCTURE_OPTIMIZER_README.md
        else
            echo "📖 Documentation available at: PROJECT_STRUCTURE_OPTIMIZER_README.md"
        fi
        ;;
    *)
        echo "❌ Invalid choice. Please run the script again."
        exit 1
        ;;
esac

echo ""
echo "✅ Project Structure Optimizer session complete!"
echo "📊 Check the generated reports and documentation for results."