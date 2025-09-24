# Minimal Agent Coordination Protocols

## Overview

Simple coordination protocols for the minimal 5-table PostgreSQL raw data import system.

## System Architecture

- **Database**: PostgreSQL with 5 raw tables (raw_stoklar, raw_cariler, raw_satislar, raw_alislar, raw_envanter)
- **Backend**: Express.js server on port 8000
- **Frontend**: Basic data display on port 3000
- **Purpose**: External API data import only

## Agent Roles (Simplified)

### Memory Context Manager (MEMORY)
- **Role**: Simple session and state tracking
- **Responsibilities**:
  - Track database and API status
  - Maintain simple session history
  - Store basic task information
  - Provide system status

### Backend Agent (BACKEND)  
- **Role**: Basic API endpoints
- **Responsibilities**:
  - Implement 5 data endpoints (GET /api/stoklar, /api/cariler, etc.)
  - Handle external API data import
  - Basic error handling
  - Simple data validation

### Database Agent (DATABASE)
- **Role**: Basic database operations
- **Responsibilities**:
  - Maintain 5 raw tables
  - Basic CRUD operations
  - Connection management
  - Simple data integrity checks

## Core Protocols (Simplified)

### 1. Session Start Protocol

**Trigger**: Development session start
**Participants**: MEMORY, BACKEND, DATABASE

```
1. MEMORY loads previous session state
2. Check database connection status
3. Check API server status
4. Report system status
5. Session ready
```

**Success Criteria**:
- Database connected
- Basic tables exist
- Session state loaded

### 2. Data Import Protocol

**Trigger**: External data sync request  
**Participants**: BACKEND, DATABASE, MEMORY

```
1. BACKEND receives import request
2. Fetch data from external API
3. Validate basic data structure
4. Insert into appropriate raw table
5. Update MEMORY with status
6. Return import result
```

**Tables**:
- raw_stoklar: Product/inventory data
- raw_cariler: Customer/supplier data  
- raw_satislar: Sales transaction data
- raw_alislar: Purchase transaction data
- raw_envanter: Inventory status data

### 3. Basic Error Handling

**Trigger**: Any operation failure
**Participants**: Any Agent, MEMORY

```
1. Agent encounters error
2. Log error details
3. Report to MEMORY
4. Attempt simple retry (if applicable)
5. Return error status
```

**Error Types**:
- Database connection failure
- External API timeout
- Data validation failure
- Table insert error

### 4. Status Check Protocol

**Trigger**: System health check
**Participants**: ALL

```
1. Check database connection
2. Check API server status
3. Check table row counts
4. Check last sync times
5. Return overall status
```

## Simple Message Types

### Status Messages
- `DATABASE_STATUS`: Connection and table status
- `API_STATUS`: Server and endpoint status  
- `IMPORT_STATUS`: Data import progress
- `ERROR_REPORT`: Simple error information

### Task Messages
- `IMPORT_DATA`: Request to import from external API
- `CHECK_STATUS`: Request system status
- `UPDATE_STATE`: Update internal state

## Basic Coordination Rules

### For Backend Agent:
1. Check database connection before operations
2. Report status to MEMORY every 5 minutes
3. Handle one import request at a time
4. Log all errors to MEMORY

### For Database Agent:
1. Maintain connection pool
2. Report table statistics to MEMORY
3. Ensure basic data integrity
4. Handle simple CRUD operations

### For Memory Agent:
1. Track basic system state
2. Store simple session information
3. Provide status when requested
4. Keep last 50 session records

## Error Recovery (Simplified)

### Database Connection Lost
1. Attempt reconnection (3 retries)
2. Report failure to MEMORY
3. Set system status to ERROR
4. Wait for manual intervention

### External API Timeout
1. Retry request (2 attempts)
2. Log timeout to MEMORY
3. Return failure status
4. Continue with other operations

### Table Insert Failure
1. Check data format
2. Retry insert once
3. Log failure details
4. Skip problematic record

## Performance Guidelines

### Database Operations
- Use connection pooling
- Keep queries simple (SELECT, INSERT, UPDATE)
- Add basic indexes on frequently queried columns
- Monitor connection count

### API Operations  
- Set reasonable timeouts (30 seconds)
- Handle large datasets in chunks (1000 records)
- Implement basic rate limiting
- Log response times

### Memory Usage
- Keep session history small (50 records)
- Clear old task data regularly
- Use simple data structures
- Avoid complex caching

## Configuration

### Database Settings
```
Connection Pool: 10 connections
Query timeout: 30 seconds
Retry attempts: 3
Auto-reconnect: true
```

### API Settings
```
Request timeout: 30 seconds
Retry attempts: 2
Chunk size: 1000 records
Rate limit: 10 requests/minute
```

### Memory Settings
```
Session history: 50 records
Auto-save interval: 2 minutes
Backup retention: 10 files
Task timeout: 5 minutes
```

## Success Metrics

### System Health
- Database connection: UP/DOWN
- API server: RUNNING/STOPPED
- Last successful sync: timestamp
- Error count: < 10 per hour

### Data Metrics
- Total records per table
- Last update time per table
- Import success rate: > 95%
- Average import time: < 2 minutes

### Performance Metrics
- API response time: < 1 second
- Database query time: < 500ms
- Memory usage: < 500MB
- CPU usage: < 50%

## Best Practices

### Development
1. Keep code simple and readable
2. Add basic error handling
3. Use consistent naming
4. Log important operations
5. Test with small datasets first

### Operations
1. Monitor system status regularly
2. Keep database tables clean
3. Archive old data when needed
4. Regular system restarts
5. Simple backup procedures

### Troubleshooting
1. Check logs first
2. Verify database connection
3. Test API endpoints manually
4. Check table permissions
5. Restart services if needed

## Deployment Checklist

- [ ] Database tables created
- [ ] Connection strings configured
- [ ] API server starts on port 8000
- [ ] Frontend builds and starts on port 3000
- [ ] External API credentials set
- [ ] Basic monitoring in place
- [ ] Simple backup procedure documented

## Maintenance Tasks

### Daily
- Check system status
- Review error logs
- Verify last successful sync

### Weekly
- Archive old session data
- Check table sizes
- Review performance metrics

### Monthly
- Clean up old log files
- Review and optimize queries
- Update documentation

This minimal coordination system focuses on essential functionality only, avoiding complex business logic, monitoring systems, or advanced features.