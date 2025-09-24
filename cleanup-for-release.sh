#!/bin/bash
# Cleanup script for Reporter Artsistem GitHub Release
# Version: TablesImplemented
# Date: 2025-09-24

echo "🧹 Starting cleanup for GitHub release..."
echo "=================================="

# Navigate to project root
cd /home/ertanay/De-Sync1

# Create archive directory if it doesn't exist
mkdir -p archive/temp-files
mkdir -p archive/data-loaders
mkdir -p archive/session-docs

echo "📁 Archiving temporary files..."

# Archive data loader scripts
mv -f *.js archive/data-loaders/ 2>/dev/null
mv -f load-*.sh archive/data-loaders/ 2>/dev/null

# Archive SQL scripts (keep only essential ones)
mv -f complete-migration-script.sql archive/temp-files/ 2>/dev/null
mv -f create-new-tables.sql archive/temp-files/ 2>/dev/null
mv -f deploy-*.sh archive/temp-files/ 2>/dev/null
mv -f validate-*.sql archive/temp-files/ 2>/dev/null
mv -f verify-*.sql archive/temp-files/ 2>/dev/null
mv -f maintain-*.sql archive/temp-files/ 2>/dev/null
mv -f urun-muduru-extraction.sql archive/temp-files/ 2>/dev/null

# Archive log files
mv -f *.log archive/temp-files/ 2>/dev/null

# Archive session documentation (keep only latest)
mv -f AGENT_COORDINATION_*.md archive/session-docs/ 2>/dev/null
mv -f AGENT_HANDOFF_*.md archive/session-docs/ 2>/dev/null
mv -f NEXT_SESSION_*.md archive/session-docs/ 2>/dev/null
mv -f UI_SESSION_*.md archive/session-docs/ 2>/dev/null
mv -f YENI_SESSION_*.md archive/session-docs/ 2>/dev/null
mv -f START_SESSION_*.sh archive/session-docs/ 2>/dev/null
mv -f CRITICAL_*.md archive/session-docs/ 2>/dev/null
mv -f DESIGN_COMPLIANCE_*.md archive/session-docs/ 2>/dev/null

# Archive old memory context files (keep only stable release)
mv -f MEMORY_CONTEXT_COMPLETE.md archive/session-docs/ 2>/dev/null
mv -f MEMORY_CONTEXT_CURRENT_SESSION.md archive/session-docs/ 2>/dev/null
mv -f MEMORY_CONTEXT_DESIGN_FREEZE.md archive/session-docs/ 2>/dev/null
mv -f MEMORY_CONTEXT_SESSION_HANDOFF.md archive/session-docs/ 2>/dev/null
mv -f MEMORY_CONTEXT_UI_PHASE.md archive/session-docs/ 2>/dev/null

# Archive API design docs (already implemented)
mv -f API_DESIGN_*.md archive/session-docs/ 2>/dev/null
mv -f API_URLS_*.md archive/session-docs/ 2>/dev/null
mv -f UI_DESIGN_*.md archive/session-docs/ 2>/dev/null
mv -f UI_IMPLEMENTATION_*.md archive/session-docs/ 2>/dev/null
mv -f PERFORMANCE_INDEX_*.md archive/session-docs/ 2>/dev/null

# Archive old config files
mv -f pg_hba*.conf archive/temp-files/ 2>/dev/null
mv -f database-config-*.ts archive/temp-files/ 2>/dev/null

# Archive backup status files
mv -f backup_status_*.txt archive/temp-files/ 2>/dev/null

# Clean up node_modules in root (keep only in apps)
if [ -d "node_modules" ]; then
    echo "🗑️  Removing root node_modules..."
    rm -rf node_modules
fi

# Remove package-lock from root (keep only in apps)
if [ -f "package-lock.json" ]; then
    rm -f package-lock.json
fi

# Remove old start scripts
rm -f start-new-session.sh 2>/dev/null

echo "✨ Creating essential files for release..."

# Create main README if it doesn't exist
if [ ! -f "README.md" ]; then
    cp README_PRODUCTION.md README.md
    echo "📄 Created main README.md"
fi

# Create .gitignore if it doesn't exist
if [ ! -f ".gitignore" ]; then
    cat > .gitignore << 'EOF'
# Dependencies
node_modules/
.pnp
.pnp.js

# Testing
coverage/
*.coverage
*.lcov

# Next.js
.next/
out/
build/
dist/

# Production
*.production

# Misc
.DS_Store
*.pem
*.log

# Debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Local env files
.env
.env.*
!.env.example

# Vercel
.vercel

# TypeScript
*.tsbuildinfo
next-env.d.ts

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
Thumbs.db

# Project specific
logs/
backups/
archive/
*.sql.backup
database-dumps/
EOF
    echo "📄 Created .gitignore"
fi

# Create LICENSE file
cat > LICENSE << 'EOF'
MIT License

Copyright (c) 2025 Reporter Artsistem

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
EOF
echo "📄 Created LICENSE file"

echo ""
echo "📊 Cleanup Summary:"
echo "=================================="
echo "✅ Archived temporary files"
echo "✅ Archived data loader scripts"
echo "✅ Archived session documentation"
echo "✅ Created essential files"
echo "✅ Project ready for GitHub release"
echo ""
echo "📁 Project Structure:"
echo "  /apps/report-builder    - Frontend application"
echo "  /apps/reporter-core     - Backend services"
echo "  /agent-system          - Agent coordination"
echo "  /archive              - Archived files"
echo "  /database             - Database scripts"
echo ""
echo "📝 Essential Documentation:"
echo "  README.md                        - Main project documentation"
echo "  MEMORY_CONTEXT_STABLE_RELEASE.md - Current stable state"
echo "  LICENSE                          - MIT License"
echo "  .gitignore                       - Git ignore rules"
echo ""
echo "🚀 Ready for git commit with tag: TablesImplemented"
echo "=================================="