# Phase 2: Date Filtering System Implementation Plan

## SYSTEM OVERVIEW
**Date Range:** 2007-2025 (18 years)  
**Quarters:** 75 quarters total  
**Weeks:** 52 weeks per year  
**Status:** Ready for implementation after Font Migration completion

## COMPONENT ARCHITECTURE

### 1. Date Range Picker Component
**File:** `/src/components/ui/date-range-picker.tsx`

```typescript
interface DateRangePickerProps {
  from?: Date;
  to?: Date;
  onRangeChange: (range: { from: Date; to: Date }) => void;
  minDate?: Date; // 2007-01-01
  maxDate?: Date; // 2025-12-31
}
```

**Features:**
- Calendar-based selection
- Custom date input with validation
- Turkish date format (DD.MM.YYYY)
- Clear range button
- Today/Yesterday shortcuts

### 2. Quick Select Component
**File:** `/src/components/ui/date-quick-select.tsx`

```typescript
interface QuickSelectOption {
  label: string;
  getValue: () => { from: Date; to: Date };
}

const quickSelects: QuickSelectOption[] = [
  { label: "Bugün", getValue: () => getToday() },
  { label: "Dün", getValue: () => getYesterday() },
  { label: "Bu Hafta", getValue: () => getCurrentWeek() },
  { label: "Geçen Hafta", getValue: () => getLastWeek() },
  { label: "Bu Ay", getValue: () => getCurrentMonth() },
  { label: "Geçen Ay", getValue: () => getLastMonth() },
  { label: "Bu Çeyrek", getValue: () => getCurrentQuarter() },
  { label: "Geçen Çeyrek", getValue: () => getLastQuarter() },
  { label: "Bu Yıl", getValue: () => getCurrentYear() },
  { label: "Geçen Yıl", getValue: () => getLastYear() },
  { label: "Son 7 Gün", getValue: () => getLast7Days() },
  { label: "Son 30 Gün", getValue: () => getLast30Days() },
  { label: "Son 90 Gün", getValue: () => getLast90Days() },
];
```

### 3. Quarter Selector Component
**File:** `/src/components/ui/quarter-selector.tsx`

```typescript
interface QuarterSelectorProps {
  selectedQuarters: string[]; // ["2024-Q1", "2024-Q2"]
  onQuartersChange: (quarters: string[]) => void;
  minYear?: number; // 2007
  maxYear?: number; // 2025
}
```

**Quarter Mapping:**
- Q1: Ocak-Mart (January-March)
- Q2: Nisan-Haziran (April-June)
- Q3: Temmuz-Eylül (July-September)
- Q4: Ekim-Aralık (October-December)

### 4. Week Selector Component
**File:** `/src/components/ui/week-selector.tsx`

```typescript
interface WeekSelectorProps {
  selectedWeek: number; // 1-52
  selectedYear: number;
  onWeekChange: (week: number, year: number) => void;
}
```

**Features:**
- ISO 8601 week numbering
- Week start: Monday
- Visual calendar with week highlighting
- Quick navigation between years

### 5. Unified Date Filter Toolbar
**File:** `/src/components/ui/date-filter-toolbar.tsx`

```typescript
interface DateFilterToolbarProps {
  filterType: 'range' | 'quick' | 'quarter' | 'week';
  onFilterTypeChange: (type: FilterType) => void;
  onDateChange: (dates: DateFilterValue) => void;
  defaultRange?: { from: Date; to: Date };
}
```

## API INTEGRATION

### 1. Filter Endpoint
**File:** `/src/app/api/filters/date-range/route.ts`

```typescript
// Validate date ranges
// Check data availability
// Return min/max dates from database
```

### 2. Data Table Updates
All data routes need date filtering:

```typescript
// Example: /api/data/satislar/route.ts
interface FilterParams {
  dateFrom?: string; // ISO date
  dateTo?: string;   // ISO date
  quarters?: string[]; // ["2024-Q1"]
  week?: number;
  year?: number;
}
```

### 3. Database Queries
```sql
-- Satışlar filtering
WHERE satis_tarihi BETWEEN $1 AND $2

-- Alışlar filtering  
WHERE alis_tarihi BETWEEN $1 AND $2

-- Quarter filtering
WHERE EXTRACT(QUARTER FROM satis_tarihi) = $1 
  AND EXTRACT(YEAR FROM satis_tarihi) = $2

-- Week filtering
WHERE EXTRACT(WEEK FROM satis_tarihi) = $1
  AND EXTRACT(YEAR FROM satis_tarihi) = $2
```

## TURKISH LOCALIZATION

### Date Formatting
```typescript
// turkish-date-utils.ts
export const formatDate = (date: Date): string => {
  return format(date, 'dd.MM.yyyy', { locale: tr });
};

export const formatDateRange = (from: Date, to: Date): string => {
  return `${formatDate(from)} - ${formatDate(to)}`;
};

export const getQuarterName = (quarter: number): string => {
  const names = ['1. Çeyrek', '2. Çeyrek', '3. Çeyrek', '4. Çeyrek'];
  return names[quarter - 1];
};

export const getMonthName = (month: number): string => {
  const names = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];
  return names[month - 1];
};
```

## UI/UX SPECIFICATIONS

### Visual Design
- Use Exo font (completed in Phase 1)
- Maintain 14px base font size
- shadcn/ui component compliance
- Consistent with existing color scheme

### Interaction Patterns
1. **Default State:** Last 30 days
2. **State Persistence:** Save in URL params
3. **Loading States:** Show skeleton while fetching
4. **Error Handling:** Clear error messages in Turkish
5. **Mobile Responsive:** Stack filters vertically on small screens

### Component Placement
```
[Tables Page Layout]
┌─────────────────────────────────────────┐
│ Navigation Bar                          │
├─────────────────────────────────────────┤
│ Page Title                              │
├─────────────────────────────────────────┤
│ [Date Filter Toolbar]                   │
│ ┌───────┬────────┬─────────┬────────┐  │
│ │ Range │ Quick  │ Quarter │ Week   │  │
│ └───────┴────────┴─────────┴────────┘  │
│ [Active Filter Component]               │
├─────────────────────────────────────────┤
│ [Other Filters: Brand, Cari, etc.]     │
├─────────────────────────────────────────┤
│ Data Table                              │
└─────────────────────────────────────────┘
```

## PERFORMANCE OPTIMIZATION

### Database Indexes
```sql
-- Add indexes for date columns
CREATE INDEX idx_satislar_tarihi ON raw_satislar(satis_tarihi);
CREATE INDEX idx_alislar_tarihi ON raw_alislar(alis_tarihi);
CREATE INDEX idx_stoklar_tarihi ON raw_stoklar(stok_tarihi);

-- Composite indexes for common queries
CREATE INDEX idx_satislar_tarihi_cari ON raw_satislar(satis_tarihi, cari_kod);
CREATE INDEX idx_alislar_tarihi_cari ON raw_alislar(alis_tarihi, cari_kod);
```

### Query Caching
```typescript
// Use React Query for intelligent caching
const dateFilterKey = ['data', table, { from, to, ...filters }];

// Cache for 5 minutes
queryClient.setDefaultOptions({
  queries: {
    staleTime: 5 * 60 * 1000,
    cacheTime: 10 * 60 * 1000,
  },
});
```

## TESTING REQUIREMENTS

### Unit Tests
- Date utility functions
- Filter validation logic
- Quarter/Week calculations
- Turkish formatting

### Integration Tests
- API endpoint with date filters
- Database query performance
- Component interaction
- State management

### E2E Tests
- Complete filter workflow
- Data export with date ranges
- Filter persistence across navigation
- Mobile responsive behavior

## IMPLEMENTATION PHASES

### Phase 2.1: Core Components (Days 1-2)
- [ ] Date range picker base component
- [ ] Quick select implementation
- [ ] Turkish date utilities
- [ ] Basic styling with Exo font

### Phase 2.2: Advanced Selectors (Days 3-4)
- [ ] Quarter selector with multi-select
- [ ] Week selector with calendar view
- [ ] Unified toolbar component
- [ ] State management setup

### Phase 2.3: API Integration (Days 5-6)
- [ ] Update all data routes
- [ ] Add date validation
- [ ] Implement query optimization
- [ ] Create database indexes

### Phase 2.4: UI Polish (Days 7-8)
- [ ] Loading states
- [ ] Error handling
- [ ] Mobile responsive
- [ ] Animation/transitions

### Phase 2.5: Testing & Documentation (Days 9-10)
- [ ] Component testing
- [ ] API testing
- [ ] Performance benchmarking
- [ ] User documentation

## DEPENDENCIES

### NPM Packages Required
```json
{
  "date-fns": "^4.1.0", // Already installed
  "react-day-picker": "^9.0.0", // For calendar component
  "@radix-ui/react-calendar": "^1.0.0" // Alternative option
}
```

### Existing Dependencies
- React Query (caching)
- Tailwind CSS (styling)
- shadcn/ui (components)
- Lucide Icons (UI icons)

## SUCCESS CRITERIA

### Functional Requirements
- [ ] All 4 filter types working
- [ ] Turkish localization complete
- [ ] Data correctly filtered in tables
- [ ] Excel exports include date range
- [ ] URL state persistence

### Performance Requirements
- [ ] Filter apply < 300ms
- [ ] Date picker open < 100ms
- [ ] No layout shift on filter change
- [ ] Smooth animations

### Quality Requirements
- [ ] No console errors
- [ ] Accessibility compliant
- [ ] Cross-browser compatible
- [ ] Mobile responsive
- [ ] Turkish language perfect

## RISK MITIGATION

### Identified Risks
1. **Large date ranges causing slow queries**
   - Solution: Implement pagination and limits
   - Add warning for ranges > 1 year

2. **Complex quarter calculations**
   - Solution: Pre-calculate in database view
   - Cache quarter mappings

3. **Week numbering confusion**
   - Solution: Clear documentation
   - Visual week number display

4. **Turkish date parsing issues**
   - Solution: Strict validation
   - Multiple format support

## HANDOFF NOTES

### For Full Stack Developer
- Database indexes are critical for performance
- Use existing turkish-utils.ts for formatting
- Maintain React Query patterns from Phase 1
- Test with production data volumes

### For QA Testing Specialist
- Test all Turkish characters in date displays
- Verify quarter boundaries (especially year-end)
- Check week 53 handling
- Test timezone considerations

### For Documentation Specialist
- Create user guide for each filter type
- Document keyboard shortcuts
- Explain quarter/week numbering systems
- Provide common use case examples

---

**Status:** Ready for Implementation
**Prerequisites:** Font Migration (Phase 1) Complete
**Estimated Duration:** 10 working days
**Coordination by:** Memory & Context Agent