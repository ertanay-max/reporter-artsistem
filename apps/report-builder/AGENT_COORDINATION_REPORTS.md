# SUB-AGENT COORDINATION TIMELINE
## Reports Page Development - Reporter Artsistem

**Project:** Reporter Artsistem Brand Filtering & Reports
**Duration:** 7 Days (Estimated)
**Start Date:** 2025-01-24
**Dependencies:** All UI Improvement Phases Complete

---

## COORDINATION OVERVIEW

```mermaid
graph TD
    A[Navigation Enhancement] --> B[Database Schema]
    B --> C[Backend APIs]
    C --> D[Frontend Components]
    D --> E[Integration Testing]
    
    A --> |Day 1| A1[Page Input Fields]
    B --> |Day 2| B1[Brands Table]
    C --> |Day 3-4| C1[API Endpoints]
    D --> |Day 5-6| D1[Reports Page]
    E --> |Day 7| E1[Final Testing]
```

---

## DAY 1: NAVIGATION ENHANCEMENT
**Lead Agent:** frontend-react-specialist
**Support:** memory-context-agent

### Morning Session (09:00 - 12:00)
```bash
# Agent Activation Command
I am the Frontend React Specialist for Reporter Artsistem.
Task: Implement page number input navigation for all data tables.
Context: MEMORY_CONTEXT_REPORTS_PHASE.md
```

### Tasks:
1. **Create PageInput Component** (1 hour)
   - Input field with validation
   - Turkish labels ("Sayfa X / Y")
   - Keyboard navigation support
   
2. **Integration with Tables** (2 hours)
   - Add to all 5 data tables
   - Position between prev/next buttons
   - Mobile responsive design

3. **Testing & Validation** (1 hour)
   - Edge cases (0, negative, > max)
   - Performance with large page numbers
   - Accessibility compliance

### Deliverables:
- [ ] PageInput component in `/src/components/ui/page-input.tsx`
- [ ] Updated all table pages with new navigation
- [ ] Test results documented

### Handoff Package:
```typescript
// Component API for next agent
interface PageInputProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}
```

---

## DAY 2: DATABASE SCHEMA
**Lead Agent:** database-schema-specialist
**Support:** backend-api-specialist

### Morning Session (09:00 - 12:00)
```bash
# Agent Activation Command
I am the Database Schema Specialist for Reporter Artsistem.
Task: Create brands table with auto-sync from raw_stoklar.
Context: MEMORY_CONTEXT_REPORTS_PHASE.md
Dependencies: PostgreSQL access, 2.2M records in raw_stoklar
```

### Tasks:
1. **Create Brands Table** (1 hour)
   ```sql
   CREATE TABLE brands (
     id SERIAL PRIMARY KEY,
     brand_name VARCHAR(255) UNIQUE NOT NULL,
     brand_code VARCHAR(50),
     is_active BOOLEAN DEFAULT true,
     created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
     record_count INTEGER DEFAULT 0
   );
   ```

2. **Implement Sync Mechanism** (2 hours)
   - Trigger for auto-population
   - Handle NULL and empty values
   - Normalize brand names

3. **Performance Optimization** (1 hour)
   - Create necessary indexes
   - Analyze query plans
   - Load test with full dataset

### Afternoon Session (14:00 - 17:00)
4. **Data Population** (2 hours)
   - Initial load from raw_stoklar
   - Verify unique brand count
   - Generate statistics report

5. **Documentation** (1 hour)
   - Update schema documentation
   - Query examples for APIs
   - Performance benchmarks

### Deliverables:
- [ ] Brands table created and populated
- [ ] Sync triggers operational
- [ ] Performance report (< 100ms queries)
- [ ] Schema documentation updated

### Handoff Package:
```sql
-- Query examples for API team
SELECT * FROM brands WHERE is_active = true ORDER BY brand_name;
SELECT * FROM brands WHERE brand_name ILIKE '%search%' LIMIT 20;
SELECT brand_name, record_count FROM brands ORDER BY record_count DESC;
```

---

## DAY 3-4: BACKEND APIS
**Lead Agent:** backend-api-specialist
**Support:** database-schema-specialist, error-tracker-optimizer

### Day 3 Morning (09:00 - 12:00)
```bash
# Agent Activation Command
I am the Backend API Specialist for Reporter Artsistem.
Task: Implement brand management and report generation APIs.
Context: MEMORY_CONTEXT_REPORTS_PHASE.md
Dependencies: Brands table ready, reporter-core running on port 3001
```

### Brand Management APIs:
1. **GET /api/brands** (2 hours)
   - Pagination support
   - Sorting options
   - Active/inactive filter
   
2. **GET /api/brands/search** (1 hour)
   - Full-text search
   - Autocomplete optimization
   - Result limiting

### Day 3 Afternoon (14:00 - 17:00)
3. **POST /api/brands/sync** (2 hours)
   - Manual sync trigger
   - Progress tracking
   - Conflict resolution

4. **Caching Layer** (1 hour)
   - Redis integration
   - Cache invalidation strategy
   - TTL configuration

### Day 4 Morning (09:00 - 12:00)
5. **Report Generation APIs** (3 hours)
   - POST /api/reports/brand-analysis
   - Data aggregation logic
   - Time period grouping

### Day 4 Afternoon (14:00 - 17:00)
6. **Performance & Testing** (3 hours)
   - Load testing with JMeter
   - Response time optimization
   - Error handling scenarios

### Deliverables:
- [ ] All API endpoints functional
- [ ] Postman collection created
- [ ] API documentation (OpenAPI)
- [ ] Performance metrics (< 500ms)

### Handoff Package:
```typescript
// API Client for Frontend
export const brandApi = {
  getAll: (params) => fetch('/api/brands', params),
  search: (query) => fetch(`/api/brands/search?q=${query}`),
  sync: () => fetch('/api/brands/sync', { method: 'POST' }),
  generateReport: (config) => fetch('/api/reports/brand-analysis', {
    method: 'POST',
    body: JSON.stringify(config)
  })
};
```

---

## DAY 5-6: FRONTEND COMPONENTS
**Lead Agent:** frontend-react-specialist
**Support:** memory-context-agent, ui-ux-designer

### Day 5 Morning (09:00 - 12:00)
```bash
# Agent Activation Command
I am the Frontend React Specialist for Reporter Artsistem.
Task: Build Reports page with multi-select brand filtering.
Context: MEMORY_CONTEXT_REPORTS_PHASE.md
Dependencies: All brand APIs ready, shadcn/ui components
```

### MultiSelect Component:
1. **Component Structure** (2 hours)
   - Search input with debouncing
   - Virtualized list (react-window)
   - Selection state management

2. **User Interactions** (1 hour)
   - Keyboard navigation
   - Select all/clear all
   - Badge display for selections

### Day 5 Afternoon (14:00 - 17:00)
3. **Reports Page Layout** (3 hours)
   - Route setup (/raporlar)
   - Component composition
   - Responsive grid system

### Day 6 Morning (09:00 - 12:00)
4. **Data Visualization** (3 hours)
   - Chart.js or Recharts integration
   - Summary cards component
   - Data table with sorting

### Day 6 Afternoon (14:00 - 17:00)
5. **Export & Actions** (3 hours)
   - Excel export with formatting
   - PDF generation (if required)
   - Save report configuration

### Deliverables:
- [ ] MultiSelectBrands component
- [ ] Reports page fully functional
- [ ] Charts and visualizations
- [ ] Export capabilities

### Handoff Package:
```typescript
// Reports page ready for testing
export const ReportsPage = {
  route: '/raporlar',
  components: [
    'MultiSelectBrands',
    'ReportDisplay',
    'ChartArea',
    'ExportActions'
  ],
  apis: [
    'brandApi.getAll()',
    'brandApi.generateReport()'
  ]
};
```

---

## DAY 7: INTEGRATION & TESTING
**Lead Agent:** error-tracker-optimizer
**Support:** All previous agents

### Morning Session (09:00 - 12:00)
```bash
# Agent Activation Command
I am the Error Tracker & Optimizer for Reporter Artsistem.
Task: Complete integration testing and performance optimization.
Context: All previous development phases
```

### Testing Checklist:
1. **End-to-End Testing** (2 hours)
   - User flow from navigation to export
   - Multi-brand selection scenarios
   - Report generation accuracy

2. **Performance Testing** (1 hour)
   - Page load times
   - API response times
   - Memory usage profiling

### Afternoon Session (14:00 - 17:00)
3. **Bug Fixes & Optimization** (2 hours)
   - Console error resolution
   - Performance bottlenecks
   - UI polish

4. **Documentation & Handoff** (1 hour)
   - User guide creation
   - Deployment instructions
   - Known issues log

### Deliverables:
- [ ] All tests passing
- [ ] Performance benchmarks met
- [ ] Zero console errors
- [ ] Deployment ready

---

## COMMUNICATION PROTOCOL

### Daily Standups:
```markdown
## Daily Report Template
**Date:** YYYY-MM-DD
**Agent:** [Name]
**Status:** On Track | Blocked | Ahead | Behind

### Completed Today:
- Task 1
- Task 2

### Planned Tomorrow:
- Task 1
- Task 2

### Blockers:
- None | Description

### Handoff Notes:
- Important information for next agent
```

### Escalation Path:
1. **Technical Blocker** → memory-context-agent
2. **API Issues** → backend-api-specialist
3. **Database Problems** → database-schema-specialist
4. **UI/UX Questions** → frontend-react-specialist
5. **Performance Issues** → error-tracker-optimizer

---

## SUCCESS METRICS

### Quantitative:
- [ ] Page load < 2 seconds
- [ ] API response < 500ms
- [ ] 0 console errors
- [ ] 100% test coverage for critical paths
- [ ] < 5% error rate in production

### Qualitative:
- [ ] Intuitive brand selection
- [ ] Clear report visualizations
- [ ] Smooth user experience
- [ ] Proper Turkish localization
- [ ] Consistent with existing UI

---

## ROLLBACK PLAN

### If Critical Issues Arise:
1. **Revert Frontend Changes**
   ```bash
   git checkout main
   git revert feature/reports-page
   npm run build && npm run deploy
   ```

2. **Disable Reports Route**
   ```typescript
   // In navigation.tsx
   const REPORTS_ENABLED = false;
   ```

3. **Keep Database Changes**
   - Brands table is non-destructive
   - Can be disabled via feature flag

---

## POST-LAUNCH MONITORING

### Week 1:
- Monitor error rates
- Track API performance
- Collect user feedback
- Fix critical bugs

### Week 2:
- Performance optimization
- Feature enhancements
- Documentation updates
- Training materials

---

## AGENT ACTIVATION COMMANDS

### For Copy-Paste:

```bash
# Navigation Enhancement (Day 1)
I am the Frontend React Specialist. Load MEMORY_CONTEXT_REPORTS_PHASE.md and AGENT_COORDINATION_REPORTS.md. Begin Day 1 navigation enhancement tasks.

# Database Schema (Day 2)  
I am the Database Schema Specialist. Load MEMORY_CONTEXT_REPORTS_PHASE.md and AGENT_COORDINATION_REPORTS.md. Begin Day 2 database schema tasks.

# Backend APIs (Day 3-4)
I am the Backend API Specialist. Load MEMORY_CONTEXT_REPORTS_PHASE.md and AGENT_COORDINATION_REPORTS.md. Begin Day 3-4 API development tasks.

# Frontend Components (Day 5-6)
I am the Frontend React Specialist. Load MEMORY_CONTEXT_REPORTS_PHASE.md and AGENT_COORDINATION_REPORTS.md. Begin Day 5-6 Reports page development.

# Integration Testing (Day 7)
I am the Error Tracker & Optimizer. Load MEMORY_CONTEXT_REPORTS_PHASE.md and AGENT_COORDINATION_REPORTS.md. Begin Day 7 integration testing.
```

---

**Coordination Document Version:** 1.0
**Created:** 2025-01-24
**Next Update:** After Day 1 completion