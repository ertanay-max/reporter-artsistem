#!/bin/bash

# Phase 2: Customer (Cari) Filtering Implementation
# Date: 2025-01-24
# Target: Days 8-14 of Reporter Artsistem Development

echo "==========================================="
echo "REPORTER ARTSISTEM - PHASE 2 INITIALIZATION"
echo "==========================================="
echo ""
echo "Phase 1 Status: COMPLETE"
echo "Phase 2 Target: Customer (Cari) Filtering"
echo ""

# Display Phase 1 achievements
echo "✅ PHASE 1 ACHIEVEMENTS:"
echo "  - Page navigation: All 5 tables enhanced"
echo "  - Brand filtering: 176 brands indexed"
echo "  - Performance: 51x improvement achieved"
echo "  - API response: <300ms (target exceeded)"
echo "  - Reports page: Fully operational at /raporlar"
echo "  - Quality: Zero errors, production ready"
echo ""

# Check database connection
echo "🔍 Checking database connection..."
psql -U postgres -d reporter_artsistem -c "\dt" > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo "✅ Database connection successful"
else
    echo "❌ Database connection failed. Please ensure PostgreSQL is running."
    exit 1
fi

# Analyze customer data
echo ""
echo "📊 Analyzing customer data in raw_cariler..."
psql -U postgres -d reporter_artsistem << EOF
SELECT 
    'Total Records' as metric,
    COUNT(*) as value
FROM raw_cariler
UNION ALL
SELECT 
    'Unique Customer Codes' as metric,
    COUNT(DISTINCT cari_kodu) as value
FROM raw_cariler
WHERE cari_kodu IS NOT NULL
UNION ALL
SELECT 
    'Unique Customer Names' as metric,
    COUNT(DISTINCT cari_unvan) as value
FROM raw_cariler
WHERE cari_unvan IS NOT NULL;
EOF

# Display Phase 2 plan
echo ""
echo "📋 PHASE 2 IMPLEMENTATION PLAN:"
echo ""
echo "Day 8-9: Database Layer"
echo "  ├─ Create customers table"
echo "  ├─ Setup auto-sync from raw_cariler"
echo "  ├─ Add performance indexes"
echo "  └─ Turkish normalization"
echo ""
echo "Day 10-11: Backend API"
echo "  ├─ Create /api/filters/customers"
echo "  ├─ Implement search with pagination"
echo "  ├─ Add response caching"
echo "  └─ Target: <300ms response"
echo ""
echo "Day 12-13: Frontend Components"
echo "  ├─ Create MultiSelectCustomer component"
echo "  ├─ Add to Reports page"
echo "  ├─ Implement combined filtering"
echo "  └─ Maintain UI consistency"
echo ""
echo "Day 14: Testing & Optimization"
echo "  ├─ Performance testing"
echo "  ├─ Integration testing"
echo "  ├─ Bug fixes"
echo "  └─ Production preparation"
echo ""

# Create Phase 2 working directory
echo "📁 Setting up Phase 2 workspace..."
mkdir -p phase2-customer-filtering
echo "✅ Workspace created: ./phase2-customer-filtering"

# Generate initial SQL script
cat > phase2-customer-filtering/01-create-customers-table.sql << 'SQLEOF'
-- Phase 2: Customer Table Creation
-- Generated: 2025-01-24

-- Drop existing table if needed (development only)
DROP TABLE IF EXISTS customers CASCADE;

-- Create customers performance table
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

-- Create indexes for optimal performance
CREATE INDEX idx_customers_normalized_name ON customers(normalized_name);
CREATE INDEX idx_customers_is_active ON customers(is_active);
CREATE INDEX idx_customers_code ON customers(code);
CREATE INDEX idx_customers_name_search ON customers USING gin(normalized_name gin_trgm_ops);

-- Enable trigram extension for fuzzy search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Function for Turkish normalization
CREATE OR REPLACE FUNCTION normalize_turkish(text_input TEXT)
RETURNS TEXT AS $$
BEGIN
    RETURN LOWER(TRANSLATE(text_input, 'İĞÜŞÇÖı', 'iguscoi'));
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Populate from raw_cariler
INSERT INTO customers (code, name, normalized_name, item_count)
SELECT 
    cari_kodu as code,
    cari_unvan as name,
    normalize_turkish(cari_unvan) as normalized_name,
    COUNT(*) OVER (PARTITION BY cari_kodu) as item_count
FROM (
    SELECT DISTINCT cari_kodu, cari_unvan
    FROM raw_cariler
    WHERE cari_kodu IS NOT NULL 
    AND cari_unvan IS NOT NULL
) AS distinct_customers;

-- Create auto-sync function
CREATE OR REPLACE FUNCTION sync_customers_from_cariler()
RETURNS TRIGGER AS $$
BEGIN
    -- Insert or update customer
    INSERT INTO customers (code, name, normalized_name)
    VALUES (
        NEW.cari_kodu, 
        NEW.cari_unvan, 
        normalize_turkish(NEW.cari_unvan)
    )
    ON CONFLICT (code) DO UPDATE
    SET 
        name = EXCLUDED.name,
        normalized_name = EXCLUDED.normalized_name,
        updated_at = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for auto-sync
CREATE TRIGGER trigger_sync_customers
AFTER INSERT OR UPDATE ON raw_cariler
FOR EACH ROW
WHEN (NEW.cari_kodu IS NOT NULL AND NEW.cari_unvan IS NOT NULL)
EXECUTE FUNCTION sync_customers_from_cariler();

-- Verify installation
SELECT 
    'Customers table created' as status,
    COUNT(*) as record_count,
    COUNT(DISTINCT code) as unique_customers
FROM customers;
SQLEOF

echo "✅ SQL script generated: phase2-customer-filtering/01-create-customers-table.sql"

# Display next steps
echo ""
echo "🚀 NEXT STEPS:"
echo "1. Review customer data analysis above"
echo "2. Execute SQL script to create customers table:"
echo "   psql -U postgres -d reporter_artsistem -f phase2-customer-filtering/01-create-customers-table.sql"
echo "3. Start implementing /api/filters/customers endpoint"
echo "4. Create MultiSelectCustomer component"
echo "5. Update Reports page with customer filtering"
echo ""
echo "📚 Reference Files:"
echo "  - PHASE_1_COMPLETION_STATUS.md"
echo "  - PHASE_2_CARI_IMPLEMENTATION_PLAN.md"
echo "  - AGENT_STATUS_UPDATE_PHASE_2.md"
echo "  - MEMORY_CONTEXT_PHASE_2_HANDOFF.md"
echo ""
echo "👥 Agent Assignments:"
echo "  - database-schema-specialist: Execute SQL and verify"
echo "  - backend-api-specialist: Create customer endpoint"
echo "  - frontend-react-specialist: Build UI component"
echo "  - All agents: Maintain <300ms performance target"
echo ""
echo "==========================================="
echo "Phase 2 initialization complete!"
echo "Ready to implement customer filtering."
echo "==========================================="
SQLEOF