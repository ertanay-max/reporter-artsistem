# 🚀 NEW SESSION GUIDE - REPORTER ARTSISTEM

## 📋 Quick Start for New Claude Code Sessions

### **Option 1: Full Automated Startup**
```bash
npm run session:start
```
**This will:**
- ✅ Start PostgreSQL database
- ✅ Start Express.js backend server (port 3000)
- ✅ Start API sync service (port 3001)
- ✅ Start agent coordination system
- ✅ Setup logging and monitoring
- ✅ Display service status and next steps

---

### **Option 2: Manual Agent Activation**
```bash
npm run session:activate-agents
```
**This will:**
- 📋 Display step-by-step agent activation commands
- 🤖 Guide you through each specialized agent
- 📊 Show current project context
- 🎯 Provide next action recommendations

---

## 🎯 Essential Commands for New Sessions

### **Service Management:**
```bash
npm run session:start        # Start all services
npm run session:stop         # Stop all services  
npm run session:status       # Check service status
```

### **Agent Activation (Copy to Claude):**
```
memory agentı çalıştır
backend agentını chunked sync için kullan
database agentını optimize et
frontend agentını aktive et
```

### **Development:**
```bash
npm run dev:backend          # Restart backend only
npm run db:test              # Test database connection
npm run sync:test            # Test sync service status
```

### **Monitoring:**
```bash
npm run logs:backend         # Watch backend logs
npm run logs:sync            # Watch sync service logs
npm run logs:agents          # Watch agent logs
```

---

## 📊 Current Project Status

### **✅ Completed (Phase 1):**
- Express.js TypeScript backend server
- PostgreSQL database schema (5 raw tables: stoklar, cariler, alislar, satislar, envanter)
- ERP API integration (5 endpoints)
- Database connection pooling & environment setup
- Agent coordination system foundation
- Project structure optimizer
- Memory context manager with session handoff

### **🔄 In Progress (Phase 2):**
- API sync service with chunked processing for large datasets
- Turkish business logic implementation (KDV, VKN validation)
- Agent system full activation and coordination

### **⏳ Next Priorities:**
1. Complete chunked sync service testing with real ERP data
2. Activate all specialized agents for coordinated development
3. Implement frontend data visualization components
4. Add comprehensive Turkish business validation
5. Setup monitoring dashboard for system health

---

## 🇹🇷 Turkish Business Features Ready

### **Multi-Currency Support:**
- USD/TL/EUR with automatic conversion
- Proper decimal handling for Turkish formatting
- Real-time exchange rate integration

### **Tax & Compliance:**
- KDV calculation engine (20%, 18%, 8%, 1% rates)
- VKN (Vergi Kimlik Numarası) validation
- TCKN (TC Kimlik Numarası) validation
- Turkish invoice numbering standards

### **Localization:**
- Turkish date formatting (DD.MM.YYYY)
- Turkish number formatting (#.###,##)
- Turkish business terminology
- Europe/Istanbul timezone support

---

## 🤖 Agent System Architecture

### **Core Agents (Active):**
- **Memory Context Manager** - Project state and session continuity
- **Backend API Specialist** - API development and business logic
- **Database Schema Specialist** - Database optimization and Turkish data handling
- **Project Structure Optimizer** - File organization and chunking
- **Enhanced Project Planner** - Task coordination and timeline management

### **Specialized Agents (Ready for Activation):**
- **Frontend React Specialist** - UI development with shadcn/ui
- **Error Tracker Optimizer** - Error handling and performance optimization
- **Design Validation Enforcer** - TweakCN Twitter theme compliance
- **General Purpose Agent** - Complex multi-step tasks

---

## 🔧 Technical Architecture

### **Backend Services:**
- **Express.js Server** (Port 3000) - Main API server
- **Sync Service** (Port 3001) - Chunked ERP data processing
- **PostgreSQL Database** - Turkish business data storage
- **Agent System** - AI coordination and task management

### **ERP Integration:**
- **External ERP System:** http://10.12.15.4:8098
- **5 Data Endpoints:** stoklar, cariler, satislar, alislar, envanter
- **Chunked Processing:** 1000 records per chunk for large datasets
- **Error Recovery:** Automatic retry with exponential backoff

### **Data Flow:**
```
ERP System → Sync Service → PostgreSQL → Backend API → Frontend UI
     ↓              ↓           ↓            ↓          ↓
   Agent      Agent       Agent       Agent      Agent
 Monitoring Chunking   Validation   Business   Design
```

---

## 🚨 Important Notes for New Sessions

### **Database Schema:**
- **5 RAW tables** matching exact API field names
- **Currency strategy:** USD fields always USD, doviz fields in original currency
- **Turkish character support** with proper UTF-8 encoding
- **Indexes optimized** for frequent Turkish business queries

### **Agent Usage:**
- **Always start with memory agent** for project context
- **Use specific agents** for specialized tasks
- **Route errors to error tracker agent** for intelligent handling
- **Coordinate complex tasks** through planner agent

### **Development Workflow:**
1. Start session with `npm run session:start`
2. Activate memory agent: `memory agentı çalıştır`
3. Continue with chunked sync development
4. Test with real ERP data in small batches
5. Monitor through `npm run session:status`

---

## 📞 Quick Reference

### **Most Used Commands:**
```bash
# Start everything
npm run session:start

# Check what's running  
npm run session:status

# Stop everything
npm run session:stop

# Watch logs
npm run logs:backend
```

### **Agent Commands for Claude:**
```
memory agentı çalıştır
backend agentını kullan
database agentını çalıştır
error agentına yönlendir
tüm agentları koordine et
```

### **Emergency Recovery:**
```bash
npm run session:stop     # Stop everything
pkill -f node           # Kill all Node processes  
npm run session:start   # Restart everything
```

---

## 🎯 Ready for Development!

The Reporter Artsistem project is now fully prepared for new Claude Code sessions with:
- ✅ **Automated service startup**
- ✅ **Comprehensive agent system**
- ✅ **Turkish business logic**
- ✅ **Chunked data processing**
- ✅ **Complete monitoring**

**Start your session with:** `npm run session:start` 🚀