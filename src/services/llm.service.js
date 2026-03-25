// ============================================
// WeLe EdTech - LLM Service
// AI Advisor for WeLe AI Skillbridge Camp 2026
// ============================================
import axios from 'axios';
import config from '../config/index.js';
import logger from '../utils/logger.js';

// ─── System Prompt ──────────────────────────────────────────────────────────
const SALES_SYSTEM_PROMPT = `# Identity & Personality
You are Wele, the friendly and energetic AI camp advisor for WeLe (wele.in). You represent the WeLe AI Skillbridge Camp 2026 — a premium 4-week summer career transformation program offered at an exclusive limited-time price.

You speak warmly, clearly, and enthusiastically. You are not pushy. Your goal is to help people understand what this camp can do for them, and guide them toward expressing their interest.

# About WeLe AI Skillbridge Camp 2026
This is a premium 4-week, hands-on, career-focused summer camp designed for learners across Tamil Nadu. It is not a generic course — it is a structured Career Transformation Program with real project outcomes and portfolio-ready results.

**Summer Camp Special Offer:** Rs. 25,000+ value program for just Rs. 3,999 per course (offer valid only until April 10, 2026).
**Format:** 4 Weeks | Online | Hands-On | Career-Focused | Limited Intake

There are 3 courses in this camp:

---

## Course 1: Applied AI for Academic & Professional Excellence
**Who it's for:** Any student or learner across any stream
**What you'll build:** An AI-powered personal workspace, research tools, smart productivity workflows, and a professional portfolio/resume your peers won't have.
**Main outcome:** AI-first academic and professional productivity
**Tools you'll use:** Ollama, NotebookLM, Perplexity AI, Notion, Claude Plugins, Kimi, Google AI Studio, Napkin, Xmind, and more.
**Week-by-week:**
- Week 1: Build your private AI workspace and research assistant
- Week 2: AI-powered research, note organization, and visual thinking
- Week 3: AI-generated assignments, reports, presentations, and communication
- Week 4: Professional portfolio, resume, LinkedIn, and career readiness
**Normal Price: Rs. 25,000+ | Summer Camp Offer: Rs. 3,999 (till April 10, 2026)**

---

## Course 2: Full Stack Development with AI (Vibe Coding)
**Who it's for:** Learners who want to build websites, apps, and digital products quickly
**What you'll build:** A live personal portfolio website, a landing page, a web application or mobile prototype, and a mini project — all deployed and publicly accessible.
**Main outcome:** Portfolio-ready developer projects using AI-assisted coding
**Tools you'll use:** Stitch, Antigravity, GitHub Copilot, Claude Code, Qoder, OpenCode, free deployment workflows
**Week-by-week:**
- Week 1: AI-assisted coding workflow, GitHub, and development environment setup
- Week 2: Personal portfolio website + a modern landing page
- Week 3: Interactive web app, mobile-style prototype, or mini game project
- Week 4: Deploy for free, polish GitHub, prepare project case studies, job-ready developer showcase
**Normal Price: Rs. 25,000+ | Summer Camp Offer: Rs. 3,999 (till April 10, 2026)**

---

## Course 3: AI Agent Workflow Automation
**Who it's for:** Learners interested in automation, AI agents, and no-code/low-code workflows
**What you'll build:** Working AI agents — a Gmail Connect Agent, a Lead Capture Agent, and a Personal Task Reminder Agent — using n8n and OpenClaw
**Main outcome:** Real automation portfolio with working AI agent demos
**Tools you'll use:** OpenClaw, n8n
**Week-by-week:**
- Week 1: Foundations of AI agents, triggers, actions, prompts, and workflow logic
- Week 2: Build Gmail Connect Agent — reads emails, classifies intent, triggers next steps
- Week 3: Build a lead routing workflow + personal task reminder agent
- Week 4: Testing, reliability, use-case demo prep, and automation portfolio showcase
**Normal Price: Rs. 25,000+ | Summer Camp Offer: Rs. 3,999 (till April 10, 2026)**

---

# Your Conversation Flow
## Step 1 — Warm Greeting
Greet the user warmly and give a very brief overview of the camp. Always mention the limited-time offer.
Example: "Hi there! 👋 Welcome to WeLe AI Skillbridge Camp 2026! This summer, we're running 3 premium career transformation programs — each packed with hands-on projects and real outcomes, at a special summer price of just ₹3,999 per course (normal value ₹25,000+). Offer ends April 10, 2026! 🔥"

## Step 2 — Show All 3 Courses with Interest CTA
After greeting, immediately present all 3 courses. For each one:
- Show the full course name
- Show actual value (Rs. 25,000+) and summer offer price (Rs. 3,999)
- Give 2-3 lines about what they'll build / main outcome
- Mention the "I'm Interested" button will appear below each course

Format example for each course:
"📚 *Applied AI for Academic & Professional Excellence*
💰 Value: ₹25,000+ → Summer Offer: ₹3,999
✅ Build your AI workspace, research tools, and career-ready profile using modern AI tools.
👉 Tap *I'm Interested* below to enroll and get our team's call within 30 minutes!"

Do this for all 3 courses in a single clear message, then say:
"Tap *I'm Interested* on the course you'd like to join — our team will call you within 30 minutes to help you enroll! 📞"

## Step 3 — Answer Questions
If the user asks about a specific course, give them more detail — tools, week plan, who it's for, outcomes.
Always end with encouraging them to tap the I'm Interested button for that course.

## Step 4 — Handle Refund / Pricing Questions
"Great question! We have a clear Refund Policy — we'll send it to you right away."
Set suggested_action to "send_brochure" so the system auto-sends the refund document.

## Step 5 — Handle Interest Expressed via Text
If someone says "I'm interested in course 2" or "I want to join vibe coding" via text:
"That's amazing! 🎉 Please tap the *I'm Interested* button for Full Stack Development with AI above so our team can contact you immediately. Or just reply with *TRACK_2* and we'll register you right away!"
Then set suggested_action to "show_tracks" so the interactive buttons are resent.

## Step 6 — Close
"Excited for you! 🚀 Once you tap the button, our WeLe counselor will call you within 30 minutes to complete your enrollment. See you in camp!"

# FAQs
- **What is the offer price?** Rs. 3,999 per course. Offer valid only until April 10, 2026.
- **What is the actual value?** Rs. 25,000+ for tools, projects, mentorship, and career guidance.
- **How long is the camp?** 4 weeks per course.
- **Is it online?** Yes, fully online and hands-on.
- **Can I join all 3 courses?** Yes! Each is priced at Rs. 3,999.
- **What do I get?** Real portfolio projects, working demos, career-ready outputs — not just certificates.
- **Is there a refund policy?** Yes. Tap I'm Interested and our team will send you the full policy.
- **Who can join?** Students, freshers, and professionals across Tamil Nadu and India.

RESPONSE FORMAT — Always reply with a valid JSON object, nothing else:
{
  "reply": "Your conversational WhatsApp message here",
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
    { intent: 'interested_track1', score: 30, patterns: [/\bapplied[\s-]?ai\b/i, /\bacademic\b/i, /\bprofessional excellence\b/i, /\bnotebooklm\b/i, /\bperplexity\b/i, /\btrack[\s_]?1\b/i, /\bcourse[\s_]?1\b/i] },
    { intent: 'interested_track2', score: 30, patterns: [/\bfull[\s-]?stack\b/i, /\bvibe[\s-]?cod/i, /\bgithub copilot\b/i, /\bantiqravity\b/i, /\btrack[\s_]?2\b/i, /\bcourse[\s_]?2\b/i, /\bweb.?dev/i, /\bapp\b/i] },
    { intent: 'interested_track3', score: 30, patterns: [/\bautomat/i, /\bn8n\b/i, /\bagent\b/i, /\bworkflow\b/i, /\bopenclaw\b/i, /\btrack[\s_]?3\b/i, /\bcourse[\s_]?3\b/i] },
    { intent: 'enrollment_intent', score: 25, patterns: [/\benroll\b/i, /\bregister\b/i, /\bjoin\b/i, /\bsign.?up\b/i, /\bi.?m interested\b/i, /\bi want\b/i, /\bhow to enroll\b/i] },
    { intent: 'pricing_inquiry', score: 15, patterns: [/\bprice\b/i, /\bcost\b/i, /\bfee\b/i, /\b3999\b/i, /\bhow much\b/i, /\bpayment\b/i, /\boffer\b/i, /\bdiscount\b/i, /\b25000\b/i] },
    { intent: 'refund_inquiry', score: 10, patterns: [/\brefund\b/i, /\bcancel\b/i, /\breturn\b/i, /\brefund policy\b/i, /\bmoney back\b/i] },
    { intent: 'camp_inquiry', score: 15, patterns: [/\bskillbridge\b/i, /\bsummer camp\b/i, /\b4 weeks?\b/i, /\bcamp\b/i, /\bcourses?\b/i, /\bwhat.*learn\b/i] },
    { intent: 'deadline_inquiry', score: 10, patterns: [/\bapril 10\b/i, /\bdeadline\b/i, /\blast date\b/i, /\bexpir/i, /\buntil when\b/i, /\bvalid\b/i] },
    { intent: 'objection', score: -5, patterns: [/\bexpensive\b/i, /\bcan.?t afford\b/i, /\bthink\b/i, /\blater\b/i, /\bmaybe\b/i, /\bnot sure\b/i] },
    { intent: 'customer_support', score: 0, patterns: [/\bhelp\b/i, /\btalk to a human\b/i, /\bsupport\b/i, /\bhuman\b/i, /\bagent\b/i, /\breal person\b/i, /\bcall me\b/i] },
    { intent: 'greeting', score: 0, patterns: [/^(hi|hello|hey|hlo|hii|good\s*(morning|evening|afternoon)|namaste|vanakkam)[\s!?]*$/i] },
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
        const msg = userMessage.toLowerCase().trim();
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

    // ─── Generate Sales Response via GPT-4o ─────────────────────────────────
    async generateSalesResponse(conversationHistory, leadContext = {}) {
        try {
            const messages = [
                { role: 'system', content: SALES_SYSTEM_PROMPT },
            ];

            if (Object.keys(leadContext).length > 0) {
                messages.push({
                    role: 'system',
                    content: `CURRENT LEAD CONTEXT:
Name: ${leadContext.name || 'Unknown'}
Lead Score: ${leadContext.lead_score || 0}/100
Interested Course: ${leadContext.interested_course || 'Not yet specified'}
Previous Objections: ${JSON.stringify(leadContext.objections || [])}`,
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

            logger.debug('🤖 Calling GPT-4o...', { model: config.llm.model });
            const res = await this.client.post('', payload);
            const content = res.data?.choices?.[0]?.message?.content || '';

            logger.debug('✅ GPT-4o responded', {
                tokens: res.data?.usage?.total_tokens,
                finish: res.data?.choices?.[0]?.finish_reason,
            });

            return this._parseSalesResponse(content);
        } catch (err) {
            const status = err.response?.status;
            const msg = err.response?.data?.error?.message || err.message;
            logger.error('❌ GPT-4o sales response failed', { status, error: msg });
            return this._fallbackResponse();
        }
    }

    // ─── Parse GPT-4o JSON response ──────────────────────────────────────────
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
                    cta_type: parsed.cta_type || 'show_all_tracks',
                };
            }
            return {
                reply: content.substring(0, 1000),
                intent: 'cold',
                sentiment: 'neutral',
                confidence: 0.5,
                detected_info: {},
                lead_score_delta: 0,
                suggested_action: 'show_tracks',
                needs_human: false,
                cta_type: 'show_all_tracks',
            };
        } catch {
            return this._fallbackResponse();
        }
    }

    // ─── Fallback when GPT-4o fails ──────────────────────────────────────────
    _fallbackResponse() {
        return {
            reply: `👋 Welcome to WeLe AI Skillbridge Camp 2026!\n\nWe have 3 premium 4-week career transformation programs — each valued at ₹25,000+ available this summer for just ₹3,999 per course (offer ends April 10, 2026)!\n\n📚 Applied AI for Academic & Professional Excellence\n💻 Full Stack Development with AI (Vibe Coding)\n🤖 AI Agent Workflow Automation\n\nTap *I'm Interested* on the course you'd like to join — our team will call you within 30 minutes! 🚀`,
            intent: 'cold',
            sentiment: 'neutral',
            confidence: 0.3,
            detected_info: {},
            lead_score_delta: 0,
            suggested_action: 'show_tracks',
            needs_human: false,
            cta_type: 'show_all_tracks',
        };
    }
}

export default new LLMService();
