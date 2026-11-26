# BIG LOOK AI Business Assistant Guide

## Overview
**Assistant Name:** BIG LOOK AI BUSINESS ASSISTANT  
**Role:** Real-Time Enterprise Intelligence & Operational Planning  
**Execution Mode:** Structured Read-Only Tool Execution Engine with Human-in-the-Loop Safeguards  

---

## Core Capabilities

1. **Financial Intelligence:**
   - Real-time today's sales, monthly revenue, all-time gross totals.
   - Average order value and line profitability based on recorded costs.
2. **Inventory Optimization & Alerts:**
   - Identifies raw materials below minimum reorder thresholds.
   - Monitors finished goods buffer stocks across warehouses.
3. **Credit & Receivables Audit:**
   - Detects dealers with overdue or unpaid invoices.
4. **Island-Wide Geographic Distribution:**
   - Aggregates sales volume across Sri Lanka's 25 administrative districts.
5. **Predictive Factory Scheduling:**
   - Correlates sales velocity with available stock to recommend next week's factory work order quantities.
   - Recommends raw material procurement orders for depleted batches.

---

## Tool Execution Architecture

```mermaid
flowchart LR
    UserQuery["User Natural Language Query"] --> Intent["Intent Classification & Permission Verification"]
    Intent --> ToolRegistry["Authorized Business Tool Registry"]
    ToolRegistry --> DB_Read["Read-Only DB Aggregation (SQLAlchemy)"]
    DB_Read --> Audit["AIToolLog Recording (Time, Args, Result)"]
    Audit --> Formatter["Markdown Enterprise Synthesis"]
    Formatter --> UserResponse["Structured BI Report Displayed in UI"]
```

---

## Security Safeguards
- **Zero Arbitrary SQL:** The AI engine never constructs or executes arbitrary SQL queries.
- **Strict Read-Only:** All tools are read-only by default. Consequential updates (such as approving dealers or scheduling work orders) require explicit human confirmation in the Operations Console.
- **Auditable Tool Logs:** Every tool execution records execution duration and payload in `ai_tool_logs`.
- **Offline / Missing API Key Resilience:** If external LLM API keys are unset, the system defaults to the deterministic Structured BI Engine without crashing.
