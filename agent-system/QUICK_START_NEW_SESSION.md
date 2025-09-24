# 🚀 QUICK START - NEW SESSION FOR DE-SYNC1

## INSTANT START (Copy & Paste)

### Option 1: Full Automated Start
```bash
cd /home/ertanay/De-Sync1/agent-system
./START_DE_SYNC1_SESSION.sh
```

### Option 2: Tell Claude Directly
Just say:
```
de-sync1 projesine devam et
```

---

## WHAT MEMORY AGENT KNOWS

### Current Critical Issue
**ENVANTER table stuck at 0/2,195 records**

### Database Status
- CARILER: ✅ 17,976 records loaded
- STOKLAR: ✅ 24,206 records loaded  
- ENVANTER: ❌ 0 records (STUCK)
- SATIŞLAR: ⏳ 0 records (138,111 pending)
- ALIŞLAR: ⏳ 0 records (24,014 pending)
- **TOTAL: 20.43% complete**

### Next Actions
1. Fix ENVANTER loading issue
2. Optimize chunk processing
3. Load ALIŞLAR (smaller dataset first)
4. Load SATIŞLAR (largest dataset)

---

## EMERGENCY COMMANDS

### If Services Not Running
```bash
# Start everything
npm run session:start

# Or manually
sudo service postgresql start
cd /home/ertanay/De-Sync1/agent-system
npm run dev:backend &
npm run dev:sync &
```

### Check What's Wrong
```bash
# Check services
ps aux | grep -E "node|postgres"

# Check database
psql -U ertanay -d reporter_artsistem -c "SELECT tablename, n_live_tup FROM pg_stat_user_tables WHERE tablename LIKE 'raw_%';"

# Check logs
npm run logs:sync | tail -20
```

---

## KEY FILES TO REMEMBER

### For ENVANTER Fix
- `/agent-system/services/sync/handlers/envanter-sync-handler.ts`
- `/agent-system/test-envanter-sync.ts`

### For Chunk Optimization  
- `/agent-system/services/sync/utils/chunk-processor.ts`
- `/agent-system/services/sync/handlers/base-sync-handler.ts`

### Project State
- `/agent-system/PROJECT_CURRENT_STATE.json`
- `/agent-system/MEMORY_AGENT_TASKS.md`

---

## TURKISH COMMANDS FOR CLAUDE

```
# Start working
"de-sync1 projesine devam et"

# Fix specific issues
"ENVANTER sorununu çöz"
"chunk sistemi optimize et"
"ALIŞLAR tablosunu yükle"

# Check status
"database durumunu göster"
"servisleri kontrol et"
"hata loglarını incele"

# Coordinate agents
"backend agentını çalıştır"
"database agentını kullan"
"tüm agentları koordine et"
```

---

## SUCCESS INDICATORS

When everything is working:
1. ✅ ENVANTER shows 2,195 records
2. ✅ Chunk processor handles 1000+ records
3. ✅ ALIŞLAR loads 24,014 records
4. ✅ SATIŞLAR loads 138,111 records
5. ✅ Total: 206,503 records (100%)

---

## START NOW!

Run this and tell Claude "de-sync1 projesine devam et":
```bash
./START_DE_SYNC1_SESSION.sh
```