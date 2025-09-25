# MEMORY CONTEXT - PHASE 2 SESSION HANDOFF
Date: 2025-01-24
Previous Session: Phase 1 Complete (Reports Page with Brand Filtering)
Next Session: Phase 2 (Cari/Customer Filtering)

## PROJECT CONTEXT SUMMARY

### Project: Reporter Artsistem
**Type**: Turkish Business Reporting System
**Stack**: Next.js 14, PostgreSQL, TypeScript, Tailwind CSS
**Architecture**: App Router, Server Components, API Routes
**Database**: PostgreSQL with Turkish collation

### Current State
**Phase 1**: COMPLETE - Reports page with brand filtering fully operational
**Phase 2**: READY TO START - Customer filtering implementation planned
**Production Status**: Phase 1 is production-ready, zero errors

## CODEBASE STRUCTURE

### Critical Directories
```
/home/ertanay/De-Sync1/apps/report-builder/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── data/          # Data table endpoints (complete)
│   │   │   └── filters/       # Filter endpoints
│   │   │       ├── brands/    # Brand filtering (complete)
│   │   │       └── customers/ # Customer filtering (TO CREATE)
│   │   ├── raporlar/         # Reports page (TO UPDATE)
│   │   └── veri-tablolari/   # Data tables (complete)
│   ├── components/
│   │   └── ui/
│   │       ├── multi-select-brand.tsx    # Reference implementation
│   │       └── multi-select-customer.tsx # TO CREATE
│   └── lib/
│       ├── database.ts        # DB connection
│       └── turkish-utils.ts   # Turkish helpers
```

### Database Tables
```sql
-- Raw Data Tables (Source)
raw_stoklar    -- 10 columns, products/brands
raw_cariler    -- 6 columns, customers (PHASE 2 SOURCE)
raw_satislar   -- 40 columns, sales
raw_alislar    -- 30 columns, purchases
raw_envanter   -- 48 columns, inventory

-- Performance Tables
brands         -- 4 columns, 176 records (COMPLETE)
customers      -- TO CREATE in Phase 2
```

## PHASE 2 TECHNICAL REQUIREMENTS

### Database Requirements
```sql
-- Customer table structure needed
CREATE TABLE customers (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,      -- from cari_kodu
    name VARCHAR(255) NOT NULL,            -- from cari_unvan
    normalized_name VARCHAR(255) NOT NULL, -- for search
    is_active BOOLEAN DEFAULT true,
    item_count INTEGER DEFAULT 0,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

-- Source: raw_cariler columns
-- cari_kodu, cari_unvan, islemtar, meblag0, fiyatkodu, islemtur
```

### API Requirements
```typescript
// Endpoint: GET /api/filters/customers
// Response time: <300ms (matching brand performance)
// Features: Search, pagination, Turkish support
// Reference: /api/filters/brands implementation
```

### Frontend Requirements
```typescript
// Component: MultiSelectCustomer
// Location: src/components/ui/multi-select-customer.tsx
// Features: Same as MultiSelectBrand
// - Search with 300ms debounce
// - Badge management
// - Duplicate prevention
// Integration: Add to Reports page alongside brands
```

## IMPLEMENTATION PATTERNS TO FOLLOW

### 1. Database Pattern (from brands)
```sql
-- Auto-sync trigger pattern
CREATE TRIGGER trigger_sync_customers
AFTER INSERT OR UPDATE ON raw_cariler
FOR EACH ROW
EXECUTE FUNCTION sync_customers_from_cariler();
```

### 2. API Pattern (from brands)
```typescript
// Caching pattern
const cacheKey = `customers:${searchTerm}:${limit}:${offset}`;
const cached = cache.get(cacheKey);
if (cached) return cached;

// Turkish normalization pattern
const normalizedSearch = turkishToLower(searchTerm);
```

### 3. Component Pattern (from brands)
```typescript
// State management pattern
const [selectedCustomers, setSelectedCustomers] = useState<string[]>([]);
const [searchTerm, setSearchTerm] = useState('');
const debouncedSearch = useDebounce(searchTerm, 300);
```

## PERFORMANCE BENCHMARKS ACHIEVED

### Phase 1 Metrics (Target for Phase 2)
- Brand API: 243ms average (Target: <500ms)
- Database query: 0.031ms (51x improvement)
- Search debounce: 300ms optimal
- Zero console errors
- Mobile responsive

### Phase 2 Targets
- Customer API: <300ms
- Combined filtering: <500ms
- Maintain zero errors
- Same UI performance

## KNOWN ISSUES AND RESOLUTIONS

### From Phase 1 (Resolved)
1. **Badge State Management**: Direct state update instead of derived
2. **Turkish Search**: Database-level normalization more efficient
3. **Performance**: Dedicated tables crucial for speed
4. **Auto-sync**: Triggers ensure data consistency

### For Phase 2 (Considerations)
1. **Data Volume**: raw_cariler may have more records than brands
2. **Combined Filters**: Need efficient query for brand + customer
3. **UI Space**: Managing multiple filter displays
4. **State Complexity**: Coordinating two filter states

## SESSION STARTUP CHECKLIST

### Prerequisites Verification
- [ ] PostgreSQL running and accessible
- [ ] Node.js environment ready
- [ ] All dependencies installed
- [ ] Previous session files intact

### Initial Tasks for Phase 2
1. **Analyze raw_cariler data**
   ```sql
   SELECT COUNT(DISTINCT cari_kodu) FROM raw_cariler;
   SELECT COUNT(DISTINCT cari_unvan) FROM raw_cariler;
   ```

2. **Create customers table**
   - Use provided schema
   - Add indexes for performance
   - Implement auto-sync triggers

3. **Build API endpoint**
   - Copy pattern from brands endpoint
   - Adapt for customer fields
   - Test performance

4. **Create UI component**
   - Duplicate multi-select-brand.tsx
   - Adapt for customers
   - Integrate with Reports page

## AGENT COORDINATION NOTES

### Primary Agents for Phase 2
1. **database-schema-specialist**: Lead for Days 8-9
2. **backend-api-specialist**: Lead for Days 10-11
3. **frontend-react-specialist**: Lead for Days 12-13
4. **testing-specialist**: Lead for Day 14

### Supporting Agents
- **typescript-quality-specialist**: Type definitions throughout
- **turkish-localization-specialist**: Character handling
- **performance-monitoring-specialist**: Continuous monitoring
- **error-tracker-optimizer**: Quality assurance

## CRITICAL SUCCESS FACTORS

### Must Have
- Customer table with auto-sync from raw_cariler
- API endpoint with <300ms response
- Multi-select component with search
- Integration with existing Reports page
- Combined brand + customer filtering

### Nice to Have
- Customer count display
- Recently selected customers
- Export filtered results
- Advanced search operators

## COMMAND TO START PHASE 2

```bash
# Execute this to begin Phase 2 implementation
cd /home/ertanay/De-Sync1/apps/report-builder

# First, check customer data volume
psql -U postgres -d reporter_artsistem -c "
  SELECT 
    COUNT(DISTINCT cari_kodu) as unique_customers,
    COUNT(*) as total_records
  FROM raw_cariler
  WHERE cari_kodu IS NOT NULL;
"

# Then start implementation
echo "Phase 2: Customer Filtering - Starting"
echo "Step 1: Creating customers performance table..."
```

## FINAL NOTES
- Phase 1 is complete and stable - do not modify existing brand functionality
- Follow established patterns for consistency
- Maintain performance benchmarks
- Keep Turkish character support throughout
- Test combined filtering thoroughly
- Document any architectural decisions

**Session Ready for Handoff**
All context preserved, patterns documented, next steps clear.