# Font Migration & Date Filtering System Coordination

## PROJECT OVERVIEW
**Memory & Context Agent Coordination Document**
**Date:** 2025-09-24
**Project:** Reporter Artsistem - Phase 2 Enhancement
**Scope:** Exo Font Migration + Comprehensive Date Filtering System

## CURRENT STATE ANALYSIS

### Existing Font Configuration
- **Current Font:** Open Sans (Google Fonts)
- **Location:** `/src/app/globals.css`
  - Line 9: `--font-sans: Open Sans, sans-serif;`
  - Line 105: Root variable definition
  - Line 161: Dark mode variable definition
- **Font Loading:** Currently using Next.js built-in Geist fonts in layout.tsx
- **Base Font Size:** 14px (maintained from Phase 1)

### Project Structure Context
- **Framework:** Next.js 15.5.3 with TurboKit
- **Styling:** Tailwind CSS v4 + shadcn/ui components
- **Theme System:** OKLCH color system with light/dark modes
- **Component Library:** Custom UI components in `/src/components/ui/`

## PHASE 1: FONT MIGRATION TO EXO

### Delegation to Design Validation Enforcer

#### 1. Google Fonts Integration Tasks
```typescript
// File: /src/app/layout.tsx
// Import Exo font from Google Fonts
import { Exo } from 'next/font/google';

const exo = Exo({
  weight: ['300', '400', '500', '600', '700'],
  subsets: ['latin', 'latin-ext'], // Includes Turkish characters
  variable: '--font-exo',
  display: 'swap',
});
```

#### 2. CSS Variable Updates Required
```css
/* File: /src/app/globals.css */
/* Update lines 9, 105, 161 */
--font-sans: 'Exo', sans-serif;
```

#### 3. Font Weight Mapping Implementation
```css
/* Typography weight system */
.font-light { font-weight: 300; }  /* Secondary text */
.font-normal { font-weight: 400; } /* Body text (default) */
.font-medium { font-weight: 500; } /* Labels */
.font-semibold { font-weight: 600; } /* Headers */
.font-bold { font-weight: 700; }   /* Page titles */
```

#### 4. Turkish Character Testing Requirements
- Characters to test: İ, Ğ, Ü, Ş, Ç, Ö, ı, ğ, ü, ş, ç, ö
- Test locations:
  - Table headers (stoklar, cariler, satışlar)
  - Form labels (Müşteri, Tedarikçi)
  - Data content (İstanbul, Ankara, İzmir)

#### 5. Component Impact Areas
- **Navigation:** `/src/components/navigation.tsx`
- **Tables:** All table components in `/src/app/veri-tablolari/`
- **Cards:** Dashboard cards and stats
- **Forms:** Settings page `/src/app/ayarlar/page.tsx`
- **Badges:** Status indicators using Badge component

### Cross-Browser Testing Checklist
- [ ] Chrome/Edge (Chromium-based)
- [ ] Firefox
- [ ] Safari (if available)
- [ ] Mobile responsive view

### shadcn/ui Compliance Verification
- Verify Button component font rendering
- Check Select dropdowns with Turkish options
- Test Table headers and cells
- Validate Card titles and descriptions
- Ensure Badge text remains legible

## PHASE 2: DATE FILTERING SYSTEM (Post Font Migration)

### System Requirements
**Data Range:** 2007-2025 (18 years, 75 quarters)
**Filter Types:**
1. Date Range Picker
2. Quick Select Options
3. Quarter Selection (Q1-Q4 for each year)
4. Week Selection (52 weeks per year)

### Component Architecture Planning

#### 1. Date Filter Components Structure
```
/src/components/ui/
├── date-range-picker.tsx    # Main range picker
├── date-quick-select.tsx    # Quick selection buttons
├── quarter-selector.tsx     # Quarter-based selection
├── week-selector.tsx        # Week-based selection
└── date-filter-toolbar.tsx  # Combined toolbar
```

#### 2. API Integration Points
- `/api/filters/date-range` - Date range validation
- `/api/data/*/route.ts` - Update all data routes to accept date filters

#### 3. Database Query Modifications
All table queries need DATE filtering capability:
- stoklar: Filter by STOK_TARIHI
- cariler: Filter by transaction dates
- satislar: Filter by SATIS_TARIHI
- alislar: Filter by ALIS_TARIHI
- envanter: Filter by inventory date

### Implementation Dependencies
1. **Font Migration Must Complete First** - UI consistency
2. **Turkish Date Formatting** - Use existing turkish-utils.ts
3. **Query Client Updates** - Cache management for filtered data
4. **Export Utils Update** - Excel exports with date range headers

## COORDINATION TIMELINE

### Week 1: Font Migration
**Day 1-2:** Font integration and CSS updates
**Day 3:** Turkish character testing
**Day 4:** Component verification
**Day 5:** Cross-browser testing and fixes

### Week 2: Date Filter Implementation
**Day 1:** Date range picker component
**Day 2:** Quick select and presets
**Day 3:** Quarter and week selectors
**Day 4:** API integration
**Day 5:** Testing and documentation

## RISK ASSESSMENT & MITIGATION

### Font Migration Risks
1. **Turkish Character Rendering**
   - Mitigation: Use 'latin-ext' subset
   - Fallback: Keep Open Sans as secondary

2. **Performance Impact**
   - Mitigation: Use font-display: swap
   - Monitor: Initial page load metrics

3. **Component Breaking**
   - Mitigation: Incremental rollout
   - Testing: Component-by-component verification

### Date Filter Risks
1. **Query Performance**
   - Mitigation: Database indexes on date columns
   - Caching: Implement smart query caching

2. **UI Complexity**
   - Mitigation: Progressive disclosure
   - Default: Last 30 days view

## INTER-AGENT COORDINATION

### Design Validation Enforcer
- Primary: Font migration implementation
- Verify shadcn/ui compliance
- Turkish character support validation

### Full Stack Developer
- Secondary: Date filter component development
- API endpoint modifications
- Database query optimizations

### QA Testing Specialist
- Font rendering across browsers
- Date filter functionality testing
- Performance benchmarking

### Documentation Specialist
- Update style guide with Exo font specs
- Document date filter API changes
- User guide for new filtering features

## SUCCESS METRICS

### Font Migration Success Criteria
- [ ] All text renders correctly with Exo font
- [ ] Turkish characters display properly
- [ ] No layout shifts or breaking changes
- [ ] Performance metrics remain stable
- [ ] Cross-browser compatibility confirmed

### Date Filter Success Criteria
- [ ] All 4 filter types functional
- [ ] Query performance < 500ms
- [ ] Proper date range validation
- [ ] Excel exports include date range
- [ ] Mobile responsive implementation

## KNOWN CONSTRAINTS

1. **Current Development Server:** Running on port 3001
2. **Database:** PostgreSQL with existing date columns
3. **Framework Limitations:** Next.js 15.5.3 specific features
4. **Turkish Locale:** Must maintain TR-tr formatting
5. **Performance Budget:** Initial load < 3s

## PHASE 1 HANDOFF CHECKLIST

### To Design Validation Enforcer:
- [ ] Update layout.tsx with Exo font import
- [ ] Modify globals.css font variables (3 locations)
- [ ] Test Turkish character rendering
- [ ] Verify component compatibility
- [ ] Document any breaking changes
- [ ] Create rollback plan if needed

### Files to Modify:
1. `/src/app/layout.tsx` - Add Exo font
2. `/src/app/globals.css` - Update font variables
3. Component testing across all `/src/components/ui/`

### Testing Protocol:
1. Visual regression testing
2. Turkish content validation
3. Performance metrics comparison
4. Accessibility audit (contrast ratios)

## NEXT STEPS

1. **Immediate:** Begin Phase 1 Font Migration
2. **Monitor:** Development server on port 3001
3. **Validate:** Each component post-migration
4. **Document:** Any issues or deviations
5. **Prepare:** Phase 2 component structures

---

**Status:** Ready for Phase 1 Implementation
**Assigned to:** Design Validation Enforcer
**Coordination by:** Memory & Context Agent