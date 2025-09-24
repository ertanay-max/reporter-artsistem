#!/bin/bash

# Reporter Artsistem - Sync Service Startup Script
# This script sets up and starts the sync service with proper environment configuration

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_DIR="$SCRIPT_DIR"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

# Default values
NODE_ENV="${NODE_ENV:-development}"
PORT="${PORT:-3001}"
LOG_LEVEL="${LOG_LEVEL:-INFO}"

echo -e "${BLUE}🚀 Reporter Artsistem Sync Service Startup${NC}"
echo "=========================================="

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Function to check if port is available
check_port() {
    local port=$1
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null ; then
        return 1
    else
        return 0
    fi
}

# Function to validate environment variables
validate_env() {
    local missing_vars=()
    
    # Required environment variables
    required_vars=(
        "DB_HOST"
        "DB_NAME" 
        "DB_USER"
        "DB_PASSWORD"
        "ERP_API_URL"
    )
    
    for var in "${required_vars[@]}"; do
        if [[ -z "${!var}" ]]; then
            missing_vars+=("$var")
        fi
    done
    
    if [[ ${#missing_vars[@]} -gt 0 ]]; then
        echo -e "${RED}❌ Missing required environment variables:${NC}"
        printf '%s\n' "${missing_vars[@]}"
        echo
        echo -e "${YELLOW}💡 Please set these variables in your .env file or environment${NC}"
        echo "Example .env file:"
        echo "DB_HOST=localhost"
        echo "DB_NAME=reporter_artsistem"
        echo "DB_USER=postgres"
        echo "DB_PASSWORD=your_password"
        echo "ERP_API_URL=http://10.12.15.4:8098"
        return 1
    fi
    
    return 0
}

# Function to check dependencies
check_dependencies() {
    echo -e "${BLUE}🔍 Checking dependencies...${NC}"
    
    # Check Node.js
    if ! command_exists node; then
        echo -e "${RED}❌ Node.js is not installed${NC}"
        return 1
    fi
    
    local node_version=$(node --version | cut -d'v' -f2)
    local required_version="18.0.0"
    
    if ! printf '%s\n%s\n' "$required_version" "$node_version" | sort -V -C; then
        echo -e "${RED}❌ Node.js version $node_version is too old. Required: $required_version+${NC}"
        return 1
    fi
    
    echo -e "${GREEN}✅ Node.js $node_version${NC}"
    
    # Check npm
    if ! command_exists npm; then
        echo -e "${RED}❌ npm is not installed${NC}"
        return 1
    fi
    
    echo -e "${GREEN}✅ npm $(npm --version)${NC}"
    
    # Check TypeScript
    if ! command_exists tsc && ! npm list typescript >/dev/null 2>&1; then
        echo -e "${YELLOW}⚠️  TypeScript not found, installing...${NC}"
        npm install -g typescript
    fi
    
    echo -e "${GREEN}✅ TypeScript available${NC}"
    
    return 0
}

# Function to check database connection
check_database() {
    echo -e "${BLUE}🗄️  Checking database connection...${NC}"
    
    if ! command_exists psql; then
        echo -e "${YELLOW}⚠️  psql not found, skipping database check${NC}"
        return 0
    fi
    
    # Test database connection
    if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -c "SELECT 1;" >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Database connection successful${NC}"
        return 0
    else
        echo -e "${RED}❌ Database connection failed${NC}"
        echo -e "${YELLOW}💡 Please check your database configuration${NC}"
        return 1
    fi
}

# Function to install dependencies
install_dependencies() {
    echo -e "${BLUE}📦 Installing dependencies...${NC}"
    
    cd "$PROJECT_ROOT"
    
    if [[ ! -f "package.json" ]]; then
        echo -e "${RED}❌ package.json not found in $PROJECT_ROOT${NC}"
        return 1
    fi
    
    # Install dependencies
    npm install
    
    echo -e "${GREEN}✅ Dependencies installed${NC}"
    return 0
}

# Function to build the project
build_project() {
    echo -e "${BLUE}🔨 Building project...${NC}"
    
    cd "$PROJECT_ROOT"
    
    # Clean previous build
    if [[ -d "dist" ]]; then
        rm -rf dist
    fi
    
    # Build TypeScript
    npm run build
    
    if [[ $? -eq 0 ]]; then
        echo -e "${GREEN}✅ Build successful${NC}"
        return 0
    else
        echo -e "${RED}❌ Build failed${NC}"
        return 1
    fi
}

# Function to setup database schema
setup_database() {
    echo -e "${BLUE}🗄️  Setting up database schema...${NC}"
    
    if ! command_exists psql; then
        echo -e "${YELLOW}⚠️  psql not found, skipping schema setup${NC}"
        echo -e "${YELLOW}💡 Please run the schema manually:${NC}"
        echo "psql -U $DB_USER -d $DB_NAME -f $SERVICE_DIR/database/schema.sql"
        return 0
    fi
    
    # Run schema setup
    if PGPASSWORD="$DB_PASSWORD" psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -f "$SERVICE_DIR/database/schema.sql" >/dev/null 2>&1; then
        echo -e "${GREEN}✅ Database schema setup complete${NC}"
        return 0
    else
        echo -e "${YELLOW}⚠️  Schema setup failed or already exists${NC}"
        return 0
    fi
}

# Function to start the service
start_service() {
    echo -e "${BLUE}🚀 Starting sync service...${NC}"
    
    # Check if port is available
    if ! check_port "$PORT"; then
        echo -e "${RED}❌ Port $PORT is already in use${NC}"
        echo -e "${YELLOW}💡 Please use a different port or stop the conflicting service${NC}"
        return 1
    fi
    
    cd "$SERVICE_DIR"
    
    # Export environment variables
    export NODE_ENV="$NODE_ENV"
    export PORT="$PORT"
    export LOG_LEVEL="$LOG_LEVEL"
    
    echo -e "${GREEN}🌟 Starting Reporter Artsistem Sync Service...${NC}"
    echo "Environment: $NODE_ENV"
    echo "Port: $PORT"
    echo "Log Level: $LOG_LEVEL"
    echo "Database: $DB_HOST:$DB_PORT/$DB_NAME"
    echo "ERP API: $ERP_API_URL"
    echo
    echo -e "${YELLOW}📡 Service will be available at: http://localhost:$PORT${NC}"
    echo -e "${YELLOW}📊 Dashboard: http://localhost:$PORT/api/sync/dashboard${NC}"
    echo -e "${YELLOW}🏥 Health Check: http://localhost:$PORT/health${NC}"
    echo
    echo -e "${BLUE}Press Ctrl+C to stop the service${NC}"
    echo "=========================================="
    
    # Start the service
    if [[ "$NODE_ENV" == "development" ]]; then
        exec npm run dev
    else
        exec npm start
    fi
}

# Main execution
main() {
    echo -e "${BLUE}Environment: $NODE_ENV${NC}"
    echo -e "${BLUE}Service Directory: $SERVICE_DIR${NC}"
    echo -e "${BLUE}Project Root: $PROJECT_ROOT${NC}"
    echo
    
    # Load environment file if it exists
    if [[ -f "$PROJECT_ROOT/.env" ]]; then
        echo -e "${GREEN}📄 Loading .env file...${NC}"
        set -a  # Automatically export all variables
        source "$PROJECT_ROOT/.env"
        set +a
    elif [[ -f "$SERVICE_DIR/.env" ]]; then
        echo -e "${GREEN}📄 Loading service .env file...${NC}"
        set -a
        source "$SERVICE_DIR/.env"
        set +a
    else
        echo -e "${YELLOW}⚠️  No .env file found${NC}"
    fi
    
    # Validate environment
    if ! validate_env; then
        exit 1
    fi
    
    # Check dependencies
    if ! check_dependencies; then
        exit 1
    fi
    
    # Install dependencies if needed
    if [[ ! -d "$PROJECT_ROOT/node_modules" ]] || [[ "$1" == "--install" ]]; then
        if ! install_dependencies; then
            exit 1
        fi
    fi
    
    # Build project if needed
    if [[ ! -d "$PROJECT_ROOT/dist" ]] || [[ "$1" == "--build" ]] || [[ "$NODE_ENV" == "production" ]]; then
        if ! build_project; then
            exit 1
        fi
    fi
    
    # Check database
    if ! check_database; then
        echo -e "${YELLOW}⚠️  Database check failed, but continuing...${NC}"
    fi
    
    # Setup database schema if needed
    if [[ "$1" == "--setup-db" ]]; then
        setup_database
    fi
    
    # Start the service
    start_service
}

# Handle command line arguments
case "${1:-}" in
    --help|-h)
        echo "Reporter Artsistem Sync Service Startup Script"
        echo
        echo "Usage: $0 [options]"
        echo
        echo "Options:"
        echo "  --help, -h         Show this help message"
        echo "  --install          Force install dependencies"
        echo "  --build            Force build project"
        echo "  --setup-db         Setup database schema"
        echo "  --check            Check dependencies and configuration only"
        echo
        echo "Environment Variables:"
        echo "  NODE_ENV           Environment (development|production) [default: development]"
        echo "  PORT               Service port [default: 3001]"
        echo "  LOG_LEVEL          Log level (DEBUG|INFO|WARN|ERROR) [default: INFO]"
        echo
        echo "Required Environment Variables:"
        echo "  DB_HOST            Database host"
        echo "  DB_NAME            Database name"
        echo "  DB_USER            Database user"
        echo "  DB_PASSWORD        Database password"
        echo "  ERP_API_URL        ERP API base URL"
        exit 0
        ;;
    --check)
        validate_env && check_dependencies && check_database
        exit $?
        ;;
    *)
        main "$@"
        ;;
esac