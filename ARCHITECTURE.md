# WeLe EdTech — WhatsApp Automation System Architecture

## System Overview

A production-grade WhatsApp automation platform for WeLe EdTech that combines
AI-driven sales counseling, CRM management, automated scheduling, and campaign
broadcasting — all integrated via WhatsApp Cloud API.

```
                   ┌─────────────────────────┐
                   │    WhatsApp Users        │
                   │  📱 Students/Profs/etc   │
                   └──────────┬──────────────┘
                              │
                              ▼
                   ┌─────────────────────────┐
                   │  WhatsApp Cloud API      │
                   │  (Meta Graph API v22.0)  │
                   └──────────┬──────────────┘
                              │
                    ┌─────────▼─────────┐
                    │    WEBHOOK         │
                    │  POST /webhook     │
                    │  GET  /webhook     │
                    └─────────┬─────────┘
                              │
              ┌───────────────▼───────────────┐
              │   CONVERSATION ORCHESTRATOR    │
              │  (Intent Detection + Routing)  │
              └───┬───────┬───────┬───────┬───┘
                  │       │       │       │
          ┌───────▼──┐ ┌──▼──────┐│  ┌────▼─────┐
          │ Sales AI │ │ RAG AI  ││  │Human     │
          │(NVIDIA   │ │(Milvus) ││  │Agent     │
          │ Kimi-K2) │ │         ││  │Escalation│
          └───────┬──┘ └──┬──────┘│  └────┬─────┘
                  │       │       │       │
                  └───────┴───┬───┘       │
                              │           │
              ┌───────────────▼───────────────┐
              │        CRM ENGINE             │
              │  (Lead Scoring + Segmentation)│
              └───────────────┬───────────────┘
                              │
              ┌───────────────▼───────────────┐
              │   SCHEDULER + CAMPAIGN        │
              │  (Reminders + Broadcasts)     │
              └───────────────┬───────────────┘
                              │
                   ┌──────────▼──────────┐
                   │  WhatsApp Cloud API  │
                   │  (Outbound Messages) │
                   └─────────────────────┘
```

---

## Module Architecture

### MODULE 1: Conversation Orchestrator (`orchestrator.js`)
- **Receives** all inbound WhatsApp messages via webhook
- **Detects intent** using LLM (13 intent categories)
- **Routes** to appropriate handler:
  - `sales_ai` → LLM Sales Counselor  
  - `rag_ai` → Milvus Knowledge Base + LLM  
  - `faq_engine` → Static FAQ responses  
  - `human_agent` → Escalation to human  
- **Manages** conversation sessions (auto-expire 24h)
- **Updates** CRM after every interaction

### MODULE 2: CRM Engine (`crm.engine.js`)
- Auto-creates leads on first interaction
- Updates lead data from AI-detected information
- Dynamic lead scoring (0-100):
  - +25 for enrollment intent
  - +20 for batch inquiry
  - +15 for fee inquiry
  - +5 for course inquiry
  - -10 for complaints
- Auto-tagging: cold (<40) | warm (40-70) | hot (>70)
- Auto-segmentation: student | fresher | working_professional | career_switcher | educator
- Funnel tracking: awareness → interest → consideration → decision → enrolled

### MODULE 3: Scheduler Engine (`scheduler.engine.js`)
- **Masterclass reminders**: T-48h, T-24h, T-5h, T-1h, LIVE
- **Payment reminders**: T-48h, T-24h
- **Follow-up automation**: Hot leads get auto-follow-up
- **Sales funnel nurturing** (Day 0→8):
  - Day 0: Welcome message
  - Day 2: Career roadmap
  - Day 4: Free masterclass invite
  - Day 6: Special offer
  - Day 8: Final reminder
- **Daily admin summary** at 9 AM IST
- Cron-based with retry logic (max 3 retries)

### MODULE 4: Campaign Engine (`campaign.engine.js`)
- Segment users: students, working_professionals, inactive, past_masterclass, hot/warm/cold
- Send approved WhatsApp marketing templates
- Rate-limited sending (1 msg/sec)
- Track: total, delivered, read, replied, failed
- Schedule campaigns for future execution

### MODULE 5: Sales AI (`llm.service.js`)
- Powered by NVIDIA API (Kimi K2.5 model)
- Comprehensive sales counselor system prompt
- Structured JSON output with:
  - Reply text
  - Intent classification
  - Sentiment analysis
  - Detected lead information
  - Suggested actions
  - Lead score adjustments
- Fallback responses for API failures

### MODULE 6: RAG AI (`rag.service.js`)
- Connects to Milvus at `ai.wele.in:19530`
- Collection: `wele_documents_openai`
- NVIDIA embedding model for query vectorization
- Top-5 semantic search for course/curriculum queries
- Injects context into LLM for accurate answers

### MODULE 7: Human Handoff
- Triggers: "agent", "human", complaints, negative sentiment
- Notifies admin via WhatsApp
- Marks conversation as escalated
- Tracks escalation analytics

---

## Database Schema (MongoDB)

### `leads` collection
```json
{
  "phone_number": "919043104868",
  "name": "John",
  "qualification": "ug",
  "experience_years": 3,
  "current_role": "Software Developer",
  "career_goal": "Data Scientist",
  "interested_course": "Data Science",
  "lead_score": 75,
  "lead_tag": "hot",
  "intent_level": "hot",
  "segment": "working_professional",
  "funnel_stage": "decision",
  "follow_up_date": "2026-02-25T10:00:00Z",
  "objections": [{ "type": "cost", "resolved": false }],
  "tags": ["masterclass_attended"],
  "source": "organic"
}
```

### `conversations` collection
```json
{
  "phone_number": "919043104868",
  "session_id": "uuid",
  "messages": [
    { "role": "user", "content": "Tell me about data science", "timestamp": "..." },
    { "role": "assistant", "content": "Great choice!...", "timestamp": "..." }
  ],
  "routed_to": "sales_ai",
  "status": "active",
  "detected_intents": ["course_inquiry", "fee_inquiry"],
  "sentiment": "positive"
}
```

### `scheduled_events` collection
```json
{
  "type": "masterclass_reminder",
  "phone_number": "919043104868",
  "message_text": "Your masterclass starts in 1 hour!",
  "scheduled_at": "2026-02-25T09:00:00Z",
  "status": "pending",
  "reminder_stage": "T-1h"
}
```

### `campaigns` collection
```json
{
  "name": "March Enrollment Drive",
  "template_name": "march_enrollment",
  "segment": "warm_leads",
  "status": "scheduled",
  "total_recipients": 500,
  "delivered": 480,
  "read": 320,
  "failed": 20
}
```

---

## Event-Driven Scheduling Model

```
┌─────────────┐     ┌──────────────┐     ┌───────────────┐
│ Cron Jobs   │────▶│ Event Queue  │────▶│ Event Executor│
│ (node-cron) │     │ (MongoDB)    │     │               │
└─────────────┘     └──────────────┘     └───────┬───────┘
                                                  │
                    ┌──────────────┐               │
                    │ Retry Logic  │◀──────────────┘
                    │ (max 3x)     │        (on failure)
                    └──────────────┘
```

- **Every minute**: Process pending scheduled events
- **Every 15 min**: Process follow-ups from CRM
- **Every hour**: Process sales funnel nurturing
- **Daily 9 AM**: Send admin summary

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/webhook` | WhatsApp webhook verification |
| POST | `/webhook` | Incoming message handler |
| GET | `/api/health` | Health check |
| GET | `/api/dashboard` | Dashboard statistics |
| GET | `/api/leads` | List leads (paginated) |
| GET | `/api/leads/:phone` | Lead details + conversations |
| PUT | `/api/leads/:phone` | Update lead |
| GET | `/api/leads/hot/all` | All hot leads |
| GET | `/api/campaigns` | List campaigns |
| POST | `/api/campaigns` | Create campaign |
| POST | `/api/campaigns/:id/execute` | Execute campaign |
| POST | `/api/campaigns/:id/schedule` | Schedule campaign |
| GET | `/api/campaigns/:id/analytics` | Campaign analytics |
| POST | `/api/scheduler/masterclass` | Schedule masterclass reminders |
| POST | `/api/scheduler/follow-up` | Schedule follow-up |
| POST | `/api/send-message` | Send direct message |
| GET | `/api/analytics/summary` | Analytics summary |

---

## Deployment Strategy (Azure VM)

### Recommended VM Configuration
- **VM Size**: Standard B2ms (2 vCPU, 8 GB RAM)
- **OS**: Ubuntu 22.04 LTS
- **Storage**: 64 GB SSD

### Services Stack
1. **Node.js 20 LTS** — Application runtime
2. **MongoDB 7** — Primary database
3. **Nginx** — Reverse proxy + SSL termination
4. **PM2** — Process manager
5. **Let's Encrypt** — SSL certificates

### Deployment Steps
```bash
# 1. Install dependencies
sudo apt update && sudo apt install -y nodejs npm nginx mongodb-org

# 2. Clone and install
git clone <repo> /opt/wele-whatsapp
cd /opt/wele-whatsapp && npm install

# 3. Configure environment
cp .env.example .env
nano .env  # Set production values

# 4. Start with PM2
npm install -g pm2
pm2 start src/server.js --name wele-whatsapp
pm2 save && pm2 startup

# 5. Nginx config
# proxy_pass http://localhost:3000;
```

---

## Scalability Plan (10K Users)

### Phase 1: Single VM (0-2K users)
- Current architecture
- MongoDB on same VM
- Sufficient for early growth

### Phase 2: Separated Services (2K-5K users)
- Dedicated MongoDB instance (Azure Cosmos DB)
- Redis for session caching
- Bull queue for message processing

### Phase 3: Horizontal Scaling (5K-10K users)
- Load balancer (Azure LB)
- 2-3 application nodes
- MongoDB replica set
- Redis cluster
- Separate worker nodes for scheduled jobs

### Phase 4: Enterprise (10K+ users)
- Kubernetes (AKS)
- Auto-scaling pods
- Azure Service Bus for messaging
- Dedicated Milvus cluster
- CDN for static assets

---

## Security Model

1. **API Authentication**: JWT tokens for admin API
2. **Webhook Verification**: WhatsApp verify token
3. **Rate Limiting**: Per-IP and per-phone limiting
4. **Data Encryption**: MongoDB at-rest encryption
5. **SSL/TLS**: All communications over HTTPS
6. **Token Security**: Environment variables, never in code
7. **Input Validation**: Sanitize all webhook payloads
8. **CORS**: Restricted origins in production
9. **Helmet.js**: Security headers
10. **Logging**: Audit trail for all interactions

---

## File Structure

```
WhatsApp API/
├── .env                          # Environment variables
├── .gitignore
├── package.json
├── ARCHITECTURE.md               # This file
├── public/
│   └── dashboard.html            # Admin dashboard UI
├── logs/
│   ├── error.log
│   └── combined.log
└── src/
    ├── server.js                 # Main entry point
    ├── config/
    │   └── index.js              # Configuration
    ├── database/
    │   └── connection.js         # MongoDB connection
    ├── models/
    │   ├── Lead.js               # CRM lead model
    │   ├── Conversation.js       # Chat session model
    │   ├── Campaign.js           # Campaign model
    │   ├── ScheduledEvent.js     # Scheduler model
    │   └── AnalyticsEvent.js     # Analytics model
    ├── services/
    │   ├── whatsapp.service.js   # WhatsApp Cloud API
    │   ├── llm.service.js        # NVIDIA LLM (Sales AI)
    │   ├── rag.service.js        # Milvus RAG
    │   ├── crm.engine.js         # CRM Engine
    │   ├── scheduler.engine.js   # Scheduler Engine
    │   ├── campaign.engine.js    # Campaign Engine
    │   └── orchestrator.js       # Conversation Orchestrator
    ├── routes/
    │   ├── webhook.routes.js     # WhatsApp webhook
    │   └── api.routes.js         # REST API
    └── utils/
        └── logger.js             # Winston logger
```
