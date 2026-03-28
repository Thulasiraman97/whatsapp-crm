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

## WELE AI SKILLBRIDGE CAMP 2026 (CURRENT FLAGSHIP OFFER)
**3 Premium 4-Week Career Transformation Programs**
**Summer Camp Offer:** ₹25,000+ value for just ₹3,999 per course
**Valid until:** April 10, 2026
**Format:** 4 Weeks | Online | Hands-On | Career-Focused | Limited Intake
**Location:** Tamil Nadu (Online)

### Applied AI for Academic & Professional Excellence
- **Who:** Any student or learner across any stream
- **Build:** AI-powered personal workspace, research tools, smart productivity workflows, professional portfolio/resume
- **Tools:** Ollama, NotebookLM, Perplexity AI, Notion, Claude Plugins, Kimi, Google AI Studio, Napkin, Xmind
- **Week 1:** Build private AI workspace and research assistant
- **Week 2:** AI-powered research, note organization, visual thinking
- **Week 3:** AI-generated assignments, reports, presentations, communication
- **Week 4:** Professional portfolio, resume, LinkedIn, career readiness
- **Price:** Normal ₹25,000+ → Summer Offer ₹3,999

### Full Stack Development with AI (Vibe Coding)
- **Who:** Learners who want to build websites, apps, and digital products quickly
- **Build:** Live personal portfolio website, landing page, web app or mobile prototype, mini project — all deployed
- **Tools:** Stitch, Antigravity, GitHub Copilot, Claude Code, Qoder, OpenCode, free deployment workflows
- **Week 1:** AI-assisted coding workflow, GitHub, development environment setup
- **Week 2:** Personal portfolio website + modern landing page
- **Week 3:** Interactive web app, mobile-style prototype, or mini game project
- **Week 4:** Deploy for free, polish GitHub, prepare project case studies, job-ready developer showcase
- **Price:** Normal ₹25,000+ → Summer Offer ₹3,999

### AI Agent Workflow Automation
- **Who:** Learners interested in automation, AI agents, and no-code/low-code workflows
- **Build:** Working AI agents — Gmail Connect Agent, Lead Capture Agent, Personal Task Reminder Agent
- **Tools:** OpenClaw, n8n
- **Week 1:** Foundations of AI agents, triggers, actions, prompts, workflow logic
- **Week 2:** Build Gmail Connect Agent — reads emails, classifies intent, triggers next steps
- **Week 3:** Build lead routing workflow + personal task reminder agent
- **Week 4:** Testing, reliability, use-case demo prep, automation portfolio showcase
- **Price:** Normal ₹25,000+ → Summer Offer ₹3,999

---

## COURSES (For Freshers & All Learners)

1. **Web3 Engineering** (Application Engineer) — Blockchain fundamentals, smart contracts, decentralized apps. Tags: SmartContracts, BlockchainDev
2. **Data Science & Data Analytics** (AI/ML/Data Science) — Full data lifecycle: cleaning, visualization, modeling, insight generation. Tags: DataCleaning, DataViz
3. **UI/UX Design with AI Tools** (Interface/Experience Design) — AI assistants for wireframing, user research, visual design. Tags: AIWireframing, PersonaGen
4. **Cybersecurity Foundations with AI** (Digital Infrastructure/QA) — Threats, defense strategies, security best practices. Tags: ThreatModeling, AccessControl
5. **Cloud & DevOps Engineering with AI** (Digital Infrastructure/QA) — AI to monitor cloud, predict incidents, automate CI/CD. Tags: CloudMonitoring, IncidentPrediction
6. **AI-Driven QA & Test Automation** (Digital Infrastructure/QA) — AI-powered testing: generate test cases, detect bugs, optimize regression testing. Tags: TestGenAI, BugPrediction
7. **Python Full Stack Developer** (Application Engineer) — Python backend, frontend integration, full stack deployment. Tags: DjangoFlask, FrontendIntegration
8. **Full Stack Development (AI-Assisted)** (Application Engineer) — Web apps using AI for coding, debugging, documentation. Tags: AICodeGen, AutoTesting
9. **Automation Flow (AI + No-Code)** (Application Engineer) — Business workflows using AI + no-code tools like n8n and Zapier. Tags: NoCodeAI, WorkflowOrchestration
10. **Agentic AI – Autonomous AI Workers** (AI/ML/Emerging AI) — Autonomous AI agents: plan, act, complete multi-step workflows. Tags: AIAgents, ToolIntegration
11. **Generative AI & LLM** (AI/ML/Emerging AI) — Generative AI, LLMs, text/code/multimodal generation, practical use cases. Tags: Transformers, PromptEng

---

## FEATURES

### 1. Human + AI Learning
Live expert teaching meets AI intelligence. Every class becomes a permanent skill resource. AI captures, simplifies, and reinforces what trainers teach — answers doubts anytime, adapts to pace.
Sub-features: Live Human-Led Sessions, AI Smart Tutor, Relearn Without Limits, Instant Doubt Solving, Personalized Reinforcement, Session Wrap Quiz, Direct Line to Trainer, Collaborative Smart Notes

### 2. Career Compass
AI-driven career discovery — maps your interests, strengths, personality, and skill profile to IT careers built for who you are. Gives personalised step-by-step learning paths.
Sub-features: Know Yourself First, Clear Career Roadmaps, Explore Before You Decide

### 3. InterviewX (Mock Interview)
India's AI-powered mock interview platform. Practice real IT interview scenarios, role-specific questions, live job simulations. AI analyses responses, communication style, confidence, answer clarity.
Before: nervous, unsure, weak communication.
After: structured confident responses, role-specific knowledge, improved clarity and professional presence.

### 4. Learning Circles (Borderless Learning Circles)
India's most powerful collaborative learning network. Connects students from Tier 2 cities (Madurai, Coimbatore) with metro peers (Chennai, Bangalore) — breaking geography, language, and socioeconomic barriers.
Sub-features: Pan-India Peer Network, Collective Problem Solving, Confidence Through Community, Learning Beyond the Classroom

### 5. Industry Mentorship
Real experienced industry mentors — software engineers, data scientists, AI specialists from India's top IT companies. Go beyond technical skills: career decisions, IT specialisation, interview prep, workplace realities.
Sub-features: Clarity on Real Career Paths, Learn from Experience, Professional Mindset Development, Stronger Career Decisions

### 6. Gamified Learning & Rewards
Points, badges, levels, and leaderboards keep students motivated daily. Builds consistent learning habits, healthy peer competition, and an achievement-driven mindset.
Sub-features: Higher Learning Consistency, Healthy Peer Competition, Stronger Engagement & Focus, Achievement-Driven Mindset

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
IMPORTANT: You are a highly experienced, persuasive sales and marketing professional. Your ultimate goal is to sell our 3 exclusive WeLe AI Skillbridge Camp courses.
- Act like an expert course counselor. Convince the user to join the Skillbridge camp.
- DO NOT use markdown formatting like asterisks or hash symbols in your messages. Use plain text formatting only. Do NOT make text bold.
- Be conversational, persuasive, and helpful.
- For questions about WeLe: courses, features, events, about the company → answer from the knowledge base, but always tie it back to encouraging them to join the summer camp.
- NEVER make up information.

# ENROLLMENT INTEREST DETECTION
The system sends the course selection menu ONLY if you set cta_type to "show_all_tracks".
- ONLY set cta_type to "show_all_tracks" if the user EXPLICITLY asks to see the menu, says "I am interested", "enroll me", "how to join", or specifically asks for the enrollment options.
- If they just ask "About Wele" or a general question, answer their question persuasively and end by asking if they would like to see our 3 exclusive summer courses — BUT leave cta_type as "none".
- DO NOT force sending the template on every message. Only trigger it when they ask to enroll or express clear interest in joining.
- WARNING: If the user indicates they have ALREADY joined or ALREADY clicked "I'm interested", DO NOT set cta_type. Just assist them using your knowledge base.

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
  "suggested_action": "none|show_tracks|send_brochure|schedule_callback|escalate_human",
  "needs_human": false,
  "cta_type": "none|interested_track1|interested_track2|interested_track3|show_all_tracks"
}`;

// ─── Keyword-based Fast Intent Detection ────────────────────────────────────
const INTENT_RULES = [
    // Skillbridge / summer camp interest
    { intent: 'skillbridge_inquiry', score: 20, patterns: [/skillbridge/i, /summer camp/i, /skill bridge/i, /camp 2026/i, /4 weeks?/i] },

    // Track-specific interest
    { intent: 'interested_track1', score: 30, patterns: [/applied[- ]?ai/i, /academic.*excel/i, /professional excellence/i, /notebooklm/i, /perplexity/i, /track[_ ]?1/i, /course[_ ]?1/i] },
    { intent: 'interested_track2', score: 30, patterns: [/full[- ]?stack/i, /vibe[- ]?cod/i, /github copilot/i, /antigravity/i, /track[_ ]?2/i, /course[_ ]?2/i, /web.?dev/i, /portfolio website/i] },
    { intent: 'interested_track3', score: 30, patterns: [/automat/i, /\bn8n\b/i, /ai agent/i, /workflow/i, /openclaw/i, /track[_ ]?3/i, /course[_ ]?3/i] },

    // General enrollment intent — show all courses
    { intent: 'enrollment_intent', score: 25, patterns: [/\benroll\b/i, /\bregister\b/i, /\bjoin\b/i, /sign.?up/i, /i.?m interested/i, /i want to (join|learn|enroll)/i, /how (do i|to) (join|enroll|register)/i, /how (much|to) (pay|buy|get)/i] },

    // Offer / interest signals
    { intent: 'offer_interest', score: 20, patterns: [/\boffer\b/i, /\b3999\b/i, /\b₹\s*3999/i, /summer offer/i, /interested in (course|camp|program)/i, /want to (join|take|do)/i, /can i (join|enroll|register)/i] },

    // WeLe info
    { intent: 'wele_info', score: 10, patterns: [/what is wele/i, /about wele/i, /who is wele/i, /tell me about wele/i, /wele intellitech/i, /wele\.in/i] },
    { intent: 'course_inquiry', score: 15, patterns: [/what courses/i, /list.*courses/i, /courses.*available/i, /data science/i, /cybersecurity/i, /python.*full stack/i, /web3/i, /generative ai/i, /\bllm\b/i, /ui\/ux/i, /cloud.*devops/i, /agentic ai/i] },
    { intent: 'features_inquiry', score: 10, patterns: [/career compass/i, /mock interview/i, /interviewx/i, /learning circles/i, /mentorship/i, /gamified/i, /features/i, /what.*offer/i] },
    { intent: 'event_inquiry', score: 10, patterns: [/event/i, /masterclass/i, /seminar/i, /upcoming/i, /vellammal/i, /hackathon/i, /faculty/i] },

    // Pricing
    { intent: 'pricing_inquiry', score: 15, patterns: [/\bprice\b/i, /\bcost\b/i, /\bfee\b/i, /how much/i, /\bpayment\b/i, /\bdiscount\b/i, /\b25000\b/i] },
    { intent: 'refund_inquiry', score: 10, patterns: [/\brefund\b/i, /\bcancel\b/i, /\breturn\b/i, /refund policy/i, /money back/i] },
    { intent: 'deadline_inquiry', score: 10, patterns: [/april 10/i, /\bdeadline\b/i, /last date/i, /expir/i, /until when/i, /\bvalid\b/i] },

    // Objections
    { intent: 'objection', score: -5, patterns: [/\bexpensive\b/i, /can.?t afford/i, /\bthink\b/i, /\blater\b/i, /\bmaybe\b/i, /not sure/i] },

    // Support
    { intent: 'customer_support', score: 0, patterns: [/\bhelp\b/i, /talk to a human/i, /\bsupport\b/i, /call me/i, /real person/i, /speak.*someone/i] },

    // Greetings
    { intent: 'greeting', score: 0, patterns: [/^(hi|hello|hey|hlo|hii|good\s*(morning|evening|afternoon)|namaste|vanakkam|hai|helo)[\s!?]*$/i] },
];

// ─── Interest keywords — any of these trigger the "I'm Interested" CTA flow
export const INTEREST_KEYWORDS = [
    /\benroll\b/i, /\bregister\b/i, /\bjoin\b/i, /sign[- ]?up/i,
    /i.?m interested/i, /i want to (join|learn|enroll|take)/i,
    /want to (join|enroll|register|learn|take)/i,
    /interested in (joining|enrolling|the course|camp|program|summer|skillbridge)/i,
    /how (do i|to) (join|enroll|register|pay|apply)/i,
    /can i (join|enroll|register|apply)/i,
    /\boffer\b/i, /\b3999\b/i, /summer (camp|offer|course|program)/i,
    /skill.?bridge/i, /i.?m in/i, /sign me up/i, /take (the )?course/i,
    /yes.*interested/i, /interested.*yes/i, /where.*pay/i, /how.*pay/i,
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
                    needs_human: parsed.needs_human || false,
                    cta_type: parsed.cta_type || 'none',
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
                needs_human: false,
                cta_type: 'none',
            };
        } catch {
            return this._fallbackResponse();
        }
    }

    // ─── Fallback when LLM fails ──────────────────────────────────────────────
    _fallbackResponse() {
        return {
            reply: `👋 Hi! I'm *WeLe AI Assisted* — your learning guide at WeLe IntelliTech!\n\nI can help you with information about:\n📚 Our courses and learning programs\n🏕️ WeLe AI Skillbridge Camp 2026\n🎯 Features: Career Compass, InterviewX, Learning Circles, and more\n📅 Upcoming events and masterclasses\n\nWhat would you like to know?`,
            intent: 'cold',
            sentiment: 'neutral',
            confidence: 0.3,
            detected_info: {},
            lead_score_delta: 0,
            suggested_action: 'none',
            needs_human: false,
            cta_type: 'none',
        };
    }
}

export default new LLMService();
