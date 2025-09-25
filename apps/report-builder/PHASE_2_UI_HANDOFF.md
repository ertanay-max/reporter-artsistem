# PHASE 2 UI TEMIZLIK - HANDOFF DOCUMENT
## Immediate Action Required

**Handoff Date:** 2025-01-24
**Phase:** 2 of 4
**Duration:** 0.5 days (4 hours)
**Priority:** HIGH - Continue momentum from Phase 1

---

## TASK ASSIGNMENT FOR UI SPECIALIST

### YOUR MISSION:
Complete Phase 2 UI cleanup tasks EXACTLY as specified. NO additions, NO improvements, NO scope creep.

### TASK 1: Fix Card Titles (Turkish Characters)
**Files to modify:**

1. **Dashboard Cards:**
   - File: `/home/ertanay/De-Sync1/apps/report-builder/src/app/dashboard/page.tsx`
   - Changes:
     - "Satislar" → "Satışlar"
     - "Alislar" → "Alışlar"
   
2. **Table Page Headers:**
   - File: `/home/ertanay/De-Sync1/apps/report-builder/src/app/veri-tablolari/satislar/page.tsx`
   - Change: Page title to "Satışlar"
   
   - File: `/home/ertanay/De-Sync1/apps/report-builder/src/app/veri-tablolari/alislar/page.tsx`
   - Change: Page title to "Alışlar"

### TASK 2: Remove RAW_ Prefixes and Descriptions
**Files to check and clean:**

All table pages in `/home/ertanay/De-Sync1/apps/report-builder/src/app/veri-tablolari/`:
- `satislar/page.tsx` - Remove "RAW_SATISLAR" → Keep only "Satışlar"
- `alislar/page.tsx` - Remove "RAW_ALISLAR" → Keep only "Alışlar"
- `stoklar/page.tsx` - Remove "RAW_STOKLAR" → Keep only "Stoklar"
- `envanter/page.tsx` - Remove "RAW_ENVANTER" → Keep only "Envanter"
- `cariler/page.tsx` - Remove "RAW_CARILER" → Keep only "Cariler"

Remove any descriptive text like "- Sales Data", "- Purchase Data", etc.

---

## VERIFICATION CHECKLIST

Before marking Phase 2 complete, verify:

- [ ] Dashboard shows "Satışlar" with proper 'ş'
- [ ] Dashboard shows "Alışlar" with proper 'ş'
- [ ] Satışlar page header shows "Satışlar" (not RAW_SATISLAR)
- [ ] Alışlar page header shows "Alışlar" (not RAW_ALISLAR)
- [ ] Stoklar page header shows "Stoklar" (not RAW_STOKLAR)
- [ ] Envanter page header shows "Envanter" (not RAW_ENVANTER)
- [ ] Cariler page header shows "Cariler" (not RAW_CARILER)
- [ ] No descriptive suffixes remain (like "- Sales Data")
- [ ] All pages load without errors
- [ ] No functionality has been broken

---

## STRICT BOUNDARIES

### DO:
- ✅ Change text strings only
- ✅ Use proper Turkish characters
- ✅ Test each page after changes
- ✅ Maintain existing functionality

### DO NOT:
- ❌ Add new features
- ❌ Modify table structures
- ❌ Change column headers (Phase 1 already did this)
- ❌ Add filters or exports (Phase 3 task)
- ❌ Modify database or API
- ❌ Create new files
- ❌ Refactor existing code

---

## TECHNICAL CONTEXT

### Current Setup:
- Frontend running on port 3000
- Backend API on port 3001
- All data fetching uses React Query
- Turkish formatting already implemented (Phase 1)

### Key Files Already Modified (DO NOT DUPLICATE):
- Turkish utilities: `/src/lib/turkish-utils.ts`
- Column headers: Already updated in Phase 1
- Database schema: sync_status already removed

---

## HANDOFF COMPLETION

When Phase 2 is complete:

1. Update `IMPROVEMENT_PLAN_TRACKER.md`:
   - Mark Phase 2 as COMPLETED
   - Add completion date and your specialist designation
   - List exact changes made

2. Create brief completion note:
   - Confirm all tasks completed
   - Note any issues encountered
   - Verify ready for Phase 3

3. Test everything:
   - Run the application
   - Check all 5 table pages
   - Verify dashboard displays correctly

---

## NEXT PHASE PREPARATION

Phase 3 (Excel & Filters) will require:
- Backend developer for Excel export API
- Frontend developer for filter UI
- Approximately 1 full day

Phase 3 should NOT start until Phase 2 is verified complete.

---

## CONTACT IF BLOCKED

If you encounter any blockers:
1. Document the specific issue
2. Do NOT attempt workarounds
3. Do NOT add extra features to compensate
4. Request clarification before proceeding

Remember: The goal is EXACT implementation of the approved plan, nothing more, nothing less.