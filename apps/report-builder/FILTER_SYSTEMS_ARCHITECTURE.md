# Filter Systems Architecture Documentation

## Overview

This document provides comprehensive technical documentation for the Reporter Artsistem filter systems, focusing on the **Brands Filter (Markalar)** and **Customer Filter (Cariler)**. These systems provide real-time filtering capabilities for the application's data tables.

## System Architecture

### Core Components

1. **API Endpoints**: RESTful endpoints for filter data
2. **Database Tables**: Source data and aggregated statistics
3. **Sync Mechanisms**: Data synchronization processes
4. **Query Optimization**: Performance-optimized SQL queries
5. **Caching Layer**: Response caching for improved performance

## 1. Brands Filter System (Markalar)

### Architecture Overview

The brands filter system provides real-time brand information extracted from the inventory system.

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   raw_stoklar   │───▶│     brands      │───▶│  Filter API     │
│   (Source)      │    │  (Aggregated)   │    │   Response      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### Database Schema

#### Source Table: `raw_stoklar`
- **Column**: `sto_marka` (VARCHAR) - Brand name from inventory
- **Usage**: Contains product inventory data with brand information
- **Data Quality**: Handles NULL values, empty strings, and whitespace

#### Aggregated Table: `brands`
```sql
CREATE TABLE brands (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    record_count INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### API Endpoint

**Endpoint**: `/api/filters/brands`
**Methods**: GET, OPTIONS
**File**: `/src/app/api/filters/brands/route.ts`

#### Query Parameters
- `search` (optional): Case-insensitive search term
- `limit` (optional): Maximum records (default: 50, max: 500)
- `page` (optional): Page number for pagination (default: 1)

#### Response Format
```json
{
  "success": true,
  "data": {
    "brands": [
      {
        "id": 1,
        "name": "AMD",
        "record_count": 19,
        "is_active": true
      }
    ],
    "total": 177,
    "search": "AMD"
  },
  "pagination": {
    "currentPage": 1,
    "pageSize": 5,
    "totalRecords": 177,
    "totalPages": 36
  }
}
```

### Search Algorithm

The brands filter implements intelligent search ranking:

1. **Exact Match**: Highest priority for exact brand name matches
2. **Prefix Match**: Medium priority for names starting with search term
3. **Contains Match**: Lowest priority for names containing search term
4. **Alphabetical Sorting**: Secondary sort for consistent results

```sql
-- Search Query with Relevance Scoring
ORDER BY 
  CASE 
    WHEN name ILIKE 'search_term' THEN 1      -- Exact match
    WHEN name ILIKE 'search_term%' THEN 2     -- Prefix match
    ELSE 3                                     -- Contains match
  END,
  LOWER(name) ASC
```

### Sync Mechanism

**Sync Endpoint**: `/api/admin/brands/sync`
**File**: `/src/app/api/admin/brands/sync/route.ts`

#### Sync Process Flow

1. **Update Existing Brands**
   - Recalculates product counts from `raw_stoklar`
   - Updates active status based on product availability
   - Timestamp updates for tracking

2. **Insert New Brands**
   - Identifies new brands in `raw_stoklar`
   - Creates new brand records
   - Handles case-insensitive duplicates

3. **Deactivate Obsolete Brands**
   - Marks brands without products as inactive
   - Preserves historical data

4. **Statistics Calculation**
   - Counts active/inactive brands
   - Calculates total product coverage

#### Sync Performance
- **Average Duration**: 14ms (tested)
- **Records Updated**: 177 brands
- **Trigger**: Manual or scheduled sync

### Performance Features

1. **Caching**: 5-minute response cache with stale-while-revalidate
2. **Pagination**: Efficient limit/offset pagination
3. **Indexing**: Optimized queries with proper ordering
4. **Turkish Character Support**: ILIKE operator for case-insensitive search

---

## 2. Customer Filter System (Cariler)

### Architecture Overview

The customer filter system provides intelligent customer data with transaction-based ranking.

```
┌─────────────────┐    ┌─────────────────────┐    ┌─────────────────┐
│   raw_cariler   │───▶│ cari_transaction_   │───▶│  Filter API     │
│   (Source)      │    │      stats          │    │   Response      │
└─────────────────┘    └─────────────────────┘    └─────────────────┘
```

### Database Schema

#### Source Table: `raw_cariler`
- **Primary Key**: `cari_kod` (VARCHAR) - Customer code
- **Fields**: `cari_unvan` (customer name), `cari_doviz_cinsi` (currency)

#### Statistics Table: `cari_transaction_stats`
- **Purpose**: Aggregated transaction data for intelligent ranking
- **Key Metrics**:
  - `total_transactions`: Total transaction count
  - `last_3_months_count`: Recent activity indicator
  - `last_transaction_date`: Most recent transaction
  - `cari_unvan`: Updated customer name from transactions

### API Endpoint

**Endpoint**: `/api/filters/cariler`
**Methods**: GET, OPTIONS
**File**: `/src/app/api/filters/cariler/route.ts`

#### Query Parameters
- `search` (optional): Search in customer code and name
- `limit` (optional): Maximum records (default: 50, max: 500)
- `page` (optional): Page number for pagination (default: 1)

#### Response Format
```json
{
  "success": true,
  "data": {
    "cariler": [
      {
        "cari_kod": "320.01.1811",
        "cari_unvan": "PENTA TEKNOLOJİ ÜRÜNLERİ DAĞ.TİC.A.Ş.",
        "cari_doviz_cinsi": "USD",
        "total_transactions": 13662,
        "last_3_months_count": 1258,
        "last_transaction_date": "2025-09-22T21:00:00.000Z"
      }
    ],
    "total": 36896
  },
  "pagination": {
    "currentPage": 1,
    "pageSize": 5,
    "totalRecords": 36896,
    "totalPages": 7380
  }
}
```

### Advanced Search & Ranking

The customer filter implements sophisticated search with transaction-based ranking:

#### Search Priority Matrix
1. **Exact Match on Code**: 1,000,000 points
2. **Exact Match on Name**: 999,999 points
3. **Prefix Match on Code**: 500,000 + (recent activity × 10)
4. **Prefix Match on Name**: 400,000 + (recent activity × 10)
5. **Contains in Code**: 100,000 + total transactions
6. **Contains in Name**: 50,000 + total transactions

#### Ranking Algorithm
```sql
-- Complex relevance scoring with transaction weight
CASE 
  WHEN UPPER(c.cari_kod) = UPPER($2) THEN 1000000
  WHEN UPPER(c.cari_unvan) = UPPER($2) THEN 999999
  WHEN c.cari_kod ILIKE $3 THEN 500000 + COALESCE(cts.last_3_months_count, 0) * 10
  WHEN c.cari_unvan ILIKE $3 THEN 400000 + COALESCE(cts.last_3_months_count, 0) * 10
  WHEN c.cari_kod ILIKE $1 THEN 100000 + COALESCE(cts.total_transactions, 0)
  WHEN c.cari_unvan ILIKE $1 THEN 50000 + COALESCE(cts.total_transactions, 0)
  ELSE COALESCE(cts.total_transactions, 0)
END as relevance_score
```

#### Secondary Sorting
1. Recent activity (last 3 months)
2. Total transaction volume
3. Alphabetical by customer code

### Transaction Statistics Integration

The customer filter leverages transaction statistics for intelligent ranking:

#### Data Sources
- **Customer Base Data**: From `raw_cariler` table
- **Transaction Statistics**: From `cari_transaction_stats` table
- **Activity Metrics**: Recent vs. historical transaction patterns

#### Key Metrics
- **Total Transactions**: Historical transaction count
- **Recent Activity**: Last 3 months transaction count
- **Currency Information**: Primary currency for the customer
- **Last Transaction Date**: Most recent activity timestamp

### Performance Features

1. **Intelligent Caching**: 3-minute response cache for dynamic data
2. **Complex JOIN Optimization**: Efficient LEFT JOIN with statistics table
3. **Search Optimization**: Multi-field search with relevance scoring
4. **Turkish Character Support**: Full Unicode support for Turkish names
5. **Fallback Handling**: Graceful degradation when statistics unavailable

---

## Performance Comparison

| Feature | Brands Filter | Customer Filter |
|---------|---------------|-----------------|
| **Records** | 177 brands | 36,896 customers |
| **Cache Duration** | 5 minutes | 3 minutes |
| **Search Fields** | 1 (name) | 3 (code, name, stats name) |
| **Ranking Complexity** | Simple | Advanced (transaction-based) |
| **Data Sources** | 1 table | 2 tables (JOIN) |
| **Sync Required** | Yes (manual/scheduled) | No (real-time stats) |

## Security Features

### Input Validation
- Parameter length limits
- SQL injection protection via parameterized queries
- Request size limits (500 records max)

### Query Safety
- Whitelisted table access
- Parameterized query execution
- Timeout protection
- Connection pooling

### Error Handling
- Graceful degradation
- Detailed error logging
- User-friendly error messages
- Circuit breaker patterns

## Monitoring & Observability

### Performance Metrics
- Response times tracked
- Cache hit rates monitored
- Database query performance
- Error rate tracking

### Logging
- API request/response logging
- Sync operation tracking
- Error context preservation
- Performance benchmarking

## Usage Examples

### Brands Filter Usage
```javascript
// Get all brands
const brands = await fetch('/api/filters/brands?limit=50');

// Search for specific brand
const amdBrands = await fetch('/api/filters/brands?search=AMD&limit=10');

// Paginated results
const page2 = await fetch('/api/filters/brands?page=2&limit=25');
```

### Customer Filter Usage
```javascript
// Get most active customers
const customers = await fetch('/api/filters/cariler?limit=20');

// Search for specific customer
const pentaCustomers = await fetch('/api/filters/cariler?search=PENTA&limit=5');

// Paginated customer list
const nextPage = await fetch('/api/filters/cariler?page=10&limit=50');
```

### Sync Operations
```javascript
// Check brands sync status
const syncStatus = await fetch('/api/admin/brands/sync');

// Trigger brands synchronization
const syncResult = await fetch('/api/admin/brands/sync', { method: 'POST' });
```

## Conclusion

The filter systems provide robust, performant, and intelligent filtering capabilities for the Reporter Artsistem application. The brands filter offers simple, effective brand management with automated sync capabilities, while the customer filter provides sophisticated transaction-based ranking for optimal user experience.

Both systems are designed for scalability, maintainability, and optimal performance in Turkish business environments.