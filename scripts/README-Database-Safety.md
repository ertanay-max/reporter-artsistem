# Database Safety Procedures - Reporter Artsistem
## Permanent Historical Data Download Operation (2007-2025 Q1)

### 📋 Overview

This comprehensive database safety package provides all necessary procedures, scripts, and documentation for safely executing the permanent historical data download operation in the Reporter Artsistem project. The operation involves importing 18 years of historical data (2007-2025 Q1) into the PostgreSQL database.

### 🔧 Package Contents

#### Core Safety Scripts
1. **`database-backup.sql`** - Complete backup creation with validation
2. **`database-preparation.sql`** - Database optimization for bulk operations  
3. **`rollback-procedures.sql`** - Emergency rollback and recovery procedures
4. **`performance-optimization.sql`** - Performance tuning recommendations
5. **`safety-checklist.md`** - Comprehensive pre/post operation checklist

### 🚀 Quick Start Guide

#### Prerequisites
- PostgreSQL database: `artsistem_rapor_db_new`
- Database user: `postgres` with appropriate privileges
- Network access to external API
- Sufficient disk space (estimated 5-10GB minimum)

#### Step-by-Step Execution

1. **Pre-Operation Backup**
   ```bash
   psql -h localhost -p 5433 -U postgres -d artsistem_rapor_db_new -f database-backup.sql
   ```

2. **Database Preparation**
   ```bash
   psql -h localhost -p 5433 -U postgres -d artsistem_rapor_db_new -f database-preparation.sql
   ```

3. **Load Rollback Procedures**
   ```bash
   psql -h localhost -p 5433 -U postgres -d artsistem_rapor_db_new -f rollback-procedures.sql
   ```

4. **Execute Data Download**
   ```bash
   cd /home/ertanay/De-Sync1
   npm run permanent-download
   # or
   npx ts-node scripts/permanent-data-download.ts
   ```

5. **Post-Operation Optimization**
   ```bash
   psql -h localhost -p 5433 -U postgres -d artsistem_rapor_db_new -f performance-optimization.sql
   ```

### 📊 Database Schema Overview

#### Target Tables
- **`raw_satislar`** - Sales data with Turkish business fields
- **`raw_alislar`** - Purchase data with supplier information

#### Backup Schema
- **`backup_archive`** - Contains timestamped backup tables
- **`backup_archive.backup_reports`** - Backup operation tracking

#### Monitoring Schema
- **`monitoring`** - Operation monitoring and logging
- **`monitoring.bulk_operation_log`** - Real-time operation tracking

#### Performance Schema
- **`performance_optimization`** - Performance analysis and recommendations
- **`rollback_procedures`** - Rollback operation tracking

### 🛡️ Safety Features

#### Comprehensive Backup System
- **Timestamped Backups**: `raw_satislar_backup_YYYYMMDD_HHMMSS`
- **Integrity Validation**: Record count verification
- **Metadata Tracking**: Complete backup session information
- **Storage Analysis**: Disk space requirements and validation

#### Advisory Lock System
- **Exclusive Operations**: Prevents concurrent dangerous operations
- **Lock Management**: Functions for acquire/release with monitoring
- **Emergency Release**: Force unlock procedures for emergency situations

#### Multi-Level Rollback Procedures
- **Complete Rollback**: Restore entire system to pre-migration state
- **Partial Rollback**: Remove specific date ranges or quarters
- **Emergency Stop**: Immediate termination with cleanup
- **Validation System**: Automatic rollback success verification

#### Real-Time Monitoring
- **Operation Tracking**: Every quarter and operation logged
- **Performance Metrics**: Execution time and record count tracking
- **Error Logging**: Comprehensive error capture and categorization
- **Progress Reporting**: Real-time status updates

### 🔍 Monitoring and Validation

#### Pre-Operation Checks
```sql
-- Verify system readiness
SELECT current_database(), current_user, now();
SELECT COUNT(*) FROM raw_satislar; 
SELECT COUNT(*) FROM raw_alislar;

-- Check backup status
SELECT * FROM backup_archive.backup_reports ORDER BY created_at DESC LIMIT 1;

-- Verify advisory lock
SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND objid = hashtext('permanent_data_download')) 
       THEN 'ACQUIRED' ELSE 'NOT_ACQUIRED' END as lock_status;
```

#### During Operation Monitoring
```sql
-- Monitor progress
SELECT 
    operation_phase, 
    COUNT(*) as operations, 
    AVG(processing_time_ms) as avg_time_ms,
    SUM(record_count) as total_records
FROM monitoring.bulk_operation_log 
WHERE operation_type = 'PERMANENT_DOWNLOAD'
GROUP BY operation_phase;

-- Check recent operations
SELECT * FROM monitoring.bulk_operation_log 
ORDER BY started_at DESC LIMIT 10;
```

#### Post-Operation Validation
```sql
-- Final record counts
SELECT 
    'raw_satislar' as table_name,
    COUNT(*) as total_records,
    MIN(tarih) as earliest_date,
    MAX(tarih) as latest_date
FROM raw_satislar
UNION ALL
SELECT 
    'raw_alislar' as table_name,
    COUNT(*) as total_records,
    MIN(tarih) as earliest_date,
    MAX(tarih) as latest_date
FROM raw_alislar;
```

### ⚠️ Emergency Procedures

#### Immediate Emergency Stop
```sql
-- Emergency stop all operations
SELECT rollback_procedures.emergency_stop();

-- Cancel running queries
SELECT pg_cancel_backend(pid) 
FROM pg_stat_activity 
WHERE query LIKE '%permanent%download%' AND pid != pg_backend_pid();

-- Release all advisory locks
SELECT pg_advisory_unlock_all();
```

#### Complete System Rollback
```sql
-- Rollback to pre-migration state
SELECT rollback_procedures.complete_rollback('Emergency rollback due to critical issue');

-- Validate rollback success
SELECT rollback_procedures.validate_rollback('rollback-uuid-returned-above');
```

#### Partial Data Recovery
```sql
-- Remove specific quarter data
SELECT rollback_procedures.partial_rollback('raw_satislar', '2024-01-01', '2024-03-31');

-- Remove specific year data
SELECT rollback_procedures.partial_rollback('raw_alislar', '2023-01-01', '2023-12-31');
```

### 🔧 Performance Optimization

#### Post-Operation Required Steps
```sql
-- Restore performance settings (REQUIRED after operation)
SELECT restore_normal_operation_settings();

-- Create optimal indexes (REQUIRED for good performance)
SELECT performance_optimization.create_optimal_indexes();

-- Update table statistics (REQUIRED for query optimization)
ANALYZE raw_satislar;
ANALYZE raw_alislar;

-- Release advisory lock (REQUIRED to allow other operations)
SELECT release_permanent_download_lock();
```

#### Performance Monitoring
```sql
-- Analyze index efficiency
SELECT * FROM performance_optimization.analyze_index_efficiency();

-- Monitor query performance
SELECT * FROM performance_optimization.monitor_query_performance();

-- Get PostgreSQL config recommendations
SELECT * FROM performance_optimization.postgresql_config_recommendations();
```

### 📈 Expected Results

#### Data Volume Estimates
- **Time Range**: 2007 Q1 through 2025 Q1 (73 quarters)
- **Estimated Records**: 2-5 million total records
- **Storage Requirements**: 5-10 GB including indexes
- **Processing Time**: 4-8 hours depending on API response times

#### Success Criteria
- ✅ All 73 quarters successfully processed
- ✅ Zero data corruption in validation checks
- ✅ Complete audit trail in monitoring tables
- ✅ All indexes recreated and optimized
- ✅ Performance restored to acceptable levels
- ✅ Backup procedures validated and confirmed

### 🚨 Troubleshooting Guide

#### Common Issues and Solutions

**Issue**: Advisory lock cannot be acquired
```sql
-- Check existing locks
SELECT * FROM pg_locks WHERE locktype = 'advisory';
-- Force release if safe
SELECT pg_advisory_unlock_all();
```

**Issue**: API connection failures
```bash
# Check API status
curl -f https://api.external-system.com/health
# Review API rate limiting
```

**Issue**: Database connection failures
```sql
-- Check active connections
SELECT COUNT(*) FROM pg_stat_activity WHERE datname = current_database();
-- Check connection limits
SELECT current_setting('max_connections');
```

**Issue**: Insufficient disk space
```bash
# Check disk space
df -h
# Check database size
du -sh /var/lib/postgresql/data
```

### 📞 Support and Contacts

#### Emergency Response Team
- **Database Administrator**: [Contact Information]
- **System Administrator**: [Contact Information]
- **Development Team Lead**: [Contact Information]
- **Business Owner**: [Contact Information]

#### Escalation Procedures
1. **Level 1**: Technical team member on duty
2. **Level 2**: Database administrator and team lead
3. **Level 3**: Full emergency response team activation

### 📚 Additional Resources

#### Related Documentation
- Turkish Tax Compliance Requirements
- PostgreSQL Performance Tuning Guide
- External API Documentation
- Backup and Recovery Procedures
- Business Continuity Plan

#### Compliance Notes
- All procedures maintain Turkish audit trail requirements
- Data integrity checks ensure KVKK compliance
- Financial data handling follows Turkish accounting standards
- Backup retention follows regulatory requirements

### ✅ Final Checklist

Before marking the operation complete, ensure:

- [ ] All backup tables created and validated
- [ ] Complete data download successful (all quarters)
- [ ] No data corruption detected
- [ ] All indexes recreated and optimized
- [ ] Performance settings restored
- [ ] Advisory locks released
- [ ] Monitoring data captured
- [ ] Rollback procedures tested and ready
- [ ] Team notified of completion
- [ ] Documentation updated

---

**⚠️ CRITICAL REMINDER**: This operation involves modifying production data. Always follow the safety checklist completely, ensure backups are validated before proceeding, and have the emergency rollback procedures ready for immediate use if needed.