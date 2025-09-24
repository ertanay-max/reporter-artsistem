# MEMORY AGENT TASK LIST - DE-SYNC1 REPORTER ARTSISTEM

## SESSION CONTEXT LOADING CHECKLIST

### 1. PROJECT STATE VERIFICATION
- [ ] Load PROJECT_CURRENT_STATE.json
- [ ] Verify all services are running (Frontend:3000, Backend:8000, PostgreSQL:5432)
- [ ] Check ERP API connectivity (10.12.15.4:8098)
- [ ] Review critical blockers list

### 2. CRITICAL ISSUES TO ADDRESS

#### PRIORITY 1 - ENVANTER LOADING STUCK (0/2,195 records)
**Immediate Actions:**
```bash
# Test direct API call
curl -X GET http://10.12.15.4:8098/envanter -H "Content-Type: application/json"

# Check sync handler logs
cd /home/ertanay/De-Sync1/agent-system
npm run logs:sync | grep envanter

# Test with minimal chunk
node test-envanter-sync.ts
```

**Debug Checklist:**
- [ ] Verify API response structure
- [ ] Check field mapping in envanter-sync-handler.ts
- [ ] Test with chunk_size=10
- [ ] Log exact error messages
- [ ] Check for encoding/character issues

#### PRIORITY 2 - OPTIMIZE CHUNK LOADING
**Files to Review:**
- `/agent-system/services/sync/utils/chunk-processor.ts`
- `/agent-system/services/sync/handlers/base-sync-handler.ts`

**Optimization Tasks:**
- [ ] Add progress tracking to database
- [ ] Implement resume capability
- [ ] Add parallel chunk processing
- [ ] Create monitoring dashboard

#### PRIORITY 3 - LOAD REMAINING TABLES
**Data Loading Order:**
1. ALIŞLAR (24,014 records) - Start here, smaller dataset
2. SATIŞLAR (138,111 records) - After optimization

### 3. DATABASE STATUS CHECK
```sql
-- Check current record counts
SELECT 'raw_cariler' as table_name, COUNT(*) as count FROM raw_cariler
UNION ALL
SELECT 'raw_stoklar', COUNT(*) FROM raw_stoklar
UNION ALL
SELECT 'raw_envanter', COUNT(*) FROM raw_envanter
UNION ALL
SELECT 'raw_satislar', COUNT(*) FROM raw_satislar
UNION ALL
SELECT 'raw_alislar', COUNT(*) FROM raw_alislar;
```

### 4. AGENT COORDINATION PLAN

#### Memory Agent (THIS AGENT)
- Maintain session continuity
- Track progress and blockers
- Coordinate other agents
- Document solutions

#### Backend Agent
- Debug ENVANTER sync handler
- Optimize chunk processing
- Implement progress tracking
- Test API endpoints

#### Database Agent
- Verify table schemas match API
- Optimize indexes for bulk inserts
- Monitor query performance
- Check constraint violations

### 5. SESSION STARTUP SEQUENCE

1. **Load Context:**
```bash
cd /home/ertanay/De-Sync1/agent-system
cat PROJECT_CURRENT_STATE.json
```

2. **Check Service Status:**
```bash
# Check all services
ps aux | grep -E "node|postgres"

# Test endpoints
curl http://localhost:8000/health
curl http://localhost:3000
```

3. **Start Debugging ENVANTER:**
```bash
# Go to sync handlers directory
cd services/sync/handlers

# Review envanter handler
cat envanter-sync-handler.ts

# Test direct API call
curl http://10.12.15.4:8098/envanter | jq '.[0]'
```

### 6. QUICK REFERENCE COMMANDS

**Service Management:**
```bash
# Start all services
npm run session:start

# Check status
npm run session:status

# View logs
npm run logs:sync
npm run logs:backend
```

**Database Queries:**
```bash
# Connect to PostgreSQL
psql -U ertanay -d reporter_artsistem

# Quick counts
\dt raw_*
SELECT tablename, n_live_tup FROM pg_stat_user_tables WHERE tablename LIKE 'raw_%';
```

**Testing Endpoints:**
```bash
# Test sync endpoints
curl -X POST http://localhost:8000/api/sync/envanter
curl -X GET http://localhost:8000/api/sync/status
```

### 7. PROGRESS TRACKING

#### Completed Tasks
- [x] Project structure organized
- [x] Agent system configured
- [x] Database schema created
- [x] CARILER loaded (17,976 records)
- [x] STOKLAR loaded (24,206 records)

#### Current Session Tasks
- [ ] Fix ENVANTER loading issue
- [ ] Optimize chunk processor
- [ ] Load ALIŞLAR table
- [ ] Load SATIŞLAR table
- [ ] Create progress monitoring

### 8. ERROR PATTERNS TO WATCH

1. **Timeout Errors:** Chunk size too large
2. **Field Mismatch:** API response doesn't match schema
3. **Encoding Issues:** Turkish characters causing problems
4. **Memory Issues:** Large datasets causing OOM
5. **Connection Pool:** Too many concurrent connections

### 9. SUCCESS METRICS

- ENVANTER loads successfully (2,195 records)
- Chunk processing handles 1000+ records smoothly
- ALIŞLAR completes loading (24,014 records)
- SATIŞLAR completes loading (138,111 records)
- Total database: 206,503 records (100%)

### 10. NEXT SESSION HANDOFF

When session ends, update:
1. PROJECT_CURRENT_STATE.json with latest status
2. Document any new issues discovered
3. Update progress percentages
4. Note successful solutions
5. Prepare startup command for next session

---

## IMMEDIATE ACTION ON SESSION START

When user says **"de-sync1 projesine devam et"**, execute:

```bash
# 1. Load current state
cat /home/ertanay/De-Sync1/agent-system/PROJECT_CURRENT_STATE.json | jq '.currentStatus'

# 2. Show database progress
echo "Database Loading Progress:"
echo "CARILER: 17,976/17,976 ✓"
echo "STOKLAR: 24,206/24,206 ✓"
echo "ENVANTER: 0/2,195 ✗ STUCK"
echo "SATIŞLAR: 0/138,111 ⏳"
echo "ALIŞLAR: 0/24,014 ⏳"
echo "TOTAL: 42,182/206,503 (20.43%)"

# 3. Identify critical issue
echo ""
echo "CRITICAL ISSUE: ENVANTER loading stuck at 0 records"
echo "Starting debug process..."

# 4. Begin ENVANTER debugging
cd /home/ertanay/De-Sync1/agent-system/services/sync/handlers
```

Then coordinate with Backend Agent to fix the ENVANTER issue.