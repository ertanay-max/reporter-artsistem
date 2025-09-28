#!/bin/bash

# Cleanup Script for Reporter Artsistem
# Date: 2025-09-27
# Purpose: Safe cleanup of obsolete documentation and files
# Usage: ./scripts/cleanup-obsolete-files.sh [--dry-run]

set -e

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if dry-run mode
DRY_RUN=false
if [[ "$1" == "--dry-run" ]]; then
    DRY_RUN=true
    echo -e "${YELLOW}Running in DRY-RUN mode - no files will be modified${NC}"
fi

# Function to safely move files
safe_move() {
    local source="$1"
    local dest_dir="$2"
    
    if [[ -e "$source" ]]; then
        if [[ "$DRY_RUN" == true ]]; then
            echo -e "${GREEN}[DRY-RUN]${NC} Would move: $source -> $dest_dir/"
        else
            mkdir -p "$dest_dir"
            mv "$source" "$dest_dir/" 2>/dev/null && \
                echo -e "${GREEN}✓${NC} Moved: $source -> $dest_dir/" || \
                echo -e "${RED}✗${NC} Failed to move: $source"
        fi
    fi
}

# Function to safely remove files
safe_remove() {
    local file="$1"
    
    if [[ -e "$file" ]]; then
        if [[ "$DRY_RUN" == true ]]; then
            echo -e "${YELLOW}[DRY-RUN]${NC} Would remove: $file"
        else
            rm -f "$file" && \
                echo -e "${GREEN}✓${NC} Removed: $file" || \
                echo -e "${RED}✗${NC} Failed to remove: $file"
        fi
    fi
}

echo "======================================"
echo "Reporter Artsistem Cleanup Script"
echo "======================================"
echo ""

# Create archive directories
if [[ "$DRY_RUN" == false ]]; then
    echo "Creating archive directories..."
    mkdir -p archive/docs/phases
    mkdir -p archive/docs/coordination
    mkdir -p archive/docs/reports
    mkdir -p archive/sql
    mkdir -p archive/old-scripts
    mkdir -p archive/test-pages
    echo ""
fi

# Phase 1: Archive old phase documentation
echo "Phase 1: Archiving old phase documentation..."
safe_move "docs/PHASE_1_COMPLETION_STATUS.md" "archive/docs/phases"
safe_move "docs/PHASE_2_CARI_IMPLEMENTATION_PLAN.md" "archive/docs/phases"
safe_move "docs/PHASE_2_DATE_FILTERING_SYSTEM.md" "archive/docs/phases"
safe_move "docs/PHASE_2_UI_HANDOFF.md" "archive/docs/phases"
safe_move "docs/PHASE_5_COMPLETION_REPORT.md" "archive/docs/phases"
safe_move "docs/PHASE_5_INTEGRATION_PLAN.md" "archive/docs/phases"
safe_move "docs/PHASE_5_INTEGRATION_STATUS.md" "archive/docs/phases"
echo ""

# Phase 2: Archive old coordination documents
echo "Phase 2: Archiving coordination documents..."
safe_move "docs/AGENT_COORDINATION_REPORTS.md" "archive/docs/coordination"
safe_move "docs/AGENT_STATUS_UPDATE_PHASE_2.md" "archive/docs/coordination"
safe_move "docs/AGENT_UPDATES_V2.md" "archive/docs/coordination"
safe_move "docs/CARI_FILTERING_COORDINATION.md" "archive/docs/coordination"
safe_move "docs/FONT_MIGRATION_DATE_FILTER_COORDINATION.md" "archive/docs/coordination"
safe_move "docs/UI_FILTER_IMPROVEMENTS_COORDINATION.md" "archive/docs/coordination"
safe_move "docs/PROJECT_STATE_V2_COORDINATION.md" "archive/docs/coordination"
echo ""

# Phase 3: Archive implementation reports
echo "Phase 3: Archiving implementation reports..."
safe_move "docs/brands-implementation-report.md" "archive/docs/reports"
safe_move "docs/cari-transaction-stats-implementation-report.md" "archive/docs/reports"
safe_move "docs/cari-performance-report.md" "archive/docs/reports"
safe_move "docs/kategori-filtering-performance-report.md" "archive/docs/reports"
safe_move "docs/brands-filter-fix-report.md" "archive/docs/reports"
echo ""

# Phase 4: Archive redundant memory context files
echo "Phase 4: Archiving redundant memory files..."
safe_move "docs/MEMORY_CONTEXT_IMPROVEMENT_PLAN.md" "archive/docs"
safe_move "docs/MEMORY_CONTEXT_PHASE_2_HANDOFF.md" "archive/docs"
safe_move "docs/MEMORY_CONTEXT_REPORTS_PHASE.md" "archive/docs"
safe_move "PROJECT_STATE_MEMORY.md" "archive/docs"
safe_move "PROJECT_MEMORY_FILTER_SYSTEMS.md" "archive/docs"
safe_move "MEMORY_CONTEXT_STATE.json" "archive/docs"
echo ""

# Phase 5: Archive old SQL files
echo "Phase 5: Archiving old SQL files..."
safe_move "brands-api-queries.sql" "archive/sql"
safe_move "cari-filtering-analysis.sql" "archive/sql"
safe_move "cari-optimization-indexes.sql" "archive/sql"
safe_move "create-brands-table.sql" "archive/sql"
safe_move "create-cari-transaction-stats.sql" "archive/sql"
safe_move "create-cariler-table.sql" "archive/sql"
safe_move "database-sync-fixes.sql" "archive/sql"
safe_move "kategori-filtering-analysis.sql" "archive/sql"
safe_move "kategori-optimization-indexes.sql" "archive/sql"
safe_move "performance-indexes-fix.sql" "archive/sql"
safe_move "quarterly-migration-schema.sql" "archive/sql"
safe_move "sync-data-integrity.sql" "archive/sql"
safe_move "sync-data-integrity-simple.sql" "archive/sql"
safe_move "sync-management-tables.sql" "archive/sql"
safe_move "sync-management-tables-fixed.sql" "archive/sql"
safe_move "sync-table-replacement.sql" "archive/sql"
safe_move "test-90-day-retention.sql" "archive/sql"
safe_move "test-sync-fixes.sql" "archive/sql"
echo ""

# Phase 6: Archive old scripts
echo "Phase 6: Archiving old scripts..."
safe_move "START_PHASE_2_SESSION.sh" "archive/old-scripts"
safe_move "start-development-v2.sh" "archive/old-scripts"
echo ""

# Phase 7: Remove test pages (after verification)
echo "Phase 7: Archiving test pages..."
if [[ -f "src/app/demo/page.tsx" ]]; then
    safe_move "src/app/demo/page.tsx" "archive/test-pages"
fi
if [[ -f "src/app/font-test/page.tsx" ]]; then
    safe_move "src/app/font-test/page.tsx" "archive/test-pages"
fi
if [[ -f "src/app/tarih-filter-test/page.tsx" ]]; then
    safe_move "src/app/tarih-filter-test/page.tsx" "archive/test-pages"
fi
if [[ -f "src/app/test-integration/page.tsx" ]]; then
    safe_move "src/app/test-integration/page.tsx" "archive/test-pages"
fi
echo ""

# Phase 8: Clean old test results
echo "Phase 8: Cleaning old test results..."
if [[ "$DRY_RUN" == false ]]; then
    find test-results -name "*.md" -mtime +7 -delete 2>/dev/null && \
        echo -e "${GREEN}✓${NC} Cleaned old test results" || \
        echo -e "${YELLOW}No old test results to clean${NC}"
else
    echo -e "${YELLOW}[DRY-RUN]${NC} Would clean test results older than 7 days"
fi
echo ""

# Phase 9: Archive other old documentation
echo "Phase 9: Archiving miscellaneous old docs..."
safe_move "docs/DAY_7_INTEGRATION_TESTING_REPORT.md" "archive/docs"
safe_move "docs/DEPLOYMENT_SUCCESS_V2.md" "archive/docs"
safe_move "docs/IMPROVEMENT_PLAN_TRACKER.md" "archive/docs"
safe_move "docs/REPORTS_DEVELOPMENT_START.md" "archive/docs"
safe_move "docs/STARTUP_FIXES_SUMMARY.md" "archive/docs"
safe_move "docs/QUICK_START_PHASE_2.md" "archive/docs"
echo ""

# Summary
echo "======================================"
echo "Cleanup Summary"
echo "======================================"

if [[ "$DRY_RUN" == false ]]; then
    # Count archived files
    if [[ -d "archive" ]]; then
        total_archived=$(find archive -type f | wc -l)
        echo -e "${GREEN}Files archived: $total_archived${NC}"
        
        # Show archive structure
        echo ""
        echo "Archive structure:"
        tree -L 2 archive 2>/dev/null || ls -la archive/
    fi
else
    echo -e "${YELLOW}This was a DRY-RUN - no files were modified${NC}"
    echo "To execute the cleanup, run without --dry-run flag:"
    echo "  ./scripts/cleanup-obsolete-files.sh"
fi

echo ""
echo "======================================"
echo "Important Files Preserved:"
echo "======================================"
echo "✓ CATEGORY_FILTERING_SYSTEM_STATUS_FINAL.md"
echo "✓ PROJECT_MEMORY_CONTEXT_CURRENT_STATE.md"
echo "✓ CLEANUP_COORDINATION_PLAN.md"
echo "✓ SUBAGENT_CURRENT_SYSTEM_BRIEF.md"
echo "✓ SESSION_CONTINUITY_CHECKLIST.md"
echo "✓ FILTER_SYSTEMS_ARCHITECTURE.md"
echo "✓ All configuration files"
echo "✓ All active migration files"
echo ""

# Verification steps
echo "======================================"
echo "Next Steps:"
echo "======================================"
echo "1. Test the application: npm run dev"
echo "2. Verify all pages load correctly"
echo "3. Check API endpoints are working"
echo "4. Review archived files in archive/"
echo "5. Commit changes if everything works"
echo ""

if [[ "$DRY_RUN" == false ]]; then
    echo -e "${GREEN}Cleanup completed successfully!${NC}"
else
    echo -e "${YELLOW}Dry-run completed - review output above${NC}"
fi