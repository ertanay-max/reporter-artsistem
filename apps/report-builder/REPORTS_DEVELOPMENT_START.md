# REPORTS PAGE DEVELOPMENT - QUICK START GUIDE
## Reporter Artsistem - Immediate Next Steps

**Created:** 2025-01-24
**Purpose:** Quick reference for starting Reports page development

---

## CURRENT STATE SUMMARY

### What's Working:
- ✅ All 5 data tables (Satışlar, Alışlar, Stoklar, Cariler, Envanter)
- ✅ Turkish formatting (1.234,56 ₺)
- ✅ Excel export functionality
- ✅ Database settings page at /ayarlar
- ✅ Column visibility management

### What's Needed:
- ⏳ Page number input navigation (Quick Win - Day 1)
- ⏳ Brands table in database
- ⏳ Brand filtering APIs
- ⏳ Reports page at /raporlar
- ⏳ Multi-select brand component

---

## IMMEDIATE FIRST TASK (Day 1)

### Task: Add Page Number Input to Data Tables

**Why First?** 
- Immediate user value
- No database changes needed
- Can be completed in 1 day
- Tests the development workflow

**Implementation Steps:**

1. **Create Page Input Component**
```typescript
// File: /src/components/ui/page-input.tsx
import { Input } from '@/components/ui/input';
import { useState, useEffect } from 'react';

interface PageInputProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function PageInput({ currentPage, totalPages, onPageChange }: PageInputProps) {
  const [inputValue, setInputValue] = useState(currentPage.toString());
  
  useEffect(() => {
    setInputValue(currentPage.toString());
  }, [currentPage]);
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const page = parseInt(inputValue);
    if (page >= 1 && page <= totalPages) {
      onPageChange(page);
    } else {
      setInputValue(currentPage.toString());
    }
  };
  
  return (
    <form onSubmit={handleSubmit} className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">Sayfa</span>
      <Input
        type="number"
        min={1}
        max={totalPages}
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        className="w-16 h-8 text-center"
      />
      <span className="text-sm text-muted-foreground">/ {totalPages}</span>
    </form>
  );
}
```

2. **Add to Each Table Page**
```typescript
// Example: /src/app/veri-tablolari/satislar/page.tsx
// Add between prev and next buttons in pagination section

<div className="flex items-center justify-between">
  <Button
    onClick={() => handlePageChange(currentPage - 1)}
    disabled={currentPage === 1}
  >
    <ChevronLeft className="h-4 w-4" />
    Önceki
  </Button>
  
  {/* ADD THIS NEW COMPONENT */}
  <PageInput
    currentPage={currentPage}
    totalPages={Math.ceil(totalRecords / pageSize)}
    onPageChange={handlePageChange}
  />
  
  <Button
    onClick={() => handlePageChange(currentPage + 1)}
    disabled={currentPage >= Math.ceil(totalRecords / pageSize)}
  >
    Sonraki
    <ChevronRight className="h-4 w-4" />
  </Button>
</div>
```

3. **Files to Update:**
- `/src/app/veri-tablolari/satislar/page.tsx`
- `/src/app/veri-tablolari/alislar/page.tsx`
- `/src/app/veri-tablolari/stoklar/page.tsx`
- `/src/app/veri-tablolari/cariler/page.tsx`
- `/src/app/veri-tablolari/envanter/page.tsx`

---

## DATABASE PREPARATION (Day 2)

### SQL Script to Run:
```sql
-- Run this in PostgreSQL
CREATE TABLE IF NOT EXISTS brands (
  id SERIAL PRIMARY KEY,
  brand_name VARCHAR(255) UNIQUE NOT NULL,
  brand_code VARCHAR(50),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  record_count INTEGER DEFAULT 0
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_brands_name ON brands(brand_name);
CREATE INDEX IF NOT EXISTS idx_brands_active ON brands(is_active);

-- Populate from existing data
INSERT INTO brands (brand_name, record_count)
SELECT 
  sto_marka as brand_name,
  COUNT(*) as record_count
FROM raw_stoklar
WHERE sto_marka IS NOT NULL AND sto_marka != ''
GROUP BY sto_marka
ON CONFLICT (brand_name) DO UPDATE
SET record_count = EXCLUDED.record_count,
    updated_at = CURRENT_TIMESTAMP;

-- Check results
SELECT COUNT(*) as total_brands FROM brands;
SELECT * FROM brands ORDER BY record_count DESC LIMIT 10;
```

---

## API ENDPOINTS (Day 3-4)

### Quick API Setup:
```typescript
// File: /apps/reporter-core/src/app/api/brands/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { query } from '../../../../../lib/database-simple';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = (page - 1) * limit;
    
    let queryText = 'SELECT * FROM brands WHERE is_active = true';
    const params: any[] = [];
    
    if (search) {
      queryText += ' AND brand_name ILIKE $1';
      params.push(`%${search}%`);
    }
    
    queryText += ' ORDER BY brand_name LIMIT $' + (params.length + 1) + ' OFFSET $' + (params.length + 2);
    params.push(limit, offset);
    
    const result = await query(queryText, params);
    
    return NextResponse.json({
      success: true,
      data: result.rows,
      pagination: {
        page,
        limit,
        total: result.rowCount
      }
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}
```

---

## REPORTS PAGE SETUP (Day 5-6)

### Create Reports Page:
```typescript
// File: /src/app/raporlar/page.tsx
'use client';

import { useState } from 'react';
import { DataTableLayout } from '@/components/navigation';
import { MultiSelectBrands } from '@/components/ui/multi-select-brands';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function ReportsPage() {
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  
  return (
    <DataTableLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Marka Bazlı Raporlar</h1>
        </div>
        
        <Card>
          <CardHeader>
            <CardTitle>Marka Seçimi</CardTitle>
          </CardHeader>
          <CardContent>
            <MultiSelectBrands
              onSelectionChange={setSelectedBrands}
              placeholder="Marka seçin..."
            />
            <p className="mt-2 text-sm text-muted-foreground">
              {selectedBrands.length} marka seçildi
            </p>
          </CardContent>
        </Card>
        
        {/* Report display will go here */}
      </div>
    </DataTableLayout>
  );
}
```

### Add to Navigation:
```typescript
// File: /src/components/navigation.tsx
// Add to navigation items
{
  title: "Raporlar",
  href: "/raporlar",
  icon: <BarChart3 className="h-4 w-4" />,
}
```

---

## TESTING CHECKLIST

### After Each Implementation:
- [ ] No console errors
- [ ] Works on mobile viewport
- [ ] Turkish text displays correctly
- [ ] Numbers formatted properly
- [ ] Loading states work
- [ ] Error states handled
- [ ] Export still functions

---

## COMMON ISSUES & SOLUTIONS

### Issue: Database Connection Errors
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Check connection
psql -U postgres -d artsistem -c "SELECT 1"

# Check environment variables
cat .env | grep DB_
```

### Issue: API CORS Errors
```typescript
// Add to API route
const headers = {
  'Access-Control-Allow-Origin': 'http://localhost:3000',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
```

### Issue: Turkish Character Display
```typescript
// Ensure UTF-8 encoding
<meta charSet="utf-8" />
// Database should have UTF-8 encoding
// Check with: \l in psql
```

---

## DEVELOPMENT COMMANDS

### Start Development:
```bash
# Terminal 1 - Backend
cd /home/ertanay/De-Sync1/apps/reporter-core
npm run dev

# Terminal 2 - Frontend
cd /home/ertanay/De-Sync1/apps/report-builder
npm run dev

# Terminal 3 - Database monitoring
watch -n 1 'psql -U postgres -d artsistem -c "SELECT COUNT(*) FROM brands"'
```

### Git Workflow:
```bash
# Create feature branch
git checkout -b feature/reports-page

# After changes
git add .
git commit -m "feat: Add page navigation input to data tables"

# Push changes
git push origin feature/reports-page
```

---

## SUPPORT RESOURCES

### Documentation:
- Memory Context: `MEMORY_CONTEXT_REPORTS_PHASE.md`
- Coordination Plan: `AGENT_COORDINATION_REPORTS.md`
- Previous Work: `IMPROVEMENT_PLAN_TRACKER.md`

### Key Contacts:
- Database: `database-schema-specialist`
- Backend: `backend-api-specialist`
- Frontend: `frontend-react-specialist`
- Testing: `error-tracker-optimizer`
- Context: `memory-context-agent`

---

## READY TO START?

### Begin with:
```bash
# 1. Check current state
cd /home/ertanay/De-Sync1/apps/report-builder
npm run dev
# Visit http://localhost:3000

# 2. Start Day 1 Task
# Create page-input.tsx component
# Add to first table (satislar)
# Test thoroughly
# Apply to remaining tables

# 3. Commit progress
git add .
git commit -m "feat: Add page number input navigation"
```

---

**Quick Start Version:** 1.0
**Next Update:** After Day 1 completion