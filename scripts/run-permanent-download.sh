#!/bin/bash

# =============================================================================
# PERMANENT DATA DOWNLOAD - EXECUTION SCRIPT
# Reporter Artsistem - Historical Data Migration Tool
# =============================================================================

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

# Log file
LOG_FILE="/tmp/permanent_download_$(date +%Y%m%d_%H%M%S).log"

# Function to print colored output
print_status() {
    echo -e "${BLUE}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} ✅ $1"
}

print_warning() {
    echo -e "${YELLOW}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} ⚠️ $1"
}

print_error() {
    echo -e "${RED}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} ❌ $1"
}

# Function to show usage
show_usage() {
    cat << EOF
🚀 PERMANENT DATA DOWNLOAD SCRIPT
================================

This script downloads 18 years of historical data (2007-2025 Q1) for the Reporter Artsistem project.

USAGE:
    $0 [OPTIONS]

OPTIONS:
    --help              Show this help message
    --test-connection   Test API and database connections only
    --dry-run          Show what would be downloaded without actual download
    --resume FILE      Resume from previous session state file
    --years START-END  Specify year range (e.g., --years 2020-2023)
    --clear-tables     Clear target tables before starting (DANGEROUS!)
    --no-skip-empty    Don't skip known empty quarters
    --chunk-size N     Set batch processing chunk size (default: 1000)
    --delay MS         Set delay between quarters in milliseconds (default: 2000)

EXAMPLES:
    # Full download with default settings (recommended)
    $0
    
    # Test connections first
    $0 --test-connection
    
    # Download specific year range
    $0 --years 2020-2025
    
    # Resume from previous session
    $0 --resume /tmp/permanent_download_session_123.json
    
    # Clear tables and start fresh (BE CAREFUL!)
    $0 --clear-tables

SAFETY FEATURES:
    ✅ Isolated from existing sync service
    ✅ Transaction safety with rollback on failure
    ✅ Comprehensive error handling and retry logic
    ✅ Progress tracking and resume capability
    ✅ Known empty period detection
    ✅ Rate limiting to respect API

CRITICAL NOTES:
    ⚠️ This will download approximately 18 years of historical data
    ⚠️ Estimated time: 2-4 hours depending on data volume
    ⚠️ Requires stable internet connection
    ⚠️ Uses external API at http://10.12.15.4:8098/api
    ⚠️ Target tables: raw_satislar, raw_alislar

EOF
}

# Function to test connections
test_connections() {
    print_status "Testing system connections..."
    
    cd "$PROJECT_ROOT/apps/report-builder"
    
    # Test database connection
    print_status "Testing database connection..."
    if npx tsx -e "
        import { testConnection } from './src/lib/database';
        testConnection().then(result => {
            console.log('Database test result:', result);
            process.exit(result ? 0 : 1);
        }).catch(err => {
            console.error('Database test failed:', err.message);
            process.exit(1);
        });
    "; then
        print_success "Database connection OK"
    else
        print_error "Database connection FAILED"
        return 1
    fi
    
    # Test API connection
    print_status "Testing external API connection..."
    if npx tsx -e "
        import { externalApiClient } from './src/lib/external-api-client';
        externalApiClient.testConnection().then(result => {
            console.log('API test result:', result);
            process.exit(result ? 0 : 1);
        }).catch(err => {
            console.error('API test failed:', err.message);
            process.exit(1);
        });
    "; then
        print_success "External API connection OK"
    else
        print_error "External API connection FAILED"
        return 1
    fi
    
    print_success "All connection tests passed!"
    return 0
}

# Function to show dry run information
show_dry_run() {
    print_status "DRY RUN - Showing what would be downloaded..."
    
    cd "$PROJECT_ROOT/apps/report-builder"
    
    npx tsx -e "
        import { externalApiClient } from './src/lib/external-api-client';
        
        console.log('📊 DOWNLOAD SIMULATION');
        console.log('='.repeat(50));
        
        const startYear = ${START_YEAR:-2007};
        const endYear = ${END_YEAR:-2025};
        
        console.log(\`📅 Year Range: \${startYear} - \${endYear}\`);
        
        const quarters = externalApiClient.generateQuarterlyUrls(startYear, endYear);
        console.log(\`📋 Total Quarters: \${quarters.length}\`);
        
        const satislarQuarters = quarters.filter(q => q.tableName === 'satislar');
        const alislarQuarters = quarters.filter(q => q.tableName === 'alislar');
        
        console.log(\`📈 Satislar Quarters: \${satislarQuarters.length}\`);
        console.log(\`📉 Alislar Quarters: \${alislarQuarters.length}\`);
        
        console.log('\\n🎯 Sample URLs:');
        quarters.slice(0, 5).forEach(q => {
            console.log(\`  \${q.year}Q\${q.quarter} \${q.tableName}: \${q.url}\`);
        });
        
        if (quarters.length > 5) {
            console.log(\`  ... and \${quarters.length - 5} more URLs\`);
        }
        
        console.log('\\n⏱️ Estimated Time: 2-4 hours');
        console.log('🔄 Processing: Sequential with 2s delays');
        console.log('📦 Chunk Size: ${CHUNK_SIZE:-1000} records per batch');
        console.log('🔁 Max Retries: 3 per quarter');
    "
}

# Function to validate prerequisites
validate_prerequisites() {
    print_status "Validating prerequisites..."
    
    # Check if we're in the right directory
    if [ ! -f "$PROJECT_ROOT/apps/report-builder/package.json" ]; then
        print_error "Not in correct project directory. Please run from project root."
        return 1
    fi
    
    # Check Node.js and npm
    if ! command -v node &> /dev/null; then
        print_error "Node.js not found. Please install Node.js."
        return 1
    fi
    
    if ! command -v npx &> /dev/null; then
        print_error "npx not found. Please install npm/npx."
        return 1
    fi
    
    # Check if typescript/tsx is available
    cd "$PROJECT_ROOT/apps/report-builder"
    if ! npx tsx --version &> /dev/null; then
        print_warning "tsx not found, installing..."
        npm install tsx --save-dev
    fi
    
    print_success "Prerequisites validated"
    return 0
}

# Function to run the permanent download
run_download() {
    print_status "Starting permanent data download..."
    
    cd "$PROJECT_ROOT/apps/report-builder"
    
    # Prepare tsx command with arguments
    local tsx_args="../../scripts/permanent-data-download.ts"
    
    # Add command line arguments
    if [ "$RESUME_FILE" != "" ]; then
        tsx_args="$tsx_args --resume --resume-file=$RESUME_FILE"
    fi
    
    if [ "$CLEAR_TABLES" = "true" ]; then
        tsx_args="$tsx_args --clear-tables"
    fi
    
    if [ "$NO_SKIP_EMPTY" = "true" ]; then
        tsx_args="$tsx_args --no-skip-empty"
    fi
    
    if [ "$YEAR_RANGE" != "" ]; then
        tsx_args="$tsx_args --years=$YEAR_RANGE"
    fi
    
    print_status "Executing: npx tsx $tsx_args"
    print_status "Log file: $LOG_FILE"
    
    # Run the download with logging
    if npx tsx $tsx_args 2>&1 | tee "$LOG_FILE"; then
        print_success "Download completed successfully!"
        print_status "Full log available at: $LOG_FILE"
        return 0
    else
        print_error "Download failed. Check log at: $LOG_FILE"
        return 1
    fi
}

# Parse command line arguments
TEST_CONNECTION_ONLY=false
DRY_RUN=false
CLEAR_TABLES=false
NO_SKIP_EMPTY=false
RESUME_FILE=""
YEAR_RANGE=""
CHUNK_SIZE=""
DELAY=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --help)
            show_usage
            exit 0
            ;;
        --test-connection)
            TEST_CONNECTION_ONLY=true
            shift
            ;;
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --clear-tables)
            CLEAR_TABLES=true
            shift
            ;;
        --no-skip-empty)
            NO_SKIP_EMPTY=true
            shift
            ;;
        --resume)
            RESUME_FILE="$2"
            shift 2
            ;;
        --years)
            YEAR_RANGE="$2"
            shift 2
            ;;
        --chunk-size)
            CHUNK_SIZE="$2"
            shift 2
            ;;
        --delay)
            DELAY="$2"
            shift 2
            ;;
        *)
            print_error "Unknown option: $1"
            show_usage
            exit 1
            ;;
    esac
done

# Main execution
main() {
    echo "🚀 PERMANENT HISTORICAL DATA DOWNLOAD"
    echo "===================================="
    echo ""
    
    # Validate prerequisites
    if ! validate_prerequisites; then
        exit 1
    fi
    
    # Test connections first
    if ! test_connections; then
        print_error "Connection tests failed. Please check your configuration."
        exit 1
    fi
    
    # If only testing connections, exit here
    if [ "$TEST_CONNECTION_ONLY" = "true" ]; then
        print_success "Connection test completed successfully!"
        exit 0
    fi
    
    # Show dry run if requested
    if [ "$DRY_RUN" = "true" ]; then
        show_dry_run
        print_status "Dry run completed. Use without --dry-run to start actual download."
        exit 0
    fi
    
    # Show configuration summary
    print_status "CONFIGURATION SUMMARY:"
    echo "  📂 Project Root: $PROJECT_ROOT"
    echo "  📝 Log File: $LOG_FILE"
    echo "  📅 Year Range: ${YEAR_RANGE:-2007-2025 (auto-detected)}"
    echo "  🧹 Clear Tables: ${CLEAR_TABLES}"
    echo "  ⏭️ Skip Empty Quarters: $( [ "$NO_SKIP_EMPTY" = "true" ] && echo "false" || echo "true" )"
    echo "  📦 Chunk Size: ${CHUNK_SIZE:-1000 (default)}"
    echo "  ⏱️ Quarter Delay: ${DELAY:-2000ms (default)}"
    
    if [ "$RESUME_FILE" != "" ]; then
        echo "  🔄 Resume File: $RESUME_FILE"
    fi
    
    if [ "$CLEAR_TABLES" = "true" ]; then
        print_warning "⚠️ WARNING: This will CLEAR existing data in raw_satislar and raw_alislar tables!"
        print_warning "⚠️ Make sure you have a backup before proceeding!"
        echo ""
        read -p "Are you sure you want to continue? (yes/no): " -r
        if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
            print_status "Operation cancelled by user."
            exit 0
        fi
    fi
    
    echo ""
    print_status "Starting download in 5 seconds... (Ctrl+C to cancel)"
    sleep 5
    
    # Run the download
    if run_download; then
        print_success "🎉 PERMANENT DATA DOWNLOAD COMPLETED SUCCESSFULLY!"
        print_status "Next steps:"
        print_status "  1. Verify data integrity with sample queries"
        print_status "  2. Create database indexes for optimal performance"
        print_status "  3. Set up regular incremental sync for current data"
        exit 0
    else
        print_error "❌ DOWNLOAD FAILED"
        print_status "Check the log file for details: $LOG_FILE"
        print_status "You can resume the download using: $0 --resume <session_file>"
        exit 1
    fi
}

# Trap to handle Ctrl+C gracefully
trap 'print_warning "Download interrupted by user. Session state may be saved for resume."; exit 1' INT

# Run main function
main "$@"