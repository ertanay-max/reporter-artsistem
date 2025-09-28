# PERMANENT HISTORICAL DATA DOWNLOAD SYSTEM

## Overview

This system provides a comprehensive, isolated solution for downloading 18 years of historical data (2007-2025 Q1) for the Reporter Artsistem project. It safely downloads data for both `satislar` (sales) and `alislar` (purchases) tables without interfering with existing sync services.

## 🎯 Key Features

### Safety & Isolation
- **Completely isolated** from existing sync service
- **Transaction safety** with automatic rollback on failure
- **Resume capability** for interrupted downloads
- **Comprehensive error handling** with retry logic
- **Rate limiting** to respect external API

### Performance & Reliability
- **Sequential processing** to avoid overwhelming API
- **Batch processing** for memory management (configurable chunk size)
- **Progress tracking** with timestamps and logging
- **Empty quarter detection** and automatic skipping
- **Performance metrics** and final summary report

### Data Integrity
- **Data validation** before database insert
- **Backup capability** (configurable)
- **Known empty period tracking**
- **Audit trail** with comprehensive logging

## 📁 Files Overview

| File | Purpose |
|------|---------|
| `permanent-data-download.ts` | Main download script with comprehensive logic |
| `run-permanent-download.sh` | User-friendly execution wrapper |
| `test-permanent-download.ts` | System validation and testing |
| `README-PERMANENT-DOWNLOAD.md` | This documentation file |

## 🚀 Quick Start

### 1. Test System Readiness
```bash
# Test database and API connections
./scripts/run-permanent-download.sh --test-connection

# Run comprehensive test suite
cd apps/report-builder && npx tsx ../../scripts/test-permanent-download.ts
```

### 2. Preview What Will Be Downloaded
```bash
# Show download plan without executing
./scripts/run-permanent-download.sh --dry-run
```

### 3. Start Full Download
```bash
# Download all historical data (2007-2025 Q1)
./scripts/run-permanent-download.sh

# Or download specific year range
./scripts/run-permanent-download.sh --years 2020-2025
```

## 📋 Detailed Usage

### Command Line Options

```bash
./scripts/run-permanent-download.sh [OPTIONS]

OPTIONS:
    --help              Show help message
    --test-connection   Test API and database connections only
    --dry-run          Show what would be downloaded without actual download
    --resume FILE      Resume from previous session state file
    --years START-END  Specify year range (e.g., --years 2020-2023)
    --clear-tables     Clear target tables before starting (DANGEROUS!)
    --no-skip-empty    Don't skip known empty quarters
    --chunk-size N     Set batch processing chunk size (default: 1000)
    --delay MS         Set delay between quarters in milliseconds (default: 2000)
```

### Examples

```bash
# Basic usage - download all data
./scripts/run-permanent-download.sh

# Test connections first
./scripts/run-permanent-download.sh --test-connection

# Download only recent data
./scripts/run-permanent-download.sh --years 2023-2025

# Resume interrupted download
./scripts/run-permanent-download.sh --resume /tmp/permanent_download_session_123.json

# Clear existing data and start fresh (BE CAREFUL!)
./scripts/run-permanent-download.sh --clear-tables

# Custom performance settings
./scripts/run-permanent-download.sh --chunk-size 500 --delay 3000
```

## ⚙️ Configuration

### Default Settings
```typescript
const DEFAULT_CONFIG = {
  startYear: 2007,
  endYear: 2025, // Auto-detects current quarter limit
  chunkSize: 1000,
  delayBetweenQuarters: 2000, // 2 seconds between quarters
  maxRetries: 3,
  skipKnownEmptyQuarters: true,
  clearTablesBeforeStart: false, // Safety: requires explicit confirmation
  createBackupBeforeStart: true
};
```

### Known Empty Periods
The system automatically skips these known empty periods:
- **Alislar 2007-2010**: All quarters (business didn't track purchases in early years)

## 📊 What Gets Downloaded

### Data Scope
- **Time Range**: 2007 Q1 through 2025 Q1 (auto-detects current quarter)
- **Tables**: `raw_satislar`, `raw_alislar`
- **Total Quarters**: ~144 quarterly API calls (72 per table)
- **Estimated Records**: 1-3 million records (depends on business data)

### API Endpoints Used
- **Satislar**: `http://10.12.15.4:8098/api/satis-alis-envanter/get-satislar`
- **Alislar**: `http://10.12.15.4:8098/api/satis-alis-envanter/get-alislar`
- **Authentication**: Basic auth (apiuser_local:x6TZluUgNl3zlMyt)

## 🔧 Technical Details

### System Requirements
- Node.js with TypeScript support
- PostgreSQL database with required tables
- Network access to external API
- Sufficient disk space for historical data

### Database Tables Used
- `raw_satislar` - Sales transactions (42 columns)
- `raw_alislar` - Purchase transactions (32 columns)
- `quarterly_sync_history` - Download tracking (optional)
- `empty_url_log` - Empty quarter tracking (optional)

### Processing Flow
1. **Validation Phase**: Test connections and prerequisites
2. **Planning Phase**: Generate quarterly schedule (144 quarters)
3. **Preparation Phase**: Optional backup and table clearing
4. **Download Phase**: Sequential quarterly processing with retry logic
5. **Summary Phase**: Generate comprehensive report

### Error Handling
- **Network Errors**: Exponential backoff retry (up to 3 attempts)
- **API Errors**: Automatic retry with rate limiting respect
- **Empty Data**: Automatic detection and logging (not treated as errors)
- **Database Errors**: Transaction rollback and detailed logging
- **System Errors**: Graceful shutdown with session state preservation

## 📈 Performance Expectations

### Timing Estimates
- **Small Dataset** (< 100K records): 30-60 minutes
- **Medium Dataset** (100K-500K records): 1-2 hours
- **Large Dataset** (> 500K records): 2-4 hours

### Performance Factors
- Network latency to external API
- Database write performance
- Chunk size configuration
- Quarter delay settings
- Data volume per quarter

### Optimization Tips
```bash
# For faster processing (if API can handle it)
./scripts/run-permanent-download.sh --chunk-size 2000 --delay 1000

# For conservative processing (if API is slow)
./scripts/run-permanent-download.sh --chunk-size 500 --delay 5000
```

## 🛡️ Safety Features

### Data Protection
- **Transaction Safety**: All database operations use transactions
- **Rollback on Failure**: Automatic rollback if any quarter fails
- **Isolation**: Completely separate from existing sync service
- **Backup Options**: Optional data backup before starting

### Process Protection
- **Resume Capability**: Can resume from interruption point
- **Graceful Shutdown**: Handles Ctrl+C interruption
- **Rate Limiting**: Respects API limits with configurable delays
- **Memory Management**: Processes data in configurable chunks

### Validation
- **Connection Testing**: Validates all connections before starting
- **Table Structure**: Validates database schema compatibility
- **API Availability**: Checks API status and backoff periods
- **Data Integrity**: Validates data format before insertion

## 📝 Monitoring & Logging

### Log Files
- **Main Log**: `/tmp/permanent_download_YYYYMMDD_HHMMSS.log`
- **Session State**: `/tmp/permanent_download_session_ID.json`
- **Console Output**: Real-time progress with colored status

### Progress Tracking
```
[2025-09-27 10:30:15] 🔄 Processing 2023Q1_satislar (45/144)
[2025-09-27 10:30:18] ✅ Completed 2023Q1_satislar: 1,234 records in 2,845ms
[2025-09-27 10:30:20] ⏭️ Skipped 2007Q1_alislar: Known empty period
```

### Final Report Example
```
📊 PERMANENT DATA DOWNLOAD - FINAL SUMMARY REPORT
================================================

🆔 Session ID: perm_download_1727423415789
⏰ Duration: 2h 15m 30s
📅 Date Range: 2007 - 2025

📈 PROCESSING STATISTICS:
  Total Quarters: 144
  Processed: 144
  Successful: 136
  Failed: 0
  Skipped: 8
  Empty: 24

💾 DATA STATISTICS:
  Total Records Downloaded: 1,234,567
  Final raw_satislar count: 987,654
  Final raw_alislar count: 246,913
  Total database records: 1,234,567

⚡ PERFORMANCE METRICS:
  Average Quarter Time: 56.7s
  Records Per Second: 152.3
  Success Rate: 100.0%
```

## 🚨 Troubleshooting

### Common Issues

#### Connection Failures
```bash
# Test connections
./scripts/run-permanent-download.sh --test-connection

# Check database connection
cd apps/report-builder && npx tsx -e "import { testConnection } from './src/lib/database'; testConnection().then(console.log);"

# Check API connection
cd apps/report-builder && npx tsx -e "import { externalApiClient } from './src/lib/external-api-client'; externalApiClient.testConnection().then(console.log);"
```

#### API Rate Limiting
```bash
# Use longer delays between quarters
./scripts/run-permanent-download.sh --delay 5000

# Check API backoff status
cd apps/report-builder && npx tsx -e "import { externalApiClient } from './src/lib/external-api-client'; console.log(externalApiClient.getBackoffStatus());"
```

#### Memory Issues
```bash
# Use smaller chunk sizes
./scripts/run-permanent-download.sh --chunk-size 500

# Monitor system memory during download
watch -n 5 'free -h && ps aux | grep tsx'
```

#### Interrupted Downloads
```bash
# Find resume file
ls /tmp/permanent_download_*.json

# Resume from specific file
./scripts/run-permanent-download.sh --resume /tmp/permanent_download_session_123.json
```

### Error Codes
- **Exit 0**: Success
- **Exit 1**: General failure (check logs)
- **Exit 2**: Connection failure
- **Exit 3**: Configuration error

## 🔄 Resume Functionality

### Automatic Resume State Saving
- Session state saved every 10 quarters
- Includes processed quarters and results
- JSON format for easy inspection

### Manual Resume
```bash
# List available resume files
ls /tmp/permanent_download_*.json

# Resume from specific session
./scripts/run-permanent-download.sh --resume /tmp/permanent_download_session_1727423415789.json
```

### Resume State Format
```json
{
  "sessionId": "perm_download_1727423415789",
  "timestamp": "2025-09-27T10:30:15.789Z",
  "summary": {
    "processedQuarters": 45,
    "successfulQuarters": 42,
    "failedQuarters": 0,
    "skippedQuarters": 3,
    "totalRecords": 123456,
    "results": [...],
    "errors": []
  }
}
```

## 🧪 Testing

### Test Suite
```bash
# Run comprehensive tests
cd apps/report-builder && npx tsx ../../scripts/test-permanent-download.ts
```

### Test Coverage
- Database connection and structure validation
- External API connection and authentication
- Quarterly URL generation logic
- Sample API calls with real data
- Configuration validation
- Known empty period handling

### Manual Testing
```bash
# Test specific year range
./scripts/run-permanent-download.sh --years 2024-2024 --dry-run

# Test with small chunk size
./scripts/run-permanent-download.sh --years 2024-2024 --chunk-size 100
```

## 🎯 Best Practices

### Before Running
1. **Test Connections**: Always run `--test-connection` first
2. **Backup Data**: Ensure existing data is backed up
3. **Check Disk Space**: Verify sufficient storage for historical data
4. **Plan Timing**: Run during off-peak hours (estimated 2-4 hours)

### During Execution
1. **Monitor Progress**: Watch logs for any issues
2. **Check System Resources**: Monitor memory and CPU usage
3. **Network Stability**: Ensure stable internet connection
4. **Avoid Interruption**: Let process complete or use proper shutdown

### After Completion
1. **Verify Data**: Run sample queries to validate data integrity
2. **Create Indexes**: Add database indexes for optimal performance
3. **Archive Scripts**: Remove or archive download scripts
4. **Update Documentation**: Document any customizations made

## 📚 Related Documentation

- **External API Client**: `apps/report-builder/src/lib/external-api-client.ts`
- **Database Module**: `apps/report-builder/src/lib/database.ts`
- **Error Handling**: `apps/report-builder/src/lib/quarterly-error-handler.ts`
- **Migration Schema**: `apps/report-builder/quarterly-migration-schema.sql`

## 🔗 Integration Points

### Existing System Integration
- **Uses**: Existing external API client and database modules
- **Isolated From**: Current sync service and WebSocket systems
- **Compatible With**: Existing table structures and schemas
- **Safe With**: Running alongside normal application operations

### Future Maintenance
- **One-Time Use**: This is designed for initial historical data migration
- **Archive After Use**: Scripts can be archived once migration is complete
- **Incremental Updates**: Use existing sync service for ongoing data updates
- **Schema Changes**: May need updates if database schema changes

## ⚠️ Important Notes

### Critical Warnings
- **Data Volume**: Downloading 18 years of data takes considerable time and resources
- **Network Dependency**: Requires stable internet connection for hours
- **API Impact**: Makes 144 sequential API calls over several hours
- **Database Load**: Inserts millions of records in batches

### Production Considerations
- **Run During Off-Peak**: Schedule during low-traffic periods
- **Monitor Resources**: Watch database and system performance
- **Backup First**: Always backup existing data before clearing tables
- **Test First**: Always test with small year ranges before full download

### Support
- **Documentation**: This README covers all standard use cases
- **Logs**: Check log files for detailed error information
- **Code**: All code is well-commented for maintenance
- **Testing**: Comprehensive test suite for validation

---

**✅ This system is ready for production use with proper testing and monitoring.**