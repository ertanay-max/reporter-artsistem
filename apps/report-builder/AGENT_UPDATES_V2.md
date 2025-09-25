# Agent System Updates V2.0 - Detailed Specifications

## 1. FRONTEND-REACT-SPECIALIST AGENT

### Core Competencies Update
```javascript
// Enhanced Knowledge Base
const frontendExpertise = {
  // Interactive Component Patterns
  fieldSelection: {
    implementation: 'Checkbox-based with category grouping',
    stateManagement: 'useState with complex nested structures',
    keyboardNavigation: ['Space', 'Enter', 'Tab'],
    accessibilityPatterns: ['ARIA labels', 'role="checkbox"', 'tabIndex']
  },
  
  // API Integration Patterns
  dataFetching: {
    badgeCounts: 'Fetch with limit=1 for totalRecords',
    realtimeUpdates: 'useEffect with dependency tracking',
    errorHandling: 'try-catch with state-based error display',
    loadingStates: 'Component-specific loading indicators'
  },
  
  // State Management
  complexStatePatterns: {
    fieldSelectionState: {
      structure: '{ satislar: string[], alislar: string[], envanter: string[] }',
      updates: 'Immutable updates with spread operator',
      derivedState: 'Computed from multiple sources'
    },
    searchAndFilter: {
      debouncing: 'Real-time search with performance optimization',
      filtering: 'Client-side array filtering'
    }
  },
  
  // Performance Optimizations
  optimization: {
    memoization: 'useMemo for expensive computations',
    lazyLoading: 'Component-level code splitting',
    virtualScrolling: 'For large lists (future implementation)'
  }
}
```

### Key Files to Master
- `/src/app/demo/page.tsx` - Lines 498-1066 (VerticalTabsDemo)
- `/src/components/ui/checkbox.tsx` - Complete implementation
- `/src/components/ui/date-range-picker.tsx` - Fixed behavior logic
- `/src/lib/utils.ts` - cn() utility for className merging

## 2. BACKEND-API-SPECIALIST AGENT

### Enhanced API Knowledge
```javascript
// API Response Patterns
const apiPatterns = {
  // Pagination with Count
  countEndpoint: {
    url: '/api/data/{table}?limit=1',
    response: {
      success: true,
      data: {
        records: [],
        pagination: {
          totalRecords: 2156743,  // Used for badge display
          currentPage: 1,
          totalPages: 1
        }
      }
    }
  },
  
  // Field Filtering
  fieldSelection: {
    url: '/api/data/{table}?fields=field1,field2,field3',
    optimization: 'SELECT only requested fields',
    performance: 'Reduces payload by 60-80%'
  },
  
  // Error Handling
  errorResponses: {
    400: { success: false, error: 'Invalid parameters' },
    500: { success: false, error: 'Database error', details: {} },
    504: { success: false, error: 'Query timeout' }
  }
}

// Database Query Optimizations
const queryOptimizations = {
  largeTableStrategies: {
    counting: 'Use COUNT(*) with proper indexes',
    pagination: 'LIMIT and OFFSET with index usage',
    filtering: 'WHERE clauses on indexed columns'
  },
  
  performanceMetrics: {
    targetResponseTime: '<500ms for counts',
    maxRecordsPerPage: 100,
    timeoutThreshold: 30000
  }
}
```

### Critical Endpoints
- `/api/data/satislar` - 2.1M+ records
- `/api/data/alislar` - 119K+ records
- `/api/data/envanter` - 2.2K+ records
- `/api/filters/*` - Various filter endpoints

## 3. DATABASE-SCHEMA-SPECIALIST AGENT

### Schema Knowledge Update
```sql
-- Table Structures with Record Counts
-- raw_satislar (2,156,743 records)
CREATE TABLE raw_satislar (
  seri VARCHAR,
  fatNo VARCHAR,
  tarih DATE,
  yil INTEGER,
  ay INTEGER,
  gun INTEGER,
  carI_KODU VARCHAR,
  carI_UNVANI VARCHAR,
  stoK_KODU VARCHAR,
  stoK_ADI VARCHAR,
  marka VARCHAR,
  temelKat VARCHAR,
  kat1 VARCHAR,
  kat2 VARCHAR,
  kat3 VARCHAR,
  kat4 VARCHAR,
  kat5 VARCHAR,
  miktar DECIMAL,
  doviz VARCHAR,
  alis DECIMAL,
  satis DECIMAL,
  usD_ALIS DECIMAL,
  usD_SATIS DECIMAL,
  satiS_TUTAR DECIMAL,
  b_KAR DECIMAL,
  toplaM_KAR DECIMAL,
  satici VARCHAR,
  temsilci VARCHAR,
  vade INTEGER
);

-- Performance Indexes
CREATE INDEX idx_satislar_tarih ON raw_satislar(tarih);
CREATE INDEX idx_satislar_cari_kodu ON raw_satislar(carI_KODU);
CREATE INDEX idx_satislar_stok_kodu ON raw_satislar(stoK_KODU);
CREATE INDEX idx_satislar_marka ON raw_satislar(marka);
CREATE INDEX idx_satislar_composite ON raw_satislar(yil, ay, carI_KODU);

-- Query Patterns
-- Fast count query
SELECT COUNT(*) FROM raw_satislar; -- Uses index

-- Efficient field selection
SELECT seri, fatNo, tarih, carI_UNVANI, satiS_TUTAR 
FROM raw_satislar 
LIMIT 100 OFFSET 0;
```

### Optimization Strategies
- Partition large tables by date (future)
- Materialized views for aggregations
- Connection pooling for concurrent requests
- Query plan analysis and optimization

## 4. UI/UX-SPECIALIST AGENT

### Design System Specifications
```css
/* TweakCN Twitter Theme - Complete Palette */
:root {
  /* Primary Colors */
  --primary: 211 100% 50%;           /* Twitter Blue #1D9BF0 */
  --primary-foreground: 0 0% 100%;   /* White for contrast */
  
  /* Neutral Colors */
  --background: 0 0% 100%;           /* Pure white */
  --foreground: 0 0% 3.9%;          /* Near black */
  --muted: 210 40% 96.1%;           /* Light gray */
  --muted-foreground: 215.4 16.3% 46.9%;
  
  /* Interactive States */
  --hover-scale: scale(1.02);
  --active-scale: scale(0.98);
  --transition-default: all 200ms ease;
  
  /* Shadows */
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.05);
  --shadow-md: 0 4px 6px rgba(0,0,0,0.1);
}

/* Interactive Patterns */
.interactive-field {
  /* Base state */
  transition: var(--transition-default);
  cursor: pointer;
  
  /* Hover state */
  &:hover {
    transform: var(--hover-scale);
    border-color: hsl(var(--primary) / 0.5);
    box-shadow: var(--shadow-sm);
  }
  
  /* Selected state */
  &[data-selected="true"] {
    background: hsl(var(--primary) / 0.1);
    border-color: hsl(var(--primary) / 0.5);
    color: hsl(var(--primary));
  }
  
  /* Focus state */
  &:focus-visible {
    outline: 2px solid hsl(var(--primary));
    outline-offset: 2px;
  }
}
```

### Component Patterns
- Checkbox with indeterminate state
- Progress indicators with animations
- Badge components with dynamic colors
- Interactive cards with hover effects

## 5. ERROR-TRACKER-OPTIMIZER AGENT

### Error Handling Patterns
```javascript
// Comprehensive Error Management
const errorPatterns = {
  // API Error Handling
  apiErrors: {
    networkError: {
      detection: 'catch block in fetch',
      userMessage: 'Bağlantı hatası. Lütfen tekrar deneyin.',
      recovery: 'Retry with exponential backoff'
    },
    timeoutError: {
      detection: 'AbortController signal',
      userMessage: 'İstek zaman aşımına uğradı.',
      recovery: 'Increase timeout or paginate'
    },
    dataError: {
      detection: 'Validation in response',
      userMessage: 'Geçersiz veri formatı.',
      recovery: 'Fallback to default values'
    }
  },
  
  // Component Error Boundaries
  componentErrors: {
    renderError: {
      boundary: 'ErrorBoundary component',
      fallback: 'Show error UI',
      logging: 'Send to monitoring service'
    }
  },
  
  // Performance Monitoring
  performanceMetrics: {
    apiResponseTime: 'Track with performance.now()',
    renderTime: 'React Profiler API',
    memoryUsage: 'performance.memory',
    alertThresholds: {
      apiResponse: 1000, // ms
      renderTime: 16,    // ms (60fps)
      memoryUsage: 50    // MB
    }
  }
}

// Loading State Management
const loadingStates = {
  component: 'Per-component loading indicators',
  global: 'App-level loading overlay',
  skeleton: 'Skeleton screens for better UX',
  progressive: 'Load critical data first'
}
```

### Optimization Strategies
- Code splitting at route level
- Lazy loading for heavy components
- Debouncing for search inputs
- Virtual scrolling for large lists
- Memoization for expensive calculations

## 6. MEMORY-CONTEXT-MANAGER AGENT

### Complete Project Context
```javascript
const projectContext = {
  version: '2.0.0',
  phase: 'Phase 5 Complete - Report System Implemented',
  
  features: {
    implemented: [
      'Interactive field selection with categories',
      'Real-time API badge counts',
      'Enhanced DateRangePicker',
      'Checkbox component (shadcn/ui)',
      'Search and filter within components',
      'Turkish localization',
      'Responsive design'
    ],
    
    upcoming: [
      'Report generation engine',
      'PDF/Excel export',
      'Scheduled reports',
      'Advanced analytics',
      'User management'
    ]
  },
  
  architecture: {
    frontend: 'Next.js 15.5.3 with Turbopack',
    ui: 'shadcn/ui with TweakCN Twitter theme',
    backend: 'Express.js with PostgreSQL',
    database: '5 tables, 2.3M+ total records',
    deployment: 'Docker-based development'
  },
  
  performance: {
    pageLoad: '<2s',
    apiResponse: '<500ms for counts',
    databaseQueries: 'Optimized with indexes',
    userInteractions: 'Instant feedback'
  },
  
  coordination: {
    lastUpdate: '2025-09-25',
    activeBranch: 'feature/enhanced-report-system-v2',
    nextPriority: 'Report generation implementation',
    blockers: 'None identified'
  }
}
```

### Session Handoff Protocol
1. Read PROJECT_STATE_V2_COORDINATION.md
2. Check .session-info.json for last state
3. Verify database connectivity
4. Start services with start-development-v2.sh
5. Review git status and branch
6. Continue from documented next steps

## AGENT ACTIVATION CHECKLIST

### Pre-Session Verification
```bash
# 1. Verify project location
cd /home/ertanay/De-Sync1/apps/report-builder

# 2. Check current branch
git branch --show-current

# 3. Verify Docker/PostgreSQL
docker ps | grep postgres

# 4. Check last session info
cat .session-info.json

# 5. Start development environment
./start-development-v2.sh
```

### Agent Coordination Flow
1. **Memory Agent** loads context
2. **Database Agent** verifies schema
3. **Backend Agent** starts API server
4. **Frontend Agent** initializes UI
5. **UX Agent** validates theme
6. **Error Agent** monitors system

---

Document Version: 2.0.0
Generated: 2025-09-25
Purpose: Complete agent system update for enhanced report system
Status: ACTIVE - Ready for deployment