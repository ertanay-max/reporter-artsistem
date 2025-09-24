# Reporter Artsistem - Paginated API Endpoints

This document describes the paginated API endpoints for accessing sales and purchases data from the Reporter Artsistem PostgreSQL database.

## Overview

The API provides server-side pagination for large datasets:
- **Sales Data**: 2,116,538 records (`/api/data/satislar`)
- **Purchases Data**: 119,596 records (`/api/data/alislar`)

## Base Configuration

- **Database**: PostgreSQL
- **Host**: localhost:5432
- **Database**: artsistem
- **Framework**: Next.js 15.5.3 with App Router
- **Authentication**: Not implemented (consider adding for production)

## API Endpoints

### 1. Sales Data Endpoint

**GET** `/api/data/satislar`

Retrieves paginated sales transaction data with filtering capabilities.

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number (1-based) |
| `limit` | integer | 50 | Records per page (10-1000) |
| `beginDate` | string | - | Start date (DD.MM.YYYY or YYYY-MM-DD) |
| `endDate` | string | - | End date (DD.MM.YYYY or YYYY-MM-DD) |
| `cari_kodu` | string | - | Customer code (partial match) |
| `stok_kodu` | string | - | Stock code (partial match) |
| `marka` | string | - | Brand name (partial match) |
| `doviz` | string | - | Currency (USD, TL, EUR) |
| `cache` | boolean | true | Enable response caching |
| `sync` | boolean | false | Force data sync (future feature) |

#### Example Requests

```bash
# Get first page of sales data
GET /api/data/satislar

# Get sales data with date range
GET /api/data/satislar?beginDate=01.01.2024&endDate=31.12.2024

# Get sales data for specific customer
GET /api/data/satislar?cari_kodu=CUST001&page=2&limit=100

# Get USD sales data for specific brand
GET /api/data/satislar?doviz=USD&marka=Apple&limit=25
```

#### Response Schema

```typescript
interface SalesApiResponse {
  success: boolean;
  data: SalesTransaction[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  metadata: {
    recordCount: number;
    source: "database";
    queriedAt: string;
    databaseRecords: number;
  };
  requestId: string;
  timing: {
    duration: number;
    timestamp: string;
  };
}
```

### 2. Purchases Data Endpoint

**GET** `/api/data/alislar`

Retrieves paginated purchase transaction data with filtering capabilities.

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number (1-based) |
| `limit` | integer | 50 | Records per page (10-1000) |
| `beginDate` | string | - | Start date (DD.MM.YYYY or YYYY-MM-DD) |
| `endDate` | string | - | End date (DD.MM.YYYY or YYYY-MM-DD) |
| `cari_kod` | string | - | Customer code (partial match) |
| `cari_adi` | string | - | Customer name (partial match) |
| `stok_kod` | string | - | Stock code (partial match) |
| `stok_adi` | string | - | Stock name (partial match) |
| `al_doviz` | string | - | Purchase currency (USD, TL, EUR) |
| `cache` | boolean | true | Enable response caching |
| `sync` | boolean | false | Force data sync (future feature) |

#### Example Requests

```bash
# Get first page of purchases data
GET /api/data/alislar

# Get purchases data with date range
GET /api/data/alislar?beginDate=01.01.2024&endDate=31.03.2024

# Get purchases from specific supplier
GET /api/data/alislar?cari_adi=Tedarikci&page=1&limit=50

# Get TL purchases for specific stock
GET /api/data/alislar?al_doviz=TL&stok_kod=STK001
```

## Response Headers

All successful responses include these headers:

- `X-Request-ID`: Unique request identifier for tracking
- `X-Total-Records`: Total number of records matching the query
- `X-Page`: Current page number
- `X-Per-Page`: Records per page
- `X-Response-Time`: Total response time in milliseconds
- `X-Query-Time`: Database query time in milliseconds
- `Cache-Control`: Caching directives (private, max-age=300)

## Error Handling

### Validation Errors (400)

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid query parameters",
    "source": "validation",
    "timestamp": "2024-01-15T10:30:00.000Z",
    "details": [
      {
        "field": "page",
        "code": "INVALID_PAGE",
        "message": "Page must be an integer >= 1",
        "value": 0
      }
    ]
  },
  "requestId": "req_1234567890_abc123",
  "timing": {
    "duration": 5,
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
}
```

### Server Errors (500)

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "SALES_QUERY_ERROR",
    "message": "Failed to retrieve sales data",
    "source": "database",
    "timestamp": "2024-01-15T10:30:00.000Z",
    "details": "Connection timeout" // Only in development
  },
  "requestId": "req_1234567890_abc123",
  "timing": {
    "duration": 30000,
    "timestamp": "2024-01-15T10:30:00.000Z"
  }
}
```

## Performance Optimization

### Database Indexes

The following indexes are recommended for optimal performance:

```sql
-- Sales table indexes
CREATE INDEX CONCURRENTLY idx_satislar_tarih_id ON raw_satislar (tarih DESC, id DESC);
CREATE INDEX CONCURRENTLY idx_satislar_cari_kodu ON raw_satislar (cari_kodu);
CREATE INDEX CONCURRENTLY idx_satislar_stok_kodu ON raw_satislar (stok_kodu);
CREATE INDEX CONCURRENTLY idx_satislar_marka ON raw_satislar (marka) WHERE marka IS NOT NULL;
CREATE INDEX CONCURRENTLY idx_satislar_doviz ON raw_satislar (doviz);

-- Purchases table indexes
CREATE INDEX CONCURRENTLY idx_alislar_tarih_id ON raw_alislar (tarih DESC, id DESC);
CREATE INDEX CONCURRENTLY idx_alislar_cari_kod ON raw_alislar (cari_kod);
CREATE INDEX CONCURRENTLY idx_alislar_stok_kod ON raw_alislar (stok_kod);
CREATE INDEX CONCURRENTLY idx_alislar_al_doviz ON raw_alislar (al_doviz);
```

### Performance Guidelines

1. **Page Size**: Use reasonable page sizes (50-200 records)
2. **Date Filtering**: Always use date ranges when possible for better performance
3. **Specific Filters**: Use specific filters (customer codes, stock codes) to reduce result sets
4. **Caching**: Response caching is enabled by default (5 minutes)
5. **Monitoring**: Use response headers to monitor query performance

## Data Types

### SalesTransaction

```typescript
interface SalesTransaction {
  id?: number;
  seri: string;
  fat_no: string;
  tarih: string; // Date in YYYY-MM-DD format
  yil: number;
  ay: number;
  gun: number;
  cari_kodu: string;
  cari_unvani: string;
  stok_kodu: string;
  stok_adi: string;
  marka?: string;
  miktar: number;
  doviz: 'USD' | 'TL' | 'EUR';
  alis: number;
  satis: number;
  satis_tutar: number;
  // ... additional fields
}
```

### PurchaseTransaction

```typescript
interface PurchaseTransaction {
  id?: number;
  tarih: string; // Date in YYYY-MM-DD format
  seri: string;
  sira: string;
  cari_kod: string;
  cari_adi: string;
  stok_kod: string;
  stok_adi: string;
  miktar: number;
  alis: number;
  al_tutar: number;
  al_doviz: 'USD' | 'TL' | 'EUR';
  usd_toplam: number;
  // ... additional fields
}
```

## Frontend Integration Examples

### React Hook Example

```typescript
import { useState, useEffect } from 'react';

interface UseSalesDataResult {
  data: SalesTransaction[];
  loading: boolean;
  error: string | null;
  pagination: PaginationInfo | null;
  loadPage: (page: number) => void;
}

function useSalesData(filters: SalesQueryParams = {}): UseSalesDataResult {
  const [data, setData] = useState<SalesTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pagination, setPagination] = useState<PaginationInfo | null>(null);

  const loadPage = async (page: number) => {
    setLoading(true);
    setError(null);
    
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: (filters.limit || 50).toString(),
        ...Object.fromEntries(
          Object.entries(filters).filter(([_, value]) => value !== undefined)
        ),
      });
      
      const response = await fetch(`/api/data/satislar?${params}`);
      const result = await response.json();
      
      if (result.success) {
        setData(result.data);
        setPagination(result.pagination);
      } else {
        setError(result.error.message);
      }
    } catch (err) {
      setError('Failed to fetch sales data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPage(1);
  }, [JSON.stringify(filters)]);

  return { data, loading, error, pagination, loadPage };
}
```

### Fetch Example

```typescript
// Fetch sales data with date range
async function fetchSalesData(beginDate: string, endDate: string, page = 1) {
  const params = new URLSearchParams({
    beginDate,
    endDate,
    page: page.toString(),
    limit: '100'
  });
  
  try {
    const response = await fetch(`/api/data/satislar?${params}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const result = await response.json();
    
    if (result.success) {
      console.log(`Loaded ${result.data.length} records`);
      console.log(`Total records: ${result.pagination.total}`);
      console.log(`Response time: ${result.timing.duration}ms`);
      return result;
    } else {
      throw new Error(result.error.message);
    }
  } catch (error) {
    console.error('Failed to fetch sales data:', error);
    throw error;
  }
}
```

## Security Considerations

1. **Input Validation**: All parameters are validated and sanitized
2. **SQL Injection**: Parameters are properly escaped using PostgreSQL parameterized queries
3. **Rate Limiting**: Consider implementing rate limiting for production use
4. **Authentication**: Add authentication middleware for production deployment
5. **HTTPS**: Always use HTTPS in production
6. **CORS**: Configure CORS appropriately for your frontend domains

## Monitoring and Logging

The API includes comprehensive logging for:

- Request/response monitoring
- Performance metrics
- Error tracking
- Security events
- Slow query detection

Logs are structured and include:
- Request ID for tracing
- Performance timing
- User input sanitization
- Error context and stack traces

## Deployment Notes

1. **Database Connection**: Ensure PostgreSQL connection pooling is properly configured
2. **Indexes**: Apply the recommended indexes for optimal performance
3. **Environment Variables**: Configure database credentials via environment variables
4. **Memory**: Monitor memory usage for large result sets
5. **Caching**: Consider implementing Redis caching for frequently accessed data

## Support

For issues or questions regarding these API endpoints:

1. Check the error response details
2. Review the query parameters for validation errors
3. Monitor response headers for performance insights
4. Check database connection and index status