# PHASE 2: CARI (CUSTOMER) FILTERING IMPLEMENTATION PLAN
Date: 2025-01-24
Target Completion: Days 8-14

## OBJECTIVE
Implement customer (Cari) filtering functionality on the Reports page, following the proven patterns from Phase 1 brand filtering implementation.

## TECHNICAL SPECIFICATIONS

### 1. DATABASE LAYER (Day 8-9)

#### Create Customers Table
```sql
CREATE TABLE customers (
    id SERIAL PRIMARY KEY,
    code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    normalized_name VARCHAR(255) NOT NULL,
    is_active BOOLEAN DEFAULT true,
    item_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_customers_normalized_name ON customers(normalized_name);
CREATE INDEX idx_customers_is_active ON customers(is_active);
CREATE INDEX idx_customers_code ON customers(code);
CREATE INDEX idx_customers_name_search ON customers USING gin(normalized_name gin_trgm_ops);
```

#### Auto-sync from raw_cariler
```sql
-- Initial population
INSERT INTO customers (code, name, normalized_name, item_count)
SELECT DISTINCT 
    cari_kodu as code,
    cari_unvan as name,
    LOWER(TRANSLATE(cari_unvan, 'İĞÜŞÇÖı', 'iguscoi')) as normalized_name,
    COUNT(*) as item_count
FROM raw_cariler
WHERE cari_kodu IS NOT NULL AND cari_unvan IS NOT NULL
GROUP BY cari_kodu, cari_unvan;

-- Trigger for auto-sync
CREATE OR REPLACE FUNCTION sync_customers_from_cariler()
RETURNS TRIGGER AS $$
BEGIN
    -- Update or insert customer
    INSERT INTO customers (code, name, normalized_name)
    VALUES (NEW.cari_kodu, NEW.cari_unvan, LOWER(TRANSLATE(NEW.cari_unvan, 'İĞÜŞÇÖı', 'iguscoi')))
    ON CONFLICT (code) DO UPDATE
    SET name = EXCLUDED.name,
        normalized_name = EXCLUDED.normalized_name,
        updated_at = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_sync_customers
AFTER INSERT OR UPDATE ON raw_cariler
FOR EACH ROW
EXECUTE FUNCTION sync_customers_from_cariler();
```

### 2. BACKEND API (Day 10-11)

#### Endpoint: /api/filters/customers
```typescript
// src/app/api/filters/customers/route.ts
interface CustomerFilterRequest {
  search?: string;
  limit?: number;
  offset?: number;
  includeInactive?: boolean;
}

interface CustomerFilterResponse {
  customers: Customer[];
  total: number;
  hasMore: boolean;
}

// Features:
// - Turkish character normalization for search
// - Pagination with limit/offset
// - Active/inactive filtering
// - Response caching (5 minutes)
// - Error handling with proper status codes
```

### 3. FRONTEND COMPONENTS (Day 12-13)

#### Multi-Select Customer Component
```typescript
// src/components/ui/multi-select-customer.tsx
interface MultiSelectCustomerProps {
  value: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  maxItems?: number;
  className?: string;
}

// Features:
// - Search with 300ms debounce
// - Badge display for selected customers
// - Duplicate prevention
// - Remove individual selections
// - Clear all button
// - Loading states
// - Error handling
```

#### Reports Page Integration
```typescript
// Update src/app/raporlar/page.tsx
// Add customer filter alongside brand filter
// Implement combined filtering logic
// Maintain performance targets
```

### 4. TESTING & OPTIMIZATION (Day 14)

#### Performance Testing
- Customer API response time < 300ms
- Search responsiveness < 100ms
- Database query performance < 50ms
- Frontend interaction latency < 100ms

#### Integration Testing
- Combined brand + customer filtering
- Edge cases (empty results, special characters)
- Mobile responsiveness
- Cross-browser compatibility

## IMPLEMENTATION SEQUENCE

### Day 8-9: Database Setup
1. Create customers table with proper schema
2. Implement normalization functions
3. Create performance indexes
4. Setup auto-sync triggers
5. Populate initial data from raw_cariler
6. Verify data integrity

### Day 10-11: API Development
1. Create /api/filters/customers endpoint
2. Implement search with Turkish support
3. Add pagination logic
4. Setup response caching
5. Add error handling
6. Write API tests

### Day 12-13: Frontend Implementation
1. Create MultiSelectCustomer component
2. Implement search functionality
3. Add badge management
4. Integrate with Reports page
5. Handle combined filtering
6. Add loading/error states

### Day 14: Testing & Polish
1. Performance optimization
2. Integration testing
3. Bug fixes
4. Documentation update
5. Code review
6. Deployment preparation

## SUCCESS CRITERIA

### Functional Requirements
- [x] Customer table with auto-sync from raw_cariler
- [x] API endpoint with search and pagination
- [x] Multi-select customer component
- [x] Integration with existing Reports page
- [x] Combined brand + customer filtering

### Performance Requirements
- API response time < 300ms
- Search debounce at 300ms
- Zero console errors
- Mobile responsive
- Turkish character support

### Quality Requirements
- TypeScript strict mode
- No ESLint errors
- 80%+ test coverage
- Proper error handling
- Comprehensive logging

## RISK MITIGATION

### Potential Risks
1. **Data Volume**: raw_cariler might have many customers
   - Mitigation: Implement pagination and lazy loading
   
2. **Search Performance**: Turkish character normalization overhead
   - Mitigation: Use database-level normalization and indexing
   
3. **Combined Filtering**: Complex query with multiple filters
   - Mitigation: Optimize database indexes for combined queries

4. **UI Complexity**: Managing multiple filter states
   - Mitigation: Use proven patterns from brand filtering

## DEPENDENCIES
- PostgreSQL with Turkish collation
- Next.js 14+ with App Router
- React Query for data fetching
- TypeScript 5+
- Tailwind CSS for styling

## DELIVERABLES
1. Customers table with auto-sync
2. Customer filter API endpoint
3. Multi-select customer component
4. Updated Reports page with dual filtering
5. Performance test results
6. Updated documentation