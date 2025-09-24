# 🤖 Claude Code Instructions for Reporter Artsistem

## 🎯 Project Context
**Reporter Artsistem** - Turkish Business Reporting System with Agent-First Architecture
- **Location**: `/home/ertanay/De-Sync1`
- **Main Goal**: 11 AI agents working together for business intelligence
- **Current Phase**: Memory Agent integration with Planner Agent

## 🚀 Quick Start for New Session

```bash
# Run this command to get instant project context
./NEXT_SESSION_STARTUP.sh
```

## 📋 Current Session State

### ✅ COMPLETED
- Agent system infrastructure (BaseAgent, AgentOrchestrator)
- Planner Agent with full project management capabilities
- Agent communication protocol design
- Complete architecture documentation
- TweakCN Twitter theme integration

### 🔄 IN PROGRESS  
- Memory Agent integration with Planner Agent
- Session continuity system

### ⏳ NEXT PRIORITIES
1. **Complete Memory Agent** - feeds context to Planner
2. **Initialize 10 specialized agents** - full agent ecosystem
3. **Agent testing framework** - ensure reliability
4. **Turkish Business Specialist** - domain expertise
5. **Coordination dashboard** - agent monitoring

## 🤖 Agent System Architecture

```
PLANNER AGENT (Master) ← MEMORY AGENT (Context Provider)
    ↓
10 Specialized Agents:
- Database Guardian
- Backend Specialist  
- Frontend Specialist
- Shadcn/UI Controller
- Turkish Business Specialist
- Session Tracker
- File Optimizer
- Error Tracker
- Prompt Enhancer
```

## 📂 Key File Locations

```bash
# Core agent system
agents/agent-system.ts
agents/planner-agent/planner-agent.ts

# Documentation  
AGENT_ARCHITECTURE_SCHEMA.md
AGENT_MOVEMENT_PATTERNS.md
SESSION_HANDOFF_SYSTEM.md

# Frontend app
apps/report-builder/src/app/page.tsx (Twitter theme)
apps/report-builder/src/app/globals.css (TweakCN)
```

## 💡 User Requirements Summary

- **Name**: De-Sync1 / Reporter Artsistem  
- **Focus**: Turkish business reporting with AI agents
- **Technology**: Next.js + TweakCN Twitter theme + Shadcn/UI
- **Architecture**: Agent-First with Memory→Planner information flow
- **Language**: Turkish business logic + English tech implementation

## 🎯 Important Instructions for Claude

1. **ALWAYS use TodoWrite** to track progress
2. **Read architecture docs** before implementing new agents
3. **Follow TweakCN Twitter theme** for UI consistency
4. **Integrate with Planner Agent** for all new agent implementations
5. **Use Turkish business terminology** for domain-specific features
6. **Test agent communication** before marking tasks complete

## 🔧 Development Commands

```bash
# Install dependencies
cd apps/report-builder && npm install

# Run development server
cd apps/report-builder && npm run dev

# Run agent system (when implemented)
npm run agents:start
```

## 📊 Success Criteria

- [ ] Memory Agent fully integrated with Planner
- [ ] All 10 specialized agents initialized and responsive
- [ ] Agent testing framework operational
- [ ] Turkish business logic implemented
- [ ] Real-time agent coordination working
- [ ] Session continuity between Claude sessions

## 🚨 Critical Notes

- **User insisted on exact tech stack** - don't suggest alternatives
- **TweakCN Twitter theme is mandatory** - maintain OKLCH color consistency  
- **Agent-First approach** - everything goes through agent system
- **Memory Agent → Planner Agent** - this flow is essential
- **Turkish business focus** - not generic reporting tool

## 🔴 CRITICAL DATA CONSTRAINT - PERMANENT MEMORY

**DATE: 2025-09-22**
**SEVERITY: MAXIMUM**
**SOURCE: Direct user instruction**

### ⛔ MOCK DATA PROHIBITION

**Turkish Instruction**: "mock data hiç bir şart altında ana tablolara kayıt edilmeyecek"
**English**: "Mock data will NOT be saved to main tables under ANY circumstances"

### 📊 DATABASE TABLES - DATA SOURCE REQUIREMENTS

**RAW TABLES (Real API Data ONLY):**
- `raw_cariler` - ONLY from external API
- `raw_stoklar` - ONLY from external API  
- `raw_envanter` - ONLY from external API
- `raw_satislar` - ONLY from external API
- `raw_alislar` - ONLY from external API

**EXTERNAL API SOURCE:**
- Base URL: `http://10.12.15.4:8098`
- Authentication: `apiuser_local:x6TZluUgNl3zlMyt`
- Data Type: Real production data only

### ✅ CURRENT DATA STATUS (as of 2025-09-22)

- **CARILER**: 36,871 real records downloaded from API
- **STOKLAR**: 5,311 real records downloaded from API
- **ENVANTER**: 2,196 real records downloaded from API
- **SATISLAR**: Currently downloading from API
- **ALISLAR**: Currently downloading from API

### 🚫 PROHIBITED ACTIONS

1. **NEVER** insert mock/test/sample data into raw_ tables
2. **NEVER** generate fake data for main tables
3. **NEVER** use placeholder data in production tables
4. **NEVER** bypass API for data insertion
5. **NEVER** create seed data for raw_ tables

### ✅ ALLOWED ACTIONS

1. **ONLY** insert data from authenticated API endpoints
2. **CAN** create test tables separately (e.g., test_cariler)
3. **CAN** use mock data in development/test environments
4. **CAN** simulate data in memory for UI development
5. **MUST** validate all data comes from API before insertion

### 🔒 ENFORCEMENT

- All agents MUST respect this constraint
- Database Guardian Agent MUST enforce this rule
- Any data insertion MUST verify source is external API
- Session handoffs MUST include this constraint reminder

---

**Next Claude session should immediately run `./NEXT_SESSION_STARTUP.sh` and continue with Memory Agent integration.** 🤖✨