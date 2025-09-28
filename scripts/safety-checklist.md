# Database Safety Checklist - Permanent Data Download Operation
## Reporter Artsistem - Historical Data Migration (2007-2025 Q1)

### 🔒 Pre-Operation Safety Checklist

#### ✅ Database Backup Verification
- [ ] **Backup Creation**: Execute `database-backup.sql` script
- [ ] **Backup Validation**: Verify backup tables created in `backup_archive` schema
- [ ] **Record Count Verification**: Confirm backup table counts match source tables
- [ ] **Backup Integrity**: Check backup reports in `backup_archive.backup_reports`
- [ ] **Storage Space**: Ensure adequate disk space for backups and new data
- [ ] **Backup Location**: Document backup table names and timestamps

**Commands:**
```sql
-- Execute backup script
\i /home/ertanay/De-Sync1/scripts/database-backup.sql

-- Verify backups
SELECT * FROM backup_archive.backup_reports ORDER BY created_at DESC LIMIT 1;
SELECT table_name FROM information_schema.tables WHERE table_schema = 'backup_archive';
```

---

#### ✅ Database Preparation Verification  
- [ ] **Preparation Script**: Execute `database-preparation.sql` script
- [ ] **Table Structure**: Verify `raw_satislar` and `raw_alislar` tables exist with correct schema
- [ ] **Index Optimization**: Confirm non-essential indexes dropped for bulk operations
- [ ] **Advisory Lock**: Verify exclusive lock acquired (`permanent_data_download`)
- [ ] **Monitoring Setup**: Confirm monitoring schema and tables created
- [ ] **Performance Settings**: Verify autovacuum disabled and bulk settings applied

**Commands:**
```sql
-- Execute preparation script
\i /home/ertanay/De-Sync1/scripts/database-preparation.sql

-- Verify preparation status
SELECT 
    CASE WHEN EXISTS (SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND objid = hashtext('permanent_data_download')) 
         THEN 'ACQUIRED' ELSE 'NOT_ACQUIRED' END as advisory_lock_status;

-- Check monitoring setup
SELECT COUNT(*) FROM monitoring.bulk_operation_log;
```

---

#### ✅ System Environment Verification
- [ ] **Database Connection**: Test connection to `artsistem_rapor_db_new`
- [ ] **User Permissions**: Verify `postgres` user has required privileges
- [ ] **External API**: Verify API connection and no backoff status
- [ ] **Network Stability**: Ensure stable network connection
- [ ] **Time Zone**: Confirm Turkey timezone (Europe/Istanbul) configured
- [ ] **Character Encoding**: Verify UTF8 encoding for Turkish characters

**Commands:**
```sql
-- Test database connection
SELECT current_database(), current_user, version(), now(), current_setting('timezone');

-- Test API status (via application)
npm run test:api-connection
```

---

#### ✅ Rollback Readiness
- [ ] **Rollback Procedures**: Load `rollback-procedures.sql` functions
- [ ] **Emergency Commands**: Document and test emergency stop procedures
- [ ] **Backup Validation**: Verify ability to restore from backups
- [ ] **Recovery Testing**: Test partial rollback on development data
- [ ] **Documentation**: Ensure all team members know rollback procedures

**Commands:**
```sql
-- Load rollback procedures
\i /home/ertanay/De-Sync1/scripts/rollback-procedures.sql

-- Test emergency procedures (dry run)
SELECT rollback_procedures.capture_system_state();
```

---

### 🚀 Operation Execution Checklist

#### ✅ Pre-Execution Validation
- [ ] **Current Data Count**: Record current table counts for comparison
- [ ] **Disk Space**: Verify sufficient space (estimate 5-10GB minimum)
- [ ] **Memory Resources**: Ensure adequate RAM available
- [ ] **No Concurrent Operations**: Verify no other sync operations running
- [ ] **Business Hours**: Execute during off-peak hours if applicable
- [ ] **Team Notification**: Inform stakeholders of operation start

**Commands:**
```sql
-- Record current state
SELECT 
    'raw_satislar' as table_name, COUNT(*) as current_count 
FROM raw_satislar
UNION ALL
SELECT 
    'raw_alislar' as table_name, COUNT(*) as current_count 
FROM raw_alislar;

-- Check system resources
SELECT pg_size_pretty(pg_database_size(current_database())) as current_db_size;
```

---

#### ✅ Operation Monitoring
- [ ] **Progress Tracking**: Monitor `monitoring.bulk_operation_log` table
- [ ] **Error Monitoring**: Watch for API errors and database issues
- [ ] **Performance Monitoring**: Track processing speed and resource usage
- [ ] **Network Monitoring**: Ensure stable API connectivity
- [ ] **Lock Status**: Verify advisory lock maintained throughout operation
- [ ] **Log Review**: Monitor application logs for warnings/errors

**Monitoring Commands:**
```sql
-- Monitor progress
SELECT 
    operation_phase, 
    COUNT(*) as operations, 
    AVG(processing_time_ms) as avg_time_ms,
    SUM(record_count) as total_records
FROM monitoring.bulk_operation_log 
WHERE operation_type = 'PERMANENT_DOWNLOAD'
GROUP BY operation_phase 
ORDER BY MAX(started_at);

-- Check recent operations
SELECT * FROM monitoring.bulk_operation_log 
ORDER BY started_at DESC LIMIT 10;
```

---

### 🔍 Post-Operation Verification Checklist

#### ✅ Data Integrity Verification
- [ ] **Record Count Validation**: Compare expected vs actual record counts
- [ ] **Data Quality Check**: Sample data validation for completeness
- [ ] **Date Range Coverage**: Verify all quarters 2007-2025 Q1 processed
- [ ] **Turkish Character Integrity**: Check special characters preserved correctly
- [ ] **Financial Data Accuracy**: Validate critical financial fields
- [ ] **Duplicate Detection**: Check for unintended duplicate records

**Validation Commands:**
```sql
-- Record count summary
SELECT 
    'raw_satislar' as table_name,
    COUNT(*) as total_records,
    MIN(tarih) as earliest_date,
    MAX(tarih) as latest_date,
    COUNT(DISTINCT EXTRACT(year FROM tarih)) as years_covered
FROM raw_satislar
UNION ALL
SELECT 
    'raw_alislar' as table_name,
    COUNT(*) as total_records,
    MIN(tarih) as earliest_date,
    MAX(tarih) as latest_date,
    COUNT(DISTINCT EXTRACT(year FROM tarih)) as years_covered
FROM raw_alislar;

-- Check for Turkish characters
SELECT COUNT(*) as turkish_char_records
FROM raw_satislar 
WHERE carI_UNVANI ~ '[çğıöşüÇĞIÖŞÜ]'
LIMIT 100;
```

---

#### ✅ Performance Restoration
- [ ] **Index Recreation**: Execute `create_post_bulk_indexes()` function
- [ ] **Statistics Update**: Run ANALYZE on all tables
- [ ] **Autovacuum Restoration**: Re-enable autovacuum
- [ ] **Performance Settings**: Restore normal operation settings
- [ ] **Connection Pool**: Verify connection pool functioning normally
- [ ] **Query Performance**: Test common queries for acceptable performance

**Restoration Commands:**
```sql
-- Restore performance settings
SELECT restore_normal_operation_settings();
SELECT create_post_bulk_indexes();

-- Update statistics
ANALYZE raw_satislar;
ANALYZE raw_alislar;

-- Test query performance
EXPLAIN ANALYZE SELECT COUNT(*) FROM raw_satislar WHERE tarih >= '2024-01-01';
```

---

#### ✅ Security and Cleanup
- [ ] **Advisory Lock Release**: Release `permanent_data_download` lock
- [ ] **Permission Review**: Verify no elevated permissions remain
- [ ] **Log Archival**: Archive operation logs appropriately
- [ ] **Backup Management**: Decide on backup retention policy
- [ ] **Access Audit**: Review who accessed the system during operation
- [ ] **Documentation Update**: Update system documentation with new data ranges

**Cleanup Commands:**
```sql
-- Release advisory lock
SELECT release_permanent_download_lock();

-- Verify lock released
SELECT COUNT(*) as active_advisory_locks 
FROM pg_locks 
WHERE locktype = 'advisory' AND objid = hashtext('permanent_data_download');
```

---

### 🚨 Emergency Response Procedures

#### Immediate Response (If Issues Detected)
1. **Stop Operation**: Execute emergency stop if operation is running
2. **Assess Damage**: Determine scope of data corruption or issues
3. **Isolate System**: Prevent further access if necessary
4. **Document Issue**: Record all symptoms and error messages
5. **Contact Team**: Notify relevant stakeholders immediately

#### Emergency Commands
```sql
-- Emergency stop all operations
SELECT rollback_procedures.emergency_stop();

-- Cancel all running queries
SELECT pg_cancel_backend(pid) 
FROM pg_stat_activity 
WHERE query LIKE '%permanent%download%' AND pid != pg_backend_pid();

-- Release all locks
SELECT pg_advisory_unlock_all();

-- Immediate rollback if needed
SELECT rollback_procedures.complete_rollback('Auto-rollback due to emergency');
```

---

### 📋 Team Communication Checklist

#### Before Operation
- [ ] **Stakeholder Notification**: Inform business users of planned operation
- [ ] **Technical Team Alert**: Brief technical team on operation schedule
- [ ] **Support Team Preparation**: Ensure support team knows emergency procedures
- [ ] **Documentation Sharing**: Share this checklist with all relevant team members

#### During Operation
- [ ] **Progress Updates**: Provide regular progress updates (every 2-4 hours)
- [ ] **Issue Escalation**: Immediate escalation for any critical issues
- [ ] **Status Communication**: Keep stakeholders informed of major milestones

#### After Operation
- [ ] **Completion Notification**: Inform all stakeholders of successful completion
- [ ] **Performance Report**: Share operation statistics and performance metrics
- [ ] **Lessons Learned**: Document any issues encountered and resolutions
- [ ] **Next Steps**: Communicate any required follow-up actions

---

### 📊 Success Criteria

#### Operation Considered Successful When:
- [ ] All 18 years of historical data (2007-2025 Q1) successfully imported
- [ ] Zero data corruption detected in validation checks
- [ ] All critical indexes recreated and functioning
- [ ] Performance restored to acceptable levels
- [ ] All monitoring and safety systems functioning normally
- [ ] Backup procedures validated and confirmed working
- [ ] Team has confidence in data integrity and system stability

#### Key Performance Indicators:
- **Data Coverage**: 100% of quarters 2007 Q1 through 2025 Q1
- **Success Rate**: >95% of API calls successful
- **Processing Speed**: Average processing time reasonable for quarter size
- **Error Rate**: <5% of quarters require retry operations
- **Validation Pass Rate**: 100% of data integrity checks pass

---

### 📞 Emergency Contacts

**Database Administrator**: [Contact Information]
**API Support**: [Contact Information]  
**System Administrator**: [Contact Information]
**Business Owner**: [Contact Information]
**Technical Lead**: [Contact Information]

---

### 📝 Operation Log Template

```
Operation: Permanent Historical Data Download
Date: [YYYY-MM-DD]
Started By: [Name]
Start Time: [HH:MM:SS]
End Time: [HH:MM:SS]
Duration: [Duration]

Pre-Operation Checks: ✅ COMPLETED
Backup Status: ✅ COMPLETED 
Preparation Status: ✅ COMPLETED
Operation Status: [ ] IN PROGRESS / ✅ COMPLETED / ❌ FAILED
Post-Operation Checks: [ ] PENDING / ✅ COMPLETED
Final Validation: [ ] PENDING / ✅ COMPLETED

Issues Encountered: [None / Description]
Resolution Actions: [None / Description]
Final Record Counts:
- raw_satislar: [Count]
- raw_alislar: [Count]
- Total Records: [Count]

Sign-off: [Name, Date]
```

---

**⚠️ IMPORTANT REMINDERS:**
- Always test procedures in development environment first
- Never skip backup creation step
- Always have rollback plan ready before execution
- Document everything for audit compliance
- When in doubt, STOP and consult team
- Turkish compliance requirements must be maintained throughout operation