#!/bin/bash
################################################################################
# CONTINUE_UX_FIXES.sh - Automated UX Issue Resolution & Agent Coordination
# Version: 1.0.0
# Purpose: Systematically resolve critical UX issues with specialized agent coordination
# Created: 2025-09-29
################################################################################

set -e  # Exit on error

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color
BOLD='\033[1m'

# Configuration
PROJECT_ROOT="/home/ertanay/De-Sync1/apps/report-builder"
MEMORY_CONTEXT="$PROJECT_ROOT/MEMORY_CONTEXT_STABLE_RELEASE.md"
LOG_FILE="$PROJECT_ROOT/ux_fixes_$(date +%Y%m%d_%H%M%S).log"

################################################################################
# HELPER FUNCTIONS
################################################################################

log() {
    echo -e "${2:-$NC}$1${NC}" | tee -a "$LOG_FILE"
}

header() {
    echo ""
    log "╔══════════════════════════════════════════════════════════════════╗" "$CYAN"
    log "║  $1" "$CYAN"
    log "╚══════════════════════════════════════════════════════════════════╝" "$CYAN"
    echo ""
}

subheader() {
    log "┌──────────────────────────────────────────────────────────────────┐" "$BLUE"
    log "│  $1" "$BLUE"
    log "└──────────────────────────────────────────────────────────────────┘" "$BLUE"
}

error() {
    log "❌ ERROR: $1" "$RED"
}

success() {
    log "✅ SUCCESS: $1" "$GREEN"
}

warning() {
    log "⚠️  WARNING: $1" "$YELLOW"
}

info() {
    log "ℹ️  INFO: $1" "$CYAN"
}

################################################################################
# ISSUE DETECTION FUNCTIONS
################################################################################

detect_current_issues() {
    header "DETECTING CURRENT UX ISSUES"
    
    log "Analyzing Field Management Interface..." "$YELLOW"
    
    # Check if development server is running
    if lsof -i:3003 > /dev/null 2>&1; then
        success "Development server is running on port 3003"
    else
        warning "Development server not running. Will use existing server..."
        sleep 2
    fi
    
    # Test API endpoints
    subheader "Testing API Endpoints"
    
    # Test field-settings API
    log "Testing /api/field-settings endpoint..."
    FIELD_COUNT=$(curl -s http://localhost:3003/api/field-settings | jq '.data | length' 2>/dev/null || echo "0")
    
    if [ "$FIELD_COUNT" = "100" ]; then
        error "API returning only 100 fields (pageSize limitation detected)"
        echo "ISSUE_PAGESIZE_LIMIT=true" >> /tmp/ux_issues.env
    elif [ "$FIELD_COUNT" = "148" ]; then
        success "API returning all 148 fields correctly"
        echo "ISSUE_PAGESIZE_LIMIT=false" >> /tmp/ux_issues.env
    else
        warning "API returned $FIELD_COUNT fields (expected 148)"
        echo "ISSUE_PAGESIZE_LIMIT=partial" >> /tmp/ux_issues.env
    fi
    
    # Check field counts per table
    log "Checking field counts per table..."
    for table in raw_satislar raw_alislar raw_envanter raw_cariler raw_stoklar; do
        COUNT=$(curl -s "http://localhost:3003/api/field-settings?table=$table" | jq '.data | length' 2>/dev/null || echo "0")
        log "  $table: $COUNT fields"
    done
    
    # Check frontend component status
    subheader "Analyzing Frontend Components"
    
    if [ -f "$PROJECT_ROOT/src/components/ayarlar/FieldManagementTab.tsx" ]; then
        # Check for known problematic patterns
        if grep -q "selectedTable === table" "$PROJECT_ROOT/src/components/ayarlar/FieldManagementTab.tsx"; then
            error "Tab-based navigation pattern detected (should be filter-based)"
            echo "ISSUE_TAB_NAVIGATION=true" >> /tmp/ux_issues.env
        else
            info "Navigation pattern check passed"
            echo "ISSUE_TAB_NAVIGATION=false" >> /tmp/ux_issues.env
        fi
        
        if grep -q "filteredData\.length" "$PROJECT_ROOT/src/components/ayarlar/FieldManagementTab.tsx"; then
            warning "Field count calculation using filtered data (may show wrong counts)"
            echo "ISSUE_WRONG_COUNTS=true" >> /tmp/ux_issues.env
        fi
    fi
    
    # Summary of detected issues
    source /tmp/ux_issues.env 2>/dev/null || true
    
    subheader "Issue Detection Summary"
    log "🔍 Detected Issues:"
    [ "$ISSUE_PAGESIZE_LIMIT" = "true" ] && error "  • PageSize limitation (100 records max)"
    [ "$ISSUE_TAB_NAVIGATION" = "true" ] && error "  • Tab-based navigation (tables disappearing)"
    [ "$ISSUE_WRONG_COUNTS" = "true" ] && error "  • Incorrect field count display"
}

################################################################################
# AGENT COORDINATION FUNCTIONS
################################################################################

prepare_agent_briefing() {
    header "PREPARING AGENT COORDINATION BRIEFING"
    
    cat > /tmp/agent_briefing.md << 'EOF'
# AGENT COORDINATION BRIEFING - UX FIXES v2.2.1

## CRITICAL ISSUES TO RESOLVE

### 1. Frontend Specialist Agent Tasks:
**File:** `src/components/ayarlar/FieldManagementTab.tsx`

#### Issue A: Tables Disappearing on Selection
- **Current:** Tables vanish when one is selected
- **Fix:** Implement persistent sidebar with filter behavior
- **Key Changes:**
  ```tsx
  // REMOVE: Tab-like behavior
  {selectedTable === table && <Content />}
  
  // ADD: Filter-based behavior
  {allTablesVisible && (
    <Content filtered={selectedTable === table} />
  )}
  ```

#### Issue B: Wrong Field Counts
- **Current:** Shows filtered data length
- **Fix:** Show actual table field counts
- **Implementation:**
  ```tsx
  // Use tableStats from API
  const getFieldCount = (table) => {
    return tableStats[table] || 0;
  };
  ```

### 2. Backend Specialist Agent Tasks:
**File:** `src/app/api/field-settings/route.ts`

#### Issue: PageSize Limitation
- **Current:** Limited to 100 records
- **Fix:** Remove limitation or implement pagination
- **Code:**
  ```typescript
  // Remove pageSize limit
  const pageSize = parseInt(searchParams.get('pageSize') || '1000');
  
  // Or implement proper pagination
  const allFields = await getFields({ 
    page: 1, 
    pageSize: 1000 
  });
  ```

### 3. Database Specialist Agent Tasks:
**Verification:** Ensure all 148 fields are accessible
```sql
SELECT table_name, COUNT(*) as field_count 
FROM field_settings 
GROUP BY table_name;
-- Expected: raw_satislar(43), raw_alislar(33), raw_envanter(50), raw_cariler(10), raw_stoklar(12)
```

## COORDINATION WORKFLOW

1. **Frontend Agent** fixes UI behavior (2 hours)
2. **Backend Agent** removes API limitations (1 hour)
3. **Test Agent** validates all fixes (1 hour)
4. **Memory Agent** updates documentation (30 mins)

## SUCCESS CRITERIA
- [ ] All 5 tables always visible in sidebar
- [ ] Correct field counts: 43, 33, 50, 10, 12
- [ ] Filter-based selection (not tabs)
- [ ] All 148 fields accessible
- [ ] No page refreshes on selection
- [ ] Clear visual feedback

## VALIDATION TESTS
```javascript
// Test 1: All tables visible
expect(sidebar.tables.length).toBe(5);

// Test 2: Correct counts
expect(getFieldCount('raw_satislar')).toBe(43);

// Test 3: Filter behavior
clickTable('raw_satislar');
expect(sidebar.tables.length).toBe(5); // Still 5 visible

// Test 4: All fields accessible
expect(getTotalFields()).toBe(148);
```
EOF
    
    success "Agent briefing prepared at /tmp/agent_briefing.md"
}

################################################################################
# FIX IMPLEMENTATION FUNCTIONS
################################################################################

implement_frontend_fixes() {
    header "IMPLEMENTING FRONTEND FIXES"
    
    subheader "Fixing Table Selection Behavior"
    
    # Create fixed version of FieldManagementTab
    cat > /tmp/fix_field_management.tsx << 'EOF'
// Key fixes for FieldManagementTab.tsx

// 1. PERSISTENT SIDEBAR - Tables always visible
const TableSidebar = ({ tables, selectedTable, onSelectTable, tableStats }) => {
  return (
    <div className="w-64 border-r border-gray-200 bg-gray-50 p-4">
      <h3 className="text-sm font-medium text-gray-900 mb-3">Tablolar</h3>
      
      {/* ALL TABLES ALWAYS VISIBLE */}
      <div className="space-y-1">
        <button
          onClick={() => onSelectTable(null)}
          className={`w-full text-left px-3 py-2 rounded-md text-sm ${
            !selectedTable ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100'
          }`}
        >
          Tüm Tablolar
          <Badge className="ml-2">{getTotalFieldCount()}</Badge>
        </button>
        
        {tables.map(table => (
          <button
            key={table.name}
            onClick={() => onSelectTable(table.name)}
            className={`w-full text-left px-3 py-2 rounded-md text-sm ${
              selectedTable === table.name ? 'bg-blue-100 text-blue-700' : 'hover:bg-gray-100'
            }`}
          >
            {table.display_name}
            {/* CORRECT FIELD COUNT FROM STATS */}
            <Badge className="ml-2">{tableStats[table.name] || 0}</Badge>
          </button>
        ))}
      </div>
    </div>
  );
};

// 2. FILTER-BASED CONTENT - Not tab-based
const FieldContent = ({ fields, selectedTable }) => {
  // Filter fields based on selection, don't hide/show entire component
  const displayFields = selectedTable 
    ? fields.filter(f => f.table_name === selectedTable)
    : fields;
    
  return (
    <div className="flex-1 p-6">
      {displayFields.map(field => (
        <FieldCard key={field.id} field={field} />
      ))}
    </div>
  );
};

// 3. MAIN COMPONENT STRUCTURE
const FieldManagementTab = () => {
  const [selectedTable, setSelectedTable] = useState(null);
  const { data: fields } = useFieldSettings({ pageSize: 200 }); // Get ALL fields
  const { data: tableStats } = useTableStats(); // Separate API for counts
  
  return (
    <div className="flex h-full">
      {/* SIDEBAR ALWAYS VISIBLE */}
      <TableSidebar 
        tables={TABLES}
        selectedTable={selectedTable}
        onSelectTable={setSelectedTable}
        tableStats={tableStats}
      />
      
      {/* CONTENT FILTERED, NOT HIDDEN */}
      <FieldContent 
        fields={fields}
        selectedTable={selectedTable}
      />
    </div>
  );
};
EOF
    
    info "Frontend fix template created"
    
    # Create backend API fix
    cat > /tmp/fix_api_limits.ts << 'EOF'
// Fix for API pageSize limitation

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const table = searchParams.get('table');
  
  // Remove artificial limit - get ALL fields
  const pageSize = parseInt(searchParams.get('pageSize') || '200', 10);
  const page = parseInt(searchParams.get('page') || '1', 10);
  
  try {
    let query = db
      .select()
      .from(fieldSettings)
      .orderBy(asc(fieldSettings.table_name), asc(fieldSettings.sort_order));
    
    if (table) {
      query = query.where(eq(fieldSettings.table_name, table));
    }
    
    // Get ALL records without limit for complete data
    const allRecords = await query;
    
    // Return paginated if needed, but include total count
    const paginatedRecords = allRecords.slice((page - 1) * pageSize, page * pageSize);
    
    return NextResponse.json({
      success: true,
      data: pageSize >= 200 ? allRecords : paginatedRecords,
      pagination: {
        total: allRecords.length,
        page,
        pageSize,
        totalPages: Math.ceil(allRecords.length / pageSize)
      }
    });
  } catch (error) {
    console.error('Field settings fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch field settings' },
      { status: 500 }
    );
  }
}

// Add separate endpoint for table statistics
export async function GET_STATS(request: Request) {
  try {
    const stats = await db
      .select({
        table_name: fieldSettings.table_name,
        count: count()
      })
      .from(fieldSettings)
      .groupBy(fieldSettings.table_name);
    
    const statsMap = stats.reduce((acc, stat) => {
      acc[stat.table_name] = stat.count;
      return acc;
    }, {});
    
    return NextResponse.json({
      success: true,
      data: statsMap,
      total: Object.values(statsMap).reduce((sum, count) => sum + count, 0)
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch statistics' },
      { status: 500 }
    );
  }
}
EOF
    
    success "Fix templates prepared for implementation"
}

################################################################################
# VALIDATION FUNCTIONS
################################################################################

validate_fixes() {
    header "VALIDATING UX FIXES"
    
    subheader "Running Validation Tests"
    
    # Create validation test script
    cat > /tmp/validate_ux_fixes.js << 'EOF'
// UX Fix Validation Tests

const axios = require('axios');
const assert = require('assert');

const BASE_URL = 'http://localhost:3003';

async function validateFixes() {
  console.log('🧪 Starting UX Fix Validation...\n');
  
  const results = {
    passed: [],
    failed: []
  };
  
  // Test 1: API returns all 148 fields
  try {
    const response = await axios.get(`${BASE_URL}/api/field-settings`);
    assert.strictEqual(response.data.data.length, 148, 'Should return all 148 fields');
    results.passed.push('✅ API returns all 148 fields');
  } catch (error) {
    results.failed.push(`❌ API field count: ${error.message}`);
  }
  
  // Test 2: Correct counts per table
  const expectedCounts = {
    raw_satislar: 43,
    raw_alislar: 33,
    raw_envanter: 50,
    raw_cariler: 10,
    raw_stoklar: 12
  };
  
  for (const [table, expectedCount] of Object.entries(expectedCounts)) {
    try {
      const response = await axios.get(`${BASE_URL}/api/field-settings?table=${table}`);
      assert.strictEqual(response.data.data.length, expectedCount, 
        `${table} should have ${expectedCount} fields`);
      results.passed.push(`✅ ${table}: ${expectedCount} fields`);
    } catch (error) {
      results.failed.push(`❌ ${table} count: ${error.message}`);
    }
  }
  
  // Test 3: Table stats endpoint
  try {
    const response = await axios.get(`${BASE_URL}/api/field-settings/tables`);
    assert.strictEqual(response.data.data.total, 148, 'Total should be 148');
    results.passed.push('✅ Table stats endpoint working');
  } catch (error) {
    results.failed.push(`❌ Table stats: ${error.message}`);
  }
  
  // Print results
  console.log('\n📊 VALIDATION RESULTS:');
  console.log('─'.repeat(50));
  
  if (results.passed.length > 0) {
    console.log('\nPASSED TESTS:');
    results.passed.forEach(test => console.log(`  ${test}`));
  }
  
  if (results.failed.length > 0) {
    console.log('\nFAILED TESTS:');
    results.failed.forEach(test => console.log(`  ${test}`));
  }
  
  const successRate = (results.passed.length / (results.passed.length + results.failed.length)) * 100;
  console.log('\n─'.repeat(50));
  console.log(`\n🎯 Success Rate: ${successRate.toFixed(1)}%`);
  
  if (successRate === 100) {
    console.log('🎉 All UX fixes validated successfully!');
  } else {
    console.log('⚠️  Some issues remain. Please review failed tests.');
  }
  
  return successRate === 100;
}

// Run validation
validateFixes().then(success => {
  process.exit(success ? 0 : 1);
}).catch(error => {
  console.error('Validation error:', error);
  process.exit(1);
});
EOF
    
    info "Validation tests prepared"
}

################################################################################
# MAIN EXECUTION
################################################################################

main() {
    clear
    
    header "UX FIX AUTOMATION & AGENT COORDINATION SYSTEM"
    log "Version: 2.2.1" "$MAGENTA"
    log "Target: Fix Critical UX Issues" "$MAGENTA"
    log "Date: $(date)" "$MAGENTA"
    echo ""
    
    # Step 1: Detect current issues
    detect_current_issues
    
    # Step 2: Prepare agent briefing
    prepare_agent_briefing
    
    # Step 3: Show action plan
    header "ACTION PLAN FOR UX FIXES"
    
    log "${BOLD}Phase 1: Frontend Fixes${NC}" "$YELLOW"
    log "  • Fix table disappearing behavior"
    log "  • Implement persistent sidebar"
    log "  • Correct field count display"
    log "  • Change from tab to filter behavior"
    echo ""
    
    log "${BOLD}Phase 2: Backend Fixes${NC}" "$YELLOW"
    log "  • Remove pageSize limitation"
    log "  • Add table statistics endpoint"
    log "  • Ensure all 148 fields accessible"
    echo ""
    
    log "${BOLD}Phase 3: Validation${NC}" "$YELLOW"
    log "  • Run automated tests"
    log "  • Verify all fixes work"
    log "  • Update documentation"
    echo ""
    
    # Step 4: Generate fix templates
    implement_frontend_fixes
    
    # Step 5: Prepare validation
    validate_fixes
    
    # Step 6: Create agent instructions
    header "AGENT COORDINATION INSTRUCTIONS"
    
    cat > /tmp/agent_instructions.txt << 'EOF'
AGENT COORDINATION WORKFLOW
===========================

1. FRONTEND SPECIALIST:
   - Review /tmp/fix_field_management.tsx
   - Implement fixes in FieldManagementTab.tsx
   - Ensure persistent sidebar
   - Fix field count display

2. BACKEND SPECIALIST:
   - Review /tmp/fix_api_limits.ts
   - Update field-settings API
   - Remove pageSize restrictions
   - Add table stats endpoint

3. TEST SPECIALIST:
   - Run /tmp/validate_ux_fixes.js
   - Verify all 148 fields accessible
   - Check table persistence
   - Validate filter behavior

4. MEMORY AGENT:
   - Update MEMORY_CONTEXT_STABLE_RELEASE.md
   - Mark issues as resolved
   - Update version to 2.2.1
   - Document fixes applied

PRIORITY ORDER:
1. Backend API fixes (unblocks frontend)
2. Frontend UI fixes (depends on API)
3. Validation tests (confirms fixes)
4. Documentation update (captures changes)

SUCCESS METRICS:
- All 5 tables always visible ✓
- Correct counts (43,33,50,10,12) ✓
- Filter-based selection ✓
- 148 fields accessible ✓
- No UX regressions ✓
EOF
    
    success "Agent instructions created at /tmp/agent_instructions.txt"
    
    # Final summary
    header "READY FOR UX FIX IMPLEMENTATION"
    
    log "${BOLD}📁 Generated Files:${NC}" "$CYAN"
    log "  • /tmp/agent_briefing.md - Full briefing document"
    log "  • /tmp/fix_field_management.tsx - Frontend fix template"
    log "  • /tmp/fix_api_limits.ts - Backend fix template"
    log "  • /tmp/validate_ux_fixes.js - Validation tests"
    log "  • /tmp/agent_instructions.txt - Coordination workflow"
    log "  • $LOG_FILE - Session log"
    echo ""
    
    log "${BOLD}🚀 Next Steps:${NC}" "$GREEN"
    log "  1. Review agent briefing document"
    log "  2. Coordinate specialized agents"
    log "  3. Implement fixes systematically"
    log "  4. Run validation tests"
    log "  5. Update memory context"
    echo ""
    
    warning "IMPORTANT: These are CRITICAL UX issues affecting user experience!"
    info "Estimated time to fix: 4-5 hours with proper agent coordination"
    
    echo ""
    log "═══════════════════════════════════════════════════════════════════" "$CYAN"
    log "  SESSION READY - Execute fixes with specialized agents" "$BOLD"
    log "═══════════════════════════════════════════════════════════════════" "$CYAN"
}

# Run main function
main "$@"