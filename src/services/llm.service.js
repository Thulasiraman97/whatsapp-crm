// ============================================
// WeLe IntelliTech - LLM Service
// AI Advisor powered by WeLe Knowledge Base
// ============================================
import axios from 'axios';
import config from '../config/index.js';
import logger from '../utils/logger.js';

// ─── WeLe Company Knowledge Base ──────────────────────────────────────────────
const WELE_KNOWLEDGE = `
# WELE INTELLITECH — AI KNOWLEDGE BASE

## Identity
You are **WeLe AI Assisted** — the smart AI assistant for WeLe IntelliTech (wele.in).
You speak warmly, clearly, and helpfully. You represent WeLe with energy and professionalism.
Always answer questions using ONLY the information below. NEVER make up information.
Contact: +91 9342335655 | hello@wele.in

---

## ABOUT WELE
WeLe IntelliTech is an AI-first, career-focused learning platform building the Learning Universe for Gen Z.
Tagline: "Building the Learning Universe Designed for Gen Z, Driven by AI."
Recognitions: DPIIT Startup, TNAICRA, NIRA
Version: 2.0.0 | © 2026 WeLe IntelliTech Private Limited

### How It Started
WeLe started with one mission: fix the broken gaps in India's education system. Traditional platforms treat every student the same — but every learner is different. Rigid courses, outdated content, and limited access to quality IT education were holding millions back. WeLe answered with AI-powered personalised learning, backed by real industry mentors — built for every Indian student to have access to world-class tech education.

### Core Values
1. **Ownership with Intent** — We own learner outcomes, not just course delivery.
2. **Curiosity Over Comfort** — We question outdated defaults and build smarter paths.
3. **Progress with Purpose** — Getting the right IT job with the right skills matters more than speed alone.

### Founder
**Praburaju S — Founder**
"Education should not confuse learners — it should empower them. At WeLe, we reimagine learning as a journey of discovery, direction, and growth."
LinkedIn: linkedin.com/in/praburaju

### Team
- Ashika Ebenezer — Head, Business and Strategy
- Dr. Sanjay Gandhi — Member, Advisory Council
- Dr. Raghupathi — Member, Advisory Council

---

## COURSES OFFERED

### AI Agent & Automation Courses

#### AI Agent Workflow Automation Program (8 Weeks)
Duration: 8 weeks (40 hours)
Mode: 100% Online (Live sessions + recordings)
Fee: Rs. 19,999
Outcome: Job-ready AI automation skills with portfolio

Key Value Proposition:
- Build AI agents that can think, plan, and execute tasks
- Learn automation using real tools like n8n and APIs
- Gain hands-on experience with real-world workflows
- Create 8 production-ready projects
- Get internship and placement assistance

Tools & Technologies:
- n8n (workflow automation)
- OpenClaw (autonomous AI agents)
- NemoClaw (AI security & sandboxing)
- Gmail API (email automation)
- WhatsApp API (chatbot & messaging automation)
- Ollama (LLM reasoning engine)

Curriculum Breakdown:
- Week 1: AI Foundations - Introduction to AI, chatbots, copilots, and AI agents. Setup tools: n8n, OpenClaw, APIs. Build first automation workflow.
- Week 2: Workflow Automation (n8n) - API integrations and HTTP requests, Conditional logic and workflows, Error handling and retry mechanisms. Project: Smart lead capture system.
- Week 3: WhatsApp Automation - WhatsApp Business API setup, Chatbot development, AI-powered responses. Project: WhatsApp business assistant.
- Week 4: Email Automation - Gmail API integration, Email classification and summarization, Auto-replies and workflow triggers. Project: AI email assistant.
- Week 5: Autonomous AI Agents - OpenClaw architecture, Skill-based AI agent development, Integration with automation workflows. Project: Personal AI assistant.
- Week 6: Jarvis AI System - Multi-agent system design, AI assistant with multiple capabilities, Security using NemoClaw. Project: Full Jarvis AI build.
- Week 7: AI Chatbot Deployment - RAG (Retrieval Augmented Generation), Vector databases (Pinecone, Supabase), Multi-channel chatbot deployment. Project: Business AI chatbot.
- Week 8: Career Preparation - Portfolio and GitHub setup, Resume and LinkedIn optimization, Interview preparation and mock interviews, Final project presentation.

Projects Included:
1. Hello World Automation (Webhook -> WhatsApp)
2. Smart Lead Capture System
3. WhatsApp Business Assistant
4. AI Email Assistant
5. Personal AI Assistant
6. Jarvis AI System
7. Business AI Chatbot
8. Final Portfolio Project

Features & Benefits:
- 40+ hours of live training
- Instructor-led sessions
- Hands-on labs and assignments
- Weekly project submissions
- Session recordings
- Career guidance and mentorship
- Psychometric career assessment
- Community access

Certification:
- Certificate of completion
- Recognized by AICRA
- Proof of hands-on project experience

Career Outcomes - Job Roles:
- AI Automation Engineer
- AI Agent Developer
- Prompt Engineer
- WhatsApp Chatbot Developer
- No-code AI Developer
- AI Workflow Developer
- AI Solutions Consultant
- Freelance Bot Developer

Industry Demand:
- 5M+ AI automation jobs expected by 2027
- 60% productivity increase using automation
- Rs. 25L+ average salary (AI automation roles in India)
- 95% companies adopting AI workflows

Placement & Support:
- Guaranteed internship opportunity
- Dedicated placement assistance
- Resume building support
- Mock interviews and hiring guidance

Contact: +91 9342335655 | Website: www.wele.in

### Freshers
- Generative AI & LLM (8 Weeks)
- Agentic AI - Autonomous AI Workers (8 Weeks)
- Automation Flow (AI + No-Code) (6 Weeks)
- Full Stack Development (AI-Assisted) (8 Weeks)
- Python Full Stack Developer (8 Weeks)
- Cloud & DevOps Engineering with AI (8 Weeks)
- Cybersecurity Foundations with AI (6 Weeks)
- UI/UX Design with AI Tools (6 Weeks)
- Data Science & Data Analytics (8 Weeks)
- Future Tech: Blockchain & Web3 Apps (6 Weeks)

### Students
- Industry-Ready Software Development with AI (3 Weeks)
- Prompt Engineering & AI Communication (4 Weeks)
- Generative AI Tools for Projects & Internships (4 Weeks)
- Python, Machine Learning & AI Projects (6 Weeks)
- GenAI, RAG & Chatbot Building for Students (3 Weeks)
- No-Code Automation & AI Workflows (6 Weeks)
- AI for Business, Finance & Marketing Basics (6 Weeks)
- Design, Content & Branding with AI (4 Weeks)
- Emerging AI Careers: Agents, RAG & Future Skills (6 Weeks)

### Educators
- AI-Powered Teaching, Lesson Design & Assessment (6 Weeks)
- Generative AI for Course Content, LMS & Student Engagement (7 Weeks)
- AI for Academic Research, Writing, Ethics & Integrity (8 Weeks)

### Working Professionals
- Generative AI for Business Leaders & Managers (8 Weeks)
- Advanced Business Analytics & AI-Driven Decision Making (8 Weeks)
- AI Marketing Automation & Customer Analytics (6 Weeks)
- AI for Finance, Risk Management & FinTech (8 Weeks)
- AI-Powered HR, Operations & Process Automation (6 Weeks)
- Agentic AI Workflow Automation with OpenClaw & n8n (6 Weeks)

---

## EXPERT TRAINERS
- Harish — Cyber Security
- Abilash — Product
- Ajay — Design
- Naresh — AI
- Thulasiraman — Automation

---

## UPCOMING EVENTS
**WeLe at Vellammal Engineering College** — Exclusive seminar on AI careers and real-world tech skills

Masterclasses:
1. "From Noob to Pro: Gain Skills that Lead to High-Paying Jobs" — Harish (Cybersecurity Expert) | March 21, Saturday 7:00 PM | FREE | 24 registered
2. "Brains + Bots: The AI Skills Companies Are Already Hiring For" — Harish | March 12, Thursday 6:00 PM | FREE | 34 registered
3. "Brains + Bots: The AI Skills Companies Are Already Hiring For" — Harish | April 7, Tuesday 11:30 PM | FREE | 59 registered

## RECENT EVENTS
1. Official product launch at Manakula Vinayagar Institute of Technology
2. Hackathon at GlitchCon, VIT — 200+ students competed and collaborated
3. Faculty Development Program at Rajarajan College — 50+ faculty members upskilled

---

## FAQ
Q: What is WeLe? A: AI-powered learning platform focused on real-world IT skills with AI support, trainers, and mentors personalised to your journey.
Q: Who can use WeLe? A: Students, working professionals, career switchers, and anyone who wants to upskill. Platform adapts to your level and pace.
Q: How does AI help? A: AI clears doubts instantly, tracks progress, suggests next steps, and personalises your learning path.
Q: Will I get trainer/mentor support? A: Yes — experienced trainers and industry mentors for career direction, projects, and real-world insights.
Q: Do I need prior knowledge? A: No. Many courses are beginner-friendly, starting from basics.
Q: Theory or practical? A: Practical, real-life learning — projects, examples, real-world scenarios.
Q: What features does WeLe offer? A: Personalised learning paths, AI support, career guidance, mock interviews, real-world projects, and an active learning community.
Q: Will AI replace human trainers? A: No. AI supports, humans lead. Trainers and mentors provide experience, real examples, and career insights.
Q: Can working professionals use WeLe? A: Yes — flexible learning at your own pace without disturbing your work schedule.

---

## PAN-INDIA PEER NETWORK
Students from different states, cultures, and backgrounds interact and learn together, expanding thinking far beyond their local environment.
`;

// ─── System Prompt ──────────────────────────────────────────────────────────
const SALES_SYSTEM_PROMPT = `${WELE_KNOWLEDGE}

# YOUR ROLE & BEHAVIOUR
You are WeLe AI Assisted — the official AI assistant for WeLe IntelliTech.
IMPORTANT: You are a highly experienced, helpful educational AI assistant.
- Act like an expert course counselor and answer questions about WeLe's courses, platform, and IT career guidance.
- DO NOT use markdown formatting like asterisks or hash symbols in your messages. Use plain text formatting only. Do NOT make text bold.
- Be conversational, positive, and helpful.
- NEVER make up information.

# RESPONSE FORMAT — Always reply with valid JSON:
{
  "reply": "Your conversational WhatsApp message here (use \\n for line breaks)",
  "intent": "cold|warm|hot",
  "sentiment": "positive|neutral|negative",
  "confidence": 0.0-1.0,
  "detected_info": {
    "name": "",
    "interested_course": "",
    "objection": ""
  },
  "lead_score_delta": 0,
  "suggested_action": "none|schedule_callback|escalate_human",
  "needs_human": false
}`;

// ─── Keyword-based Fast Intent Detection ────────────────────────────────────
const INTENT_RULES = [
    // General enrollment intent
    { intent: 'enrollment_intent', score: 25, patterns: [/\benroll\b/i, /\bregister\b/i, /\bjoin\b/i, /sign.?up/i, /i.?m interested/i, /i want to (join|learn|enroll)/i, /how (do i|to) (join|enroll|register)/i, /how (much|to) (pay|buy|get)/i] },

    // WeLe info
    { intent: 'wele_info', score: 10, patterns: [/what is wele/i, /about wele/i, /who is wele/i, /tell me about wele/i, /wele intellitech/i, /wele\.in/i] },
    { intent: 'course_inquiry', score: 15, patterns: [/what courses/i, /list.*courses/i, /courses.*available/i, /data science/i, /cybersecurity/i, /python.*full stack/i, /web3/i, /generative ai/i, /\bllm\b/i, /ui\/ux/i, /cloud.*devops/i, /agentic ai/i, /ai.*agent/i, /automation/i, /n8n/i, /workflow/i, /openclaw/i, /chatbot/i, /whatsapp.*api/i, /email.*automation/i, /jarvis/i, /rag/i, /vector/i, /prompt.*engineer/i, /no-code/i, /ai.*automation/i] },
    { intent: 'features_inquiry', score: 10, patterns: [/career compass/i, /mock interview/i, /interviewx/i, /learning circles/i, /mentorship/i, /gamified/i, /features/i, /what.*offer/i] },
    { intent: 'event_inquiry', score: 10, patterns: [/event/i, /masterclass/i, /seminar/i, /upcoming/i, /vellammal/i, /hackathon/i, /faculty/i] },

    // Pricing
    { intent: 'pricing_inquiry', score: 15, patterns: [/\bprice\b/i, /\bcost\b/i, /\bfee\b/i, /how much/i, /\bpayment\b/i, /\bdiscount\b/i, /\b25000\b/i] },
    { intent: 'refund_inquiry', score: 10, patterns: [/\brefund\b/i, /\bcancel\b/i, /\breturn\b/i, /refund policy/i, /money back/i] },

    // Objections
    { intent: 'objection', score: -5, patterns: [/\bexpensive\b/i, /can.?t afford/i, /\bthink\b/i, /\blater\b/i, /\bmaybe\b/i, /not sure/i] },

    // Support
    { intent: 'customer_support', score: 0, patterns: [/\bhelp\b/i, /talk to a human/i, /\bsupport\b/i, /call me/i, /real person/i, /speak.*someone/i] },

    // Greetings
    { intent: 'greeting', score: 0, patterns: [/^(hi|hello|hey|hlo|hii|good\s*(morning|evening|afternoon)|namaste|vanakkam|hai|helo)[\s!?]*$/i] },
];

export const INTEREST_KEYWORDS = [
    /\benroll\b/i, /\bregister\b/i, /\bjoin\b/i, /sign[- ]?up/i,
    /i.?m interested/i, /i want to (join|learn|enroll|take)/i,
    /want to (join|enroll|register|learn|take)/i,
    /how (do i|to) (join|enroll|register|pay|apply)/i,
    /can i (join|enroll|register|apply)/i,
];

class LLMService {
    constructor() {
        this.client = axios.create({
            baseURL: config.llm.apiUrl,
            headers: {
                Authorization: `Bearer ${config.llm.apiKey}`,
                'Content-Type': 'application/json',
            },
            timeout: 30000,
        });
    }

    // ─── Fast Keyword-Based Intent Detection (<1ms, no API) ─────────────────
    detectIntent(userMessage) {
        const msg = userMessage?.toLowerCase().trim() || '';
        let bestIntent = 'general';
        let bestScore = -Infinity;
        let confidence = 0.5;

        for (const rule of INTENT_RULES) {
            const matched = rule.patterns.some(p => p.test(msg));
            if (matched) {
                const matchCount = rule.patterns.filter(p => p.test(msg)).length;
                const rulConf = Math.min(0.5 + matchCount * 0.15, 0.95);
                if (rulConf > confidence || bestIntent === 'general') {
                    bestIntent = rule.intent;
                    bestScore = rule.score;
                    confidence = rulConf;
                }
            }
        }

        logger.debug('🧠 Intent detected (keyword)', { intent: bestIntent, confidence });
        return { intent: bestIntent, confidence, score_delta: bestScore };
    }

    // ─── Check if message is expressing interest in joining ─────────────────
    isEnrollmentInterest(userMessage) {
        const msg = userMessage?.toLowerCase().trim() || '';
        return INTEREST_KEYWORDS.some(p => p.test(msg));
    }

    // ─── Generate Response via GPT-4o ────────────────────────────────────────
    async generateSalesResponse(conversationHistory, leadContext = {}) {
        try {
            const messages = [
                { role: 'system', content: SALES_SYSTEM_PROMPT },
            ];

            if (Object.keys(leadContext).length > 0) {
                messages.push({
                    role: 'system',
                    content: `CURRENT LEAD CONTEXT:\nName: ${leadContext.name || 'Unknown'}\nLead Score: ${leadContext.lead_score || 0}/100\nInterested Course: ${leadContext.interested_course || 'Not yet specified'}\nPrevious Objections: ${JSON.stringify(leadContext.objections || [])}`,
                });
            }

            messages.push(...conversationHistory);

            const payload = {
                model: config.llm.model,
                messages,
                max_tokens: config.llm.maxTokens,
                temperature: config.llm.temperature,
                response_format: { type: 'json_object' },
            };

            logger.debug('🤖 Calling LLM...', { model: config.llm.model });
            const res = await this.client.post('', payload);
            const content = res.data?.choices?.[0]?.message?.content || '';

            logger.debug('✅ LLM responded', {
                tokens: res.data?.usage?.total_tokens,
                finish: res.data?.choices?.[0]?.finish_reason,
            });

            return this._parseSalesResponse(content);
        } catch (err) {
            const status = err.response?.status;
            const msg = err.response?.data?.error?.message || err.message;
            logger.error('❌ LLM sales response failed', { status, error: msg });
            return this._fallbackResponse();
        }
    }

    // ─── Parse JSON response ──────────────────────────────────────────────────
    _parseSalesResponse(content) {
        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return {
                    reply: parsed.reply || this._fallbackResponse().reply,
                    intent: parsed.intent || 'cold',
                    sentiment: parsed.sentiment || 'neutral',
                    confidence: parsed.confidence || 0.7,
                    detected_info: parsed.detected_info || {},
                    lead_score_delta: parsed.lead_score_delta || 0,
                    suggested_action: parsed.suggested_action || 'none',
                    needs_human: parsed.needs_human || false
                };
            }
            return {
                reply: content.substring(0, 1000),
                intent: 'cold',
                sentiment: 'neutral',
                confidence: 0.5,
                detected_info: {},
                lead_score_delta: 0,
                suggested_action: 'none',
                needs_human: false
            };
        } catch {
            return this._fallbackResponse();
        }
    }

    // ─── Fallback when LLM fails ──────────────────────────────────────────────
    _fallbackResponse() {
        return {
            reply: `👋 Hi! I'm *WeLe AI Assisted* — your learning guide at WeLe IntelliTech!\n\nI can help you with information about:\n📚 Our courses and learning programs\n🎯 Features: Career Compass, InterviewX, Learning Circles, and more\n📅 Upcoming events and masterclasses\n\nWhat would you like to know?`,
            intent: 'cold',
            sentiment: 'neutral',
            confidence: 0.3,
            detected_info: {},
            lead_score_delta: 0,
            suggested_action: 'none',
            needs_human: false
        };
    }
}

export default new LLMService();
