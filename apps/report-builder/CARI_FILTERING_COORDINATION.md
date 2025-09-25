# CARI FILTERING IMPLEMENTATION COORDINATION
**Coordinator**: Memory & Context Agent  
**Date**: 2025-01-24  
**Phase**: 2 - Customer Filtering  
**Status**: INITIATED

## EXECUTIVE SUMMARY

Implementing Cari (Customer) filtering system following successful Brand filtering patterns. The system will handle 36,879 records with approximately 5,000-10,000 unique customers, requiring optimized performance and Turkish character support.

## COORDINATION PLAN

### TASK 1: DATABASE PERFORMANCE ANALYSIS
**Assigned To**: Database Schema Specialist  
**Priority**: HIGH  
**Deadline**: Immediate

#### Requirements:
1. **Execute Performance Analysis**:
   - Run queries in `/apps/report-builder/cari-filtering-analysis.sql`
   - Test direct query performance on raw_cariler (36,879 records)
   - Measure query times for:
     - Basic SELECT with DISTINCT (target < 50ms)
     - Search with ILIKE and Turkish characters (target < 100ms)
     - COUNT queries for pagination (target < 30ms)

2. **Evaluate Approaches**:
   - **Option A - Direct Query**: If performance < 50ms, use raw_cariler directly
   - **Option B - View**: If 50-100ms, create v_cari_filter view
   - **Option C - Materialized View**: If 100-200ms, use mv_cari_filter with periodic refresh
   - **Option D - Optimized Table**: If > 200ms, create cariler table like brands

3. **Deliverables**:
   - Performance metrics report
   - Recommended approach with justification
   - Final SQL implementation script
   - Index optimization strategy

4. **Key Columns to Index**:
   - cari_kod (primary filter)
   - cari_unvan (display and search)
   - cari_doviz_cinsi (currency filter)
   - Normalized search text for Turkish support

---

### TASK 2: BACKEND API IMPLEMENTATION
**Assigned To**: Backend API Specialist  
**Priority**: HIGH  
**Prerequisites**: Task 1 completion  

#### Requirements:
1. **Create `/api/filters/cariler` Endpoint**:
   ```typescript
   // Expected Interface
   interface CariFilterItem {
     cari_kod: string;
     cari_unvan: string;
     cari_doviz_cinsi: string;
   }
   
   interface CariFilterResponse {
     cariler: CariFilterItem[];
     total: number;
     pagination: {...}
   }
   ```

2. **Implementation Pattern** (Follow brands API):
   - Location: `/apps/report-builder/src/app/api/filters/cariler/route.ts`
   - Copy structure from `/api/filters/brands/route.ts`
   - Implement GET method with:
     - Search parameter with Turkish normalization
     - Pagination (limit max 500, default 50)
     - Relevance-based sorting for search results
     - Cache headers (5 minutes)

3. **Turkish Character Handling**:
   ```typescript
   // Normalize search term
   const normalizeturkish = (text: string) => {
     return text.toLowerCase()
       .replace(/ı/g, 'i')
       .replace(/ğ/g, 'g')
       .replace(/ü/g, 'u')
       .replace(/ş/g, 's')
       .replace(/ç/g, 'c')
       .replace(/ö/g, 'o');
   };
   ```

4. **Query Optimization**:
   - Use database schema specialist's recommendation
   - Implement proper parameterized queries
   - Add timeout handling (30 seconds max)

5. **Error Handling**:
   - 400: Invalid parameters
   - 408: Timeout
   - 500: Database errors
   - 503: Connection errors

---

### TASK 3: FRONTEND COMPONENT IMPLEMENTATION
**Assigned To**: Frontend React Specialist  
**Priority**: HIGH  
**Prerequisites**: Task 2 completion  

#### Requirements:
1. **Create MultiSelectCari Component**:
   - Location: `/apps/report-builder/src/components/ui/multi-select-cari.tsx`
   - Copy pattern from `multi-select-brand.tsx`
   - Adapt interfaces for Cari data

2. **Component Features**:
   ```typescript
   interface Cari {
     cari_kod: string;
     cari_unvan: string;
     cari_doviz_cinsi: string;
   }
   
   interface MultiSelectCariProps {
     selectedCariler: Cari[];
     onCarilerChange: (cariler: Cari[]) => void;
     placeholder?: string;
   }
   ```

3. **Display Format**:
   - Primary: cari_unvan (customer name)
   - Secondary: cari_kod (customer code)
   - Badge: cari_doviz_cinsi (currency) - optional

4. **API Integration**:
   - Add to `/apps/report-builder/src/lib/api-client.ts`:
   ```typescript
   export const fetchCariler = async (params) => {
     const response = await fetch('/api/filters/cariler');
     return response.json();
   };
   ```

5. **Turkish UI Labels**:
   - Placeholder: "Cari seçiniz..."
   - Search: "Cari ara..."
   - Selected: "X cari seçildi"
   - Clear: "Tümünü Temizle"
   - No results: "Arama kriterine uygun cari bulunamadı"

---

### TASK 4: INTEGRATION TESTING
**Assigned To**: All Specialists (Coordinated)  
**Priority**: MEDIUM  
**Prerequisites**: Tasks 1-3 completion  

#### Test Scenarios:
1. **Performance Tests**:
   - API response < 300ms
   - Search debounce at 300ms
   - Database query < 50ms
   - UI interaction < 100ms

2. **Functional Tests**:
   - Search with Turkish characters (İ, Ğ, Ü, Ş, Ç, Ö)
   - Multiple selection/deselection
   - Pagination with > 1000 results
   - Combined brand + cari filtering

3. **Edge Cases**:
   - Empty search results
   - Special characters in cari_kod
   - Very long cari_unvan (> 100 chars)
   - Null/empty currency values

---

## COORDINATION CHECKPOINTS

### Checkpoint 1: Database Decision (After Task 1)
- [ ] Performance metrics collected
- [ ] Approach selected (View/Materialized/Table)
- [ ] SQL scripts finalized
- [ ] Indexes created

### Checkpoint 2: API Ready (After Task 2)
- [ ] Endpoint accessible at /api/filters/cariler
- [ ] Search functionality working
- [ ] Pagination implemented
- [ ] Response time < 300ms

### Checkpoint 3: UI Integration (After Task 3)
- [ ] MultiSelectCari component created
- [ ] Integrated with Reports page
- [ ] Turkish labels implemented
- [ ] Responsive design verified

### Checkpoint 4: Production Ready (After Task 4)
- [ ] All tests passing
- [ ] Performance targets met
- [ ] No console errors
- [ ] Documentation updated

---

## TECHNICAL CONTEXT

### Existing Patterns to Follow:
1. **Database**: See `create-brands-table.sql` for optimization patterns
2. **API**: See `/api/filters/brands/route.ts` for endpoint structure
3. **Frontend**: See `multi-select-brand.tsx` for component pattern
4. **Styling**: Use existing Tailwind classes and shadcn/ui components

### Key Files for Reference:
- Database config: `/apps/report-builder/src/lib/database.ts`
- API client: `/apps/report-builder/src/lib/api-client.ts`
- Turkish utils: `/apps/report-builder/src/lib/turkish-utils.ts`
- UI components: `/apps/report-builder/src/components/ui/`

### Performance Benchmarks (from Brands):
- Brands table: 1,076 unique records
- API response: ~200ms average
- Search: 300ms debounced
- UI update: < 100ms

### Database Statistics:
- raw_cariler: 36,879 total records
- Expected unique: ~5,000-10,000 customers
- Key columns: cari_kod, cari_unvan, cari_doviz_cinsi
- Turkish characters prevalent in cari_unvan

---

## RISK MITIGATION

### Risk 1: Performance Degradation
**Mitigation**: Start with view, upgrade to materialized/table if needed

### Risk 2: Turkish Character Issues
**Mitigation**: Database-level normalization with TRANSLATE function

### Risk 3: Large Result Sets
**Mitigation**: Implement pagination, limit to 500 records per request

### Risk 4: Integration Conflicts
**Mitigation**: Follow exact patterns from brands implementation

---

## SUCCESS CRITERIA

✅ **Technical Requirements**:
- Database query performance < 50ms
- API response time < 300ms
- Zero TypeScript errors
- Full Turkish character support

✅ **Functional Requirements**:
- Multi-select with search
- Badge management
- Pagination support
- Currency display

✅ **Quality Standards**:
- Follows existing code patterns
- Proper error handling
- Comprehensive logging
- Mobile responsive

---

## COMMUNICATION PROTOCOL

1. **Status Updates**: Each specialist reports completion in this document
2. **Blockers**: Immediately flag in coordination section
3. **Code Reviews**: Cross-check between specialists before integration
4. **Testing**: Collaborative testing after each task completion

---

## DELEGATION TRACKING

| Task | Specialist | Status | Started | Completed | Notes |
|------|-----------|--------|---------|-----------|-------|
| Database Analysis | Database Schema | PENDING | - | - | Awaiting start |
| API Development | Backend API | BLOCKED | - | - | Waiting for Task 1 |
| UI Component | Frontend React | BLOCKED | - | - | Waiting for Task 2 |
| Integration Tests | All Teams | BLOCKED | - | - | Waiting for Tasks 1-3 |

---

## NEXT IMMEDIATE ACTION

**For Database Schema Specialist**:
1. Connect to PostgreSQL database
2. Run performance analysis queries from `cari-filtering-analysis.sql`
3. Record execution times and query plans
4. Make recommendation: View, Materialized View, or Table
5. Create final implementation script
6. Report back with metrics and decision

**Expected Timeline**: 1-2 hours for analysis and recommendation

---

*This coordination document should be updated by each specialist upon task completion.*