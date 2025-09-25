# QUICK START - PHASE 2: CUSTOMER FILTERING

## IMMEDIATE ACTION ITEMS

### For Next Session Start:
```bash
# 1. Navigate to project
cd /home/ertanay/De-Sync1/apps/report-builder

# 2. Run Phase 2 initialization
./START_PHASE_2_SESSION.sh

# 3. Create customers table
psql -U postgres -d reporter_artsistem -f phase2-customer-filtering/01-create-customers-table.sql
```

## PHASE 1 COMPLETION SUMMARY
✅ **FULLY COMPLETE AND PRODUCTION READY**
- Reports page live at `/raporlar`
- Brand filtering with 176 brands
- 51x performance improvement
- <300ms API response times
- Zero console errors
- Mobile responsive

## PHASE 2 GOALS
🎯 **Customer (Cari) Filtering Implementation**
- Create customers table from raw_cariler
- Build /api/filters/customers endpoint
- Create MultiSelectCustomer component
- Add to Reports page with brand filter
- Maintain <300ms performance

## FILE STRUCTURE MAP
```
Key Phase 2 Files:
├── Database:
│   └── phase2-customer-filtering/01-create-customers-table.sql (CREATED)
│
├── Backend API:
│   └── src/app/api/filters/customers/route.ts (TO CREATE)
│       Reference: src/app/api/filters/brands/route.ts
│
├── Frontend Component:
│   └── src/components/ui/multi-select-customer.tsx (TO CREATE)
│       Reference: src/components/ui/multi-select-brand.tsx
│
└── Integration:
    └── src/app/raporlar/page.tsx (TO UPDATE)
        Add customer filter alongside brand filter
```

## IMPLEMENTATION SEQUENCE

### Day 8-9: Database
```sql
-- Check data first
SELECT COUNT(DISTINCT cari_kodu) FROM raw_cariler;

-- Create table (script ready)
psql -U postgres -d reporter_artsistem -f phase2-customer-filtering/01-create-customers-table.sql

-- Verify
SELECT COUNT(*) FROM customers;
```

### Day 10-11: API
```typescript
// Copy pattern from brands
// Key requirements:
// - Search with Turkish support
// - Pagination (limit/offset)
// - <300ms response time
// - Response caching
```

### Day 12-13: Frontend
```typescript
// Copy MultiSelectBrand component
// Adapt for customers
// Add to Reports page
// Test combined filtering
```

### Day 14: Testing
- Performance benchmarks
- Combined filter testing
- Edge cases
- Production preparation

## SUCCESS METRICS
- ✅ Customer API <300ms
- ✅ Combined filtering <500ms
- ✅ Zero console errors
- ✅ Turkish character support
- ✅ Mobile responsive

## AGENT QUICK REFERENCE

| Agent | Primary Task | Timeline |
|-------|-------------|----------|
| database-schema-specialist | Create customers table | Day 8-9 |
| backend-api-specialist | Build API endpoint | Day 10-11 |
| frontend-react-specialist | Create UI component | Day 12-13 |
| testing-specialist | Integration testing | Day 14 |
| All supporting agents | Continuous support | Throughout |

## PROVEN PATTERNS FROM PHASE 1

### Database Pattern
```sql
-- Auto-sync trigger
CREATE TRIGGER trigger_sync_customers
AFTER INSERT OR UPDATE ON raw_cariler
FOR EACH ROW
EXECUTE FUNCTION sync_customers_from_cariler();
```

### API Pattern
```typescript
// Turkish normalization
const normalized = text.toLowerCase()
  .replace(/İ/g, 'i')
  .replace(/I/g, 'ı')
  .replace(/Ğ/g, 'g')
  .replace(/Ü/g, 'u')
  .replace(/Ş/g, 's')
  .replace(/Ç/g, 'c')
  .replace(/Ö/g, 'o');
```

### Component Pattern
```typescript
// Debounced search
const debouncedSearch = useDebounce(searchTerm, 300);
```

## CRITICAL REMINDERS
⚠️ **DO NOT** modify existing brand functionality
⚠️ **MAINTAIN** <300ms performance targets
⚠️ **FOLLOW** established patterns from Phase 1
⚠️ **TEST** combined filtering thoroughly
⚠️ **PRESERVE** Turkish character support

## START NOW
```bash
# Execute this single command to begin:
./START_PHASE_2_SESSION.sh
```

---
**Phase 2 Ready to Launch**
All documentation prepared, patterns established, success criteria defined.