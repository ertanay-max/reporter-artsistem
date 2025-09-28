# PERMANENT DATA SYNC IMPLEMENTATION COORDINATION

## PROJECT OVERVIEW
**Project**: Reporter Artsistem - Permanent Historical Data Sync
**Scope**: Import 2007-2025 Q1 historical data permanently for satislar/alislar tables
**Status**: PLANNING
**Coordination Lead**: Memory & Context Agent
**Start Date**: 2025-09-27

## SYSTEM ARCHITECTURE CONTEXT

### Current Infrastructure
- **Database**: PostgreSQL with raw_satislar, raw_alislar tables (need clearing)
- **API Endpoint**: http://10.12.15.4:8098/api/satis-alis-envanter/
- **Authentication**: Basic Auth (apiuser_local/x6TZluUgNl3zlMyt)
- **Quarterly System**: Exists in /apps/report-builder/src/lib/quarterly-*
- **Frontend**: UnifiedSyncDashboard with QuarterlyMigrationPanel components

### Key Files and Locations
```
/apps/report-builder/
  ├── src/
  │   ├── app/api/sync/quarterly/
  │   │   ├── start/route.ts      # Quarterly sync start endpoint
  │   │   ├── resume/route.ts     # Resume functionality
  │   │   └── status/route.ts     # Status tracking
  │   ├── components/sync/
  │   │   ├── UnifiedSyncDashboard.tsx
  │   │   └── quarterly/
  │   │       ├── QuarterlyMigrationPanel.tsx
  │   │       └── QuarterlyProgressTracker.tsx
  │   ├── hooks/
  │   │   └── useQuarterlySync.ts
  │   └── lib/
  │       ├── external-api-client.ts
  │       ├── quarterly-session-manager.ts
  │       └── quarterly-error-handler.ts
```

## IMPLEMENTATION PHASES

### PHASE 1: DATABASE PREPARATION
**Status**: PENDING
**Lead Agent**: database-schema-specialist
**Supporting**: backend-api-specialist

#### Tasks:
- [ ] Clear raw_satislar table completely
- [ ] Clear raw_alislar table completely
- [ ] Verify table schemas match API response format
- [ ] Disable indexes temporarily for bulk insert
- [ ] Configure PostgreSQL bulk insert settings
- [ ] Create backup of current data

#### Technical Details:
```sql
-- Clear tables
DELETE FROM raw_satislar;
DELETE FROM raw_alislar;

-- Disable indexes
ALTER TABLE raw_satislar DISABLE TRIGGER ALL;
ALTER TABLE raw_alislar DISABLE TRIGGER ALL;

-- After load, re-enable
ALTER TABLE raw_satislar ENABLE TRIGGER ALL;
ALTER TABLE raw_alislar ENABLE TRIGGER ALL;
```

### PHASE 2: PERMANENT DATA DOWNLOAD SYSTEM
**Status**: PENDING
**Lead Agent**: backend-api-specialist
**Supporting**: minimal-system-planner

#### Tasks:
- [ ] Create /scripts/download-permanent-historical-data.ts
- [ ] Generate 144+ quarterly URLs (2007-2025 Q1)
- [ ] Implement batch processing with error handling
- [ ] Add progress logging and status reporting
- [ ] Include data validation and integrity checks
- [ ] Implement rate limiting (max 2 requests/second)

#### Implementation Requirements:
```typescript
// Quarter generation logic
const quarters = [];
for (let year = 2007; year <= 2025; year++) {
  const maxQuarter = year === 2025 ? 1 : 4;
  for (let quarter = 1; quarter <= maxQuarter; quarter++) {
    quarters.push({ year, quarter });
  }
}
// Total: 18 years * 4 quarters + 1 quarter = 73 quarters per table
// 73 quarters * 2 tables (satislar, alislar) = 146 API calls
```

### PHASE 3: SYNC BOUNDARY CONFIGURATION
**Status**: PENDING
**Lead Agent**: backend-api-specialist
**Supporting**: database-schema-specialist

#### Tasks:
- [ ] Update quarterly/start/route.ts with permanent data boundary
- [ ] Set cutoff date: 2025-04-01 (Q2 2025 onwards for ongoing sync)
- [ ] Modify quarter calculation logic
- [ ] Add permanent data status checks
- [ ] Update metadata tables

#### Boundary Logic:
```typescript
const PERMANENT_DATA_END_DATE = '2025-03-31'; // End of Q1 2025
const ONGOING_SYNC_START_DATE = '2025-04-01'; // Start of Q2 2025

// Only sync quarters after permanent data boundary
if (quarterEndDate <= PERMANENT_DATA_END_DATE) {
  console.log(`Quarter ${year}Q${quarter} is permanent data, skipping`);
  continue;
}
```

### PHASE 4: FRONTEND DASHBOARD UPDATES
**Status**: PENDING
**Lead Agent**: frontend-react-specialist
**Supporting**: design-validation-enforcer

#### Tasks:
- [ ] Update UnifiedSyncDashboard.tsx
- [ ] Show permanent data status (2007-2025 Q1) as completed
- [ ] Add visual indicators for permanent vs ongoing data
- [ ] Update useQuarterlySync.ts hook
- [ ] Modify QuarterlyProgressTracker component
- [ ] Ensure TweakCN Twitter theme compliance

#### UI Requirements:
- Permanent data: Show as locked/completed with different color
- Ongoing data: Show as syncable with progress indicators
- Timeline visualization: Split view showing permanent vs ongoing periods

### PHASE 5: REGULAR SYNC MAINTENANCE
**Status**: PENDING
**Lead Agent**: backend-api-specialist
**Supporting**: frontend-react-specialist

#### Tasks:
- [ ] Maintain existing sync for raw_stoklar table
- [ ] Maintain existing sync for raw_cariler table
- [ ] Maintain existing sync for raw_envanter table
- [ ] Ensure no changes to these table sync mechanisms
- [ ] Verify frontend controls remain active

#### Important Notes:
- These tables don't use date filtering (full refresh each time)
- No changes needed to their sync logic
- Continue normal 5-minute interval sync

### PHASE 6: TESTING AND VALIDATION
**Status**: PENDING
**Lead Agent**: error-tracker-optimizer
**Supporting**: database-schema-specialist, backend-api-specialist

#### Tasks:
- [ ] Verify all 146 quarters downloaded correctly
- [ ] Check for missing quarters or data gaps
- [ ] Validate data format consistency
- [ ] Test boundary configuration
- [ ] Verify ongoing sync starts from correct date
- [ ] Test pause/resume functionality
- [ ] Monitor database performance
- [ ] Check API response times

## COORDINATION MATRIX

| Agent | Primary Responsibilities | Dependencies | Status |
|-------|-------------------------|--------------|--------|
| database-schema-specialist | Database prep, schema validation, performance optimization | None | PENDING |
| backend-api-specialist | API integration, sync logic, boundary configuration | Database ready | PENDING |
| frontend-react-specialist | Dashboard updates, UI components, user experience | Backend APIs ready | PENDING |
| error-tracker-optimizer | Testing, validation, performance monitoring | All phases complete | PENDING |
| memory-context-manager | Coordination, progress tracking, issue resolution | All agents | ACTIVE |

## RISK ASSESSMENT

### High Priority Risks:
1. **Data Loss**: Ensure backup before clearing tables
2. **API Overload**: Implement proper rate limiting
3. **Memory Issues**: Use batch processing for large datasets
4. **Boundary Errors**: Thoroughly test cutoff date logic

### Mitigation Strategies:
- Create full database backup before starting
- Implement exponential backoff for API calls
- Process quarters sequentially, not in parallel
- Add comprehensive logging at every step
- Create rollback procedures for each phase

## PROGRESS TRACKING

### Overall Progress: 0/6 Phases Complete

| Phase | Status | Start Time | End Time | Issues |
|-------|--------|------------|----------|--------|
| Phase 1: Database Prep | PENDING | - | - | - |
| Phase 2: Download System | PENDING | - | - | - |
| Phase 3: Boundary Config | PENDING | - | - | - |
| Phase 4: Frontend Updates | PENDING | - | - | - |
| Phase 5: Regular Sync | PENDING | - | - | - |
| Phase 6: Testing | PENDING | - | - | - |

## TECHNICAL SPECIFICATIONS

### API Call Pattern:
```
GET http://10.12.15.4:8098/api/satis-alis-envanter/get-satislar?beginDate=2007-01-01&endDate=2007-03-31
GET http://10.12.15.4:8098/api/satis-alis-envanter/get-satislar?beginDate=2007-04-01&endDate=2007-06-30
...
GET http://10.12.15.4:8098/api/satis-alis-envanter/get-satislar?beginDate=2025-01-01&endDate=2025-03-31
```

### Database Insert Pattern:
```sql
-- Use COPY for bulk insert (fastest method)
COPY raw_satislar (columns...) FROM STDIN WITH (FORMAT csv);
-- Or use multi-value INSERT
INSERT INTO raw_satislar (columns...) VALUES (...), (...), ...;
```

### Memory Management:
- Process one quarter at a time
- Clear variables after each quarter
- Use streaming for large responses
- Implement garbage collection triggers

## COMMUNICATION LOG

### 2025-09-27 - Initial Planning
- Created comprehensive implementation plan
- Identified all required agents and their roles
- Established coordination structure
- Set up progress tracking system

## NEXT STEPS

1. **Immediate Actions**:
   - Database specialist to begin Phase 1 preparation
   - Backend specialist to review existing quarterly system
   - Frontend specialist to analyze current dashboard components

2. **Coordination Points**:
   - Daily status updates at phase transitions
   - Immediate escalation for blocking issues
   - Cross-agent validation at integration points

3. **Success Metrics**:
   - All historical data (2007-2025 Q1) successfully imported
   - Zero data loss or corruption
   - Ongoing sync functioning from Q2 2025
   - Dashboard accurately reflecting data status
   - System performance maintained

## AGENT ACTIVATION SEQUENCE

1. **database-schema-specialist**: Start Phase 1 immediately
2. **backend-api-specialist**: Begin Phase 2 prep, await Phase 1 completion
3. **frontend-react-specialist**: Review current components, prepare for Phase 4
4. **error-tracker-optimizer**: Prepare test plans for Phase 6
5. **All agents**: Regular coordination through memory-context-manager

---

**Last Updated**: 2025-09-27
**Coordinator**: Memory & Context Agent
**Status**: ACTIVE COORDINATION