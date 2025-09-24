#!/bin/bash

# Reporter Artsistem - Production Deployment Script for Sync Service
# This script deploys the sync service to production with proper validation and safety checks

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

# Production settings
NODE_ENV="production"
SERVICE_NAME="reporter-sync-service"
SERVICE_USER="${SERVICE_USER:-reporter}"
SERVICE_PORT="${SERVICE_PORT:-3001}"
LOG_DIR="/var/log/$SERVICE_NAME"
PID_FILE="/var/run/$SERVICE_NAME.pid"

echo -e "${BLUE}🚀 Reporter Artsistem Sync Service - Production Deployment${NC}"
echo "================================================================"

# Function to check if running as root
check_root() {
    if [[ $EUID -eq 0 ]]; then
        echo -e "${YELLOW}⚠️  Running as root. Consider using a dedicated service user.${NC}"
    fi
}

# Function to check system requirements
check_system_requirements() {
    echo -e "${BLUE}🔍 Checking system requirements...${NC}"
    
    # Check OS
    if [[ ! -f /etc/os-release ]]; then
        echo -e "${RED}❌ Cannot determine OS version${NC}"
        return 1
    fi
    
    # Check memory
    local mem_total=$(grep MemTotal /proc/meminfo | awk '{print $2}')
    local mem_gb=$((mem_total / 1024 / 1024))
    
    if [[ $mem_gb -lt 2 ]]; then
        echo -e "${YELLOW}⚠️  System has only ${mem_gb}GB RAM. Recommended: 4GB+${NC}"
    fi
    
    echo -e "${GREEN}✅ System requirements check passed${NC}"
    return 0
}

# Function to create service user
create_service_user() {
    if ! id "$SERVICE_USER" &>/dev/null; then
        echo -e "${BLUE}👤 Creating service user: $SERVICE_USER${NC}"
        sudo useradd --system --shell /bin/false --home-dir /opt/$SERVICE_NAME --create-home $SERVICE_USER
        echo -e "${GREEN}✅ Service user created${NC}"
    else
        echo -e "${GREEN}✅ Service user already exists${NC}"
    fi
}

# Function to setup directories
setup_directories() {
    echo -e "${BLUE}📁 Setting up directories...${NC}"
    
    local dirs=(
        "/opt/$SERVICE_NAME"
        "/etc/$SERVICE_NAME"
        "$LOG_DIR"
        "/var/lib/$SERVICE_NAME"
    )
    
    for dir in "${dirs[@]}"; do
        sudo mkdir -p "$dir"
        sudo chown $SERVICE_USER:$SERVICE_USER "$dir"
        sudo chmod 755 "$dir"
    done
    
    echo -e "${GREEN}✅ Directories created${NC}"
}

# Function to copy application files
deploy_application() {
    echo -e "${BLUE}📦 Deploying application files...${NC}"
    
    local app_dir="/opt/$SERVICE_NAME"
    
    # Build the application
    cd "$PROJECT_ROOT"
    npm ci --production
    npm run build
    
    # Copy built application
    sudo cp -r dist/* "$app_dir/"
    sudo cp package.json package-lock.json "$app_dir/"
    sudo cp -r node_modules "$app_dir/"
    
    # Copy service-specific files
    sudo cp -r "$SERVICE_DIR/database" "$app_dir/"
    sudo cp "$SERVICE_DIR"/*.sh "$app_dir/"
    
    # Set ownership
    sudo chown -R $SERVICE_USER:$SERVICE_USER "$app_dir"
    
    echo -e "${GREEN}✅ Application deployed${NC}"
}

# Function to setup environment configuration
setup_environment() {
    echo -e "${BLUE}⚙️  Setting up environment configuration...${NC}"
    
    local env_file="/etc/$SERVICE_NAME/environment"
    
    # Create environment file template
    sudo tee "$env_file" > /dev/null << EOF
# Reporter Artsistem Sync Service Environment Configuration
NODE_ENV=production
PORT=$SERVICE_PORT
LOG_LEVEL=INFO

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=reporter_artsistem
DB_USER=reporter_user
DB_PASSWORD=CHANGE_THIS_PASSWORD

# ERP API Configuration
ERP_API_URL=http://10.12.15.4:8098

# Service Configuration
SERVICE_VERSION=1.0.0
ALLOWED_ORIGINS=http://localhost:3000,https://yourdomain.com

# Optional Configuration
MAX_WORKERS=4
CHUNK_SIZE=1000
SYNC_RETENTION_DAYS=90
EOF

    sudo chown root:$SERVICE_USER "$env_file"
    sudo chmod 640 "$env_file"
    
    echo -e "${YELLOW}⚠️  Please edit $env_file with your actual configuration${NC}"
    echo -e "${GREEN}✅ Environment configuration created${NC}"
}

# Function to setup systemd service
setup_systemd_service() {
    echo -e "${BLUE}🔧 Setting up systemd service...${NC}"
    
    local service_file="/etc/systemd/system/$SERVICE_NAME.service"
    
    sudo tee "$service_file" > /dev/null << EOF
[Unit]
Description=Reporter Artsistem Sync Service
Documentation=https://github.com/reporter-artsistem/sync-service
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=$SERVICE_USER
Group=$SERVICE_USER
WorkingDirectory=/opt/$SERVICE_NAME
ExecStart=/usr/bin/node index.js
EnvironmentFile=/etc/$SERVICE_NAME/environment
Restart=always
RestartSec=10
KillMode=mixed
TimeoutStopSec=30

# Resource limits
LimitNOFILE=65536
LimitNPROC=32768

# Security settings
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$LOG_DIR /var/lib/$SERVICE_NAME

# Logging
StandardOutput=journal
StandardError=journal
SyslogIdentifier=$SERVICE_NAME

[Install]
WantedBy=multi-user.target
EOF

    # Reload systemd and enable service
    sudo systemctl daemon-reload
    sudo systemctl enable "$SERVICE_NAME"
    
    echo -e "${GREEN}✅ Systemd service configured${NC}"
}

# Function to setup log rotation
setup_log_rotation() {
    echo -e "${BLUE}📝 Setting up log rotation...${NC}"
    
    sudo tee "/etc/logrotate.d/$SERVICE_NAME" > /dev/null << EOF
$LOG_DIR/*.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
    create 644 $SERVICE_USER $SERVICE_USER
    postrotate
        systemctl reload $SERVICE_NAME 2>/dev/null || true
    endscript
}
EOF

    echo -e "${GREEN}✅ Log rotation configured${NC}"
}

# Function to setup nginx reverse proxy (optional)
setup_nginx_proxy() {
    if command -v nginx >/dev/null 2>&1; then
        echo -e "${BLUE}🌐 Setting up nginx reverse proxy...${NC}"
        
        sudo tee "/etc/nginx/sites-available/$SERVICE_NAME" > /dev/null << EOF
server {
    listen 80;
    server_name sync.yourdomain.com;  # Change this
    
    location / {
        proxy_pass http://127.0.0.1:$SERVICE_PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }
    
    # Health check endpoint
    location /health {
        proxy_pass http://127.0.0.1:$SERVICE_PORT/health;
        access_log off;
    }
}
EOF

        sudo ln -sf "/etc/nginx/sites-available/$SERVICE_NAME" "/etc/nginx/sites-enabled/"
        sudo nginx -t && sudo systemctl reload nginx
        
        echo -e "${GREEN}✅ Nginx proxy configured${NC}"
        echo -e "${YELLOW}⚠️  Don't forget to update server_name in /etc/nginx/sites-available/$SERVICE_NAME${NC}"
    else
        echo -e "${YELLOW}⚠️  Nginx not installed, skipping proxy setup${NC}"
    fi
}

# Function to setup monitoring (basic)
setup_monitoring() {
    echo -e "${BLUE}📊 Setting up basic monitoring...${NC}"
    
    # Create monitoring script
    sudo tee "/opt/$SERVICE_NAME/monitor.sh" > /dev/null << 'EOF'
#!/bin/bash

# Basic monitoring script for Reporter Sync Service
SERVICE_NAME="reporter-sync-service"
LOG_FILE="/var/log/$SERVICE_NAME/monitor.log"
HEALTH_URL="http://localhost:3001/health"

# Check if service is running
if ! systemctl is-active --quiet "$SERVICE_NAME"; then
    echo "$(date): Service is not running" >> "$LOG_FILE"
    systemctl start "$SERVICE_NAME"
fi

# Check health endpoint
if ! curl -sf "$HEALTH_URL" > /dev/null; then
    echo "$(date): Health check failed" >> "$LOG_FILE"
fi

# Check disk space
DISK_USAGE=$(df /opt/$SERVICE_NAME | awk 'NR==2 {print $5}' | sed 's/%//')
if [[ $DISK_USAGE -gt 80 ]]; then
    echo "$(date): Disk usage high: $DISK_USAGE%" >> "$LOG_FILE"
fi

# Check memory usage
MEM_USAGE=$(free | awk 'NR==2{printf "%.0f", $3*100/$2}')
if [[ $MEM_USAGE -gt 80 ]]; then
    echo "$(date): Memory usage high: $MEM_USAGE%" >> "$LOG_FILE"
fi
EOF

    sudo chmod +x "/opt/$SERVICE_NAME/monitor.sh"
    sudo chown $SERVICE_USER:$SERVICE_USER "/opt/$SERVICE_NAME/monitor.sh"
    
    # Add to crontab
    (sudo crontab -u $SERVICE_USER -l 2>/dev/null; echo "*/5 * * * * /opt/$SERVICE_NAME/monitor.sh") | sudo crontab -u $SERVICE_USER -
    
    echo -e "${GREEN}✅ Basic monitoring configured${NC}"
}

# Function to setup database
setup_database() {
    echo -e "${BLUE}🗄️  Setting up database...${NC}"
    
    if command -v psql >/dev/null 2>&1; then
        echo -e "${YELLOW}💡 Please ensure PostgreSQL is configured and run:${NC}"
        echo "sudo -u postgres psql -d reporter_artsistem -f /opt/$SERVICE_NAME/database/schema.sql"
    else
        echo -e "${YELLOW}⚠️  PostgreSQL not found. Please install and configure manually.${NC}"
    fi
    
    return 0
}

# Function to run deployment tests
run_deployment_tests() {
    echo -e "${BLUE}🧪 Running deployment tests...${NC}"
    
    # Start the service
    sudo systemctl start "$SERVICE_NAME"
    sleep 5
    
    # Check if service is running
    if ! systemctl is-active --quiet "$SERVICE_NAME"; then
        echo -e "${RED}❌ Service failed to start${NC}"
        sudo systemctl status "$SERVICE_NAME"
        return 1
    fi
    
    # Check health endpoint
    if curl -sf "http://localhost:$SERVICE_PORT/health" > /dev/null; then
        echo -e "${GREEN}✅ Health check passed${NC}"
    else
        echo -e "${RED}❌ Health check failed${NC}"
        return 1
    fi
    
    echo -e "${GREEN}✅ Deployment tests passed${NC}"
    return 0
}

# Function to print deployment summary
print_deployment_summary() {
    echo
    echo -e "${GREEN}🎉 Deployment completed successfully!${NC}"
    echo "================================================================"
    echo -e "${BLUE}Service Information:${NC}"
    echo "  Name: $SERVICE_NAME"
    echo "  User: $SERVICE_USER"
    echo "  Port: $SERVICE_PORT"
    echo "  Directory: /opt/$SERVICE_NAME"
    echo "  Logs: $LOG_DIR"
    echo
    echo -e "${BLUE}Management Commands:${NC}"
    echo "  Start:    sudo systemctl start $SERVICE_NAME"
    echo "  Stop:     sudo systemctl stop $SERVICE_NAME"
    echo "  Restart:  sudo systemctl restart $SERVICE_NAME"
    echo "  Status:   sudo systemctl status $SERVICE_NAME"
    echo "  Logs:     sudo journalctl -u $SERVICE_NAME -f"
    echo
    echo -e "${BLUE}URLs:${NC}"
    echo "  API:      http://localhost:$SERVICE_PORT/api"
    echo "  Health:   http://localhost:$SERVICE_PORT/health"
    echo "  Dashboard: http://localhost:$SERVICE_PORT/api/sync/dashboard"
    echo
    echo -e "${YELLOW}Next Steps:${NC}"
    echo "1. Edit /etc/$SERVICE_NAME/environment with your configuration"
    echo "2. Setup PostgreSQL database and run schema"
    echo "3. Configure firewall if needed"
    echo "4. Setup SSL certificate for production"
    echo "5. Configure monitoring alerts"
    echo
}

# Main deployment function
main() {
    echo -e "${BLUE}Starting production deployment...${NC}"
    
    # Pre-deployment checks
    check_root
    check_system_requirements
    
    # Create service user
    create_service_user
    
    # Setup directories
    setup_directories
    
    # Deploy application
    deploy_application
    
    # Setup configuration
    setup_environment
    
    # Setup systemd service
    setup_systemd_service
    
    # Setup log rotation
    setup_log_rotation
    
    # Setup nginx proxy (optional)
    if [[ "${1:-}" == "--with-nginx" ]]; then
        setup_nginx_proxy
    fi
    
    # Setup monitoring
    setup_monitoring
    
    # Setup database
    setup_database
    
    # Run tests
    if run_deployment_tests; then
        print_deployment_summary
    else
        echo -e "${RED}❌ Deployment tests failed${NC}"
        exit 1
    fi
}

# Handle command line arguments
case "${1:-}" in
    --help|-h)
        echo "Reporter Artsistem Sync Service - Production Deployment Script"
        echo
        echo "Usage: $0 [options]"
        echo
        echo "Options:"
        echo "  --help, -h         Show this help message"
        echo "  --with-nginx       Setup nginx reverse proxy"
        echo "  --check-only       Only run system checks"
        echo
        echo "Environment Variables:"
        echo "  SERVICE_USER       Service user name [default: reporter]"
        echo "  SERVICE_PORT       Service port [default: 3001]"
        exit 0
        ;;
    --check-only)
        check_system_requirements
        exit $?
        ;;
    *)
        main "$@"
        ;;
esac