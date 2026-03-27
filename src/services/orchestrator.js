// ============================================
// WeLe EdTech - Conversation Orchestrator
// Routes messages to AI, CTA handlers, or Human
// ============================================
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import Conversation from '../models/Conversation.js';
import llmService, { INTEREST_KEYWORDS } from './llm.service.js';
import ragService from './rag.service.js';
import crmEngine from './crm.engine.js';
import whatsappService from './whatsapp.service.js';
import schedulerEngine from './scheduler.engine.js';
import AnalyticsEvent from '../models/AnalyticsEvent.js';
import WhatsAppLead from '../models/WhatsAppLead.js';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

// ESM-compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Message Deduplication (prevents double-processing) ───────────────────
const processedMessageIds = new Set();
setInterval(() => processedMessageIds.clear(), 10 * 60 * 1000); // clear every 10 min

// ─── Public Asset URLs (served via Express static) ────────────────────────
// Files are served at /api/assets/* — server's public base URL is read from env
const SERVER_BASE_URL = process.env.SERVER_BASE_URL || 'http://localhost:3000';
const ASSET_URL_BROCHURE = `${SERVER_BASE_URL}/api/assets/Broucher.pdf`;
const ASSET_URL_REFUND = `${SERVER_BASE_URL}/api/assets/Refund.pdf`;
const ASSET_URL_POSTER = `${SERVER_BASE_URL}/api/assets/poster.png`;

// ─── Course Definitions ────────────────────────────────────────────────────
const COURSES = {
    course_1: {
        id: 'course_1',
        name: 'Applied AI for Academic & Professional Excellence',
        shortDesc: 'Build an AI-powered workspace, smart research tools, and a career-ready portfolio — for any student or learner.',
        value: '₹25,000+',
        offer: '₹3,999',
    },
    course_2: {
        id: 'course_2',
        name: 'Full Stack Development with AI (Vibe Coding)',
        shortDesc: 'Build real websites, web apps, and a live portfolio using AI-assisted coding tools. Get deployed projects to showcase.',
        value: '₹25,000+',
        offer: '₹3,999',
    },
    course_3: {
        id: 'course_3',
        name: 'AI Agent Workflow Automation',
        shortDesc: 'Build working AI agents and automations using n8n and OpenClaw. Automate real business workflows.',
        value: '₹25,000+',
        offer: '₹3,999',
    },
};

class ConversationOrchestrator {
    // ─── Main message handler ─────────────────────────
    async handleIncomingMessage(phoneNumber, messageText, messageId, waId, interactiveId = null, messageType = 'text', media = null) {
        try {
            if (messageId) await whatsappService.markAsRead(messageId);

            // ── Deduplicate: skip if we already processed this messageId ──
            if (messageId && processedMessageIds.has(messageId)) {
                logger.warn('⚠️ Duplicate webhook message ignored', { messageId });
                return;
            }
            if (messageId) processedMessageIds.add(messageId);

            await AnalyticsEvent.create({
                event_type: 'message_received',
                phone_number: phoneNumber,
                data: { message: messageText?.substring(0, 200) },
            });

            const lead = await crmEngine.getOrCreateLead(phoneNumber, waId);
            const conversation = await this._getOrCreateSession(phoneNumber, lead._id);

            const messageToStore = {
                role: 'user',
                content: messageText,
                message_id: messageId,
                timestamp: new Date(),
                message_type: messageType,
            };

            // Process incoming media
            if (media && media.id && ['image', 'document', 'audio', 'video'].includes(messageType)) {
                try {
                    const mediaRes = await axios.get(
                        `https://graph.facebook.com/${config.whatsapp.apiVersion}/${media.id}`,
                        { headers: { 'Authorization': `Bearer ${config.whatsapp.accessToken}` } }
                    );
                    const downloadUrl = mediaRes.data.url;
                    const mediaResponse = await axios.get(downloadUrl, {
                        responseType: 'arraybuffer',
                        headers: { 'Authorization': `Bearer ${config.whatsapp.accessToken}` },
                        timeout: 30000,
                    });
                    const mimeType = media.mime_type || mediaResponse.headers['content-type'] || 'application/octet-stream';
                    let extension = '';
                    if (mimeType.includes('jpeg') || mimeType.includes('jpg')) extension = '.jpg';
                    else if (mimeType.includes('png')) extension = '.png';
                    else if (mimeType.includes('gif')) extension = '.gif';
                    else if (mimeType.includes('webp')) extension = '.webp';
                    else if (mimeType.includes('mp4')) extension = '.mp4';
                    else if (mimeType.includes('mpeg')) extension = '.mp3';
                    else if (mimeType.includes('ogg')) extension = '.ogg';
                    else if (mimeType.includes('webm')) extension = '.webm';
                    else if (mimeType.includes('pdf')) extension = '.pdf';
                    else if (mimeType.includes('msword') || mimeType.includes('vnd.openxmlformats')) extension = '.docx';
                    else if (mimeType.includes('vnd.ms-excel') || mimeType.includes('spreadsheet')) extension = '.xlsx';
                    const fileName = media.filename || `${messageId}${extension}`;
                    const localFileName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
                    const uploadsDir = path.join(__dirname, '../../public/uploads');
                    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
                    const filePath = path.join(uploadsDir, localFileName);
                    fs.writeFileSync(filePath, Buffer.from(mediaResponse.data));
                    messageToStore.metadata = {
                        media_url: `/api/uploads/${localFileName}`,
                        filename: media.filename || fileName,
                        mime_type: mimeType,
                    };
                } catch (mediaError) {
                    logger.warn(`⚠️ Failed to process media:`, { error: mediaError.message });
                }
            }

            conversation.messages.push(messageToStore);
            conversation.unread_count = (conversation.unread_count || 0) + 1;
            conversation.last_message_at = new Date();
            await conversation.save();

            // Handle interactive CTA buttons (course interest clicks)
            if (interactiveId) {
                const handled = await this._handleInteractiveId(phoneNumber, lead, conversation, interactiveId, messageText);
                if (handled) return;
            }

            if (lead.ai_reply_enabled === false) {
                logger.info('⏸️ AI reply disabled', { phone: phoneNumber });
                return;
            }

            const intent = llmService.detectIntent(messageText);
            logger.info('🧠 Intent detected', { phone: phoneNumber, intent: intent.intent, confidence: intent.confidence });

            const scoreDelta = crmEngine.getScoreDelta(intent.intent);
            if (scoreDelta) await crmEngine.updateLeadScore(phoneNumber, scoreDelta);

            // ── ROUTING LOGIC ──────────────────────────────────────────────
            // Priority order:
            // 1. Human escalation request
            // 2. Track-specific interest (text-based) → _handleCourseCTA
            // 3. FIRST-EVER message → Skillbridge welcome + 3 course CTAs + docs
            // 4. Enrollment interest keywords → show 3 course CTAs
            // 5. WeLe questions (about company, courses, features, events) → LLM answer
            // 6. Sales AI default (show course CTAs)

            const lowerMsg = (messageText || '').toLowerCase().trim();

            // 1. Human escalation
            if (lowerMsg === 'agent' || lowerMsg === 'human' || lowerMsg.includes('talk to someone') || intent.intent === 'customer_support') {
                const response = await this._handleHumanEscalation(phoneNumber, lead, conversation, messageText);
                if (response && !response.isInteractive) {
                    await whatsappService.sendText(phoneNumber, response.reply);
                    conversation.messages.push({ role: 'assistant', content: response.reply, timestamp: new Date() });
                    await conversation.save();
                }
                return response;
            }

            // 2. Track-specific interest via text
            if (intent.intent === 'interested_track1') {
                await this._handleCourseCTA(phoneNumber, lead, conversation, 'course_1');
                return;
            }
            if (intent.intent === 'interested_track2') {
                await this._handleCourseCTA(phoneNumber, lead, conversation, 'course_2');
                return;
            }
            if (intent.intent === 'interested_track3') {
                await this._handleCourseCTA(phoneNumber, lead, conversation, 'course_3');
                return;
            }

            // 3. FIRST-EVER message — send Skillbridge welcome + all 3 course CTAs + brochure
            const totalMessages = conversation.messages.length;
            const isFirstMessageEver = totalMessages <= 1; // Only the incoming message saved so far
            if (isFirstMessageEver) {
                logger.info('🌟 First message from user — sending Skillbridge welcome', { phone: phoneNumber });
                await this._sendFirstWelcome(phoneNumber);
                conversation.messages.push({ role: 'assistant', content: '[First welcome + Skillbridge CTA sent]', timestamp: new Date() });
                conversation.routed_to = 'first_welcome';
                await conversation.save();
                return;
            }

            // 4. EVERY OTHER MESSAGE → Go to LLM (Sales AI)
            // We removed the keyword-forced CTA routing so the bot only sends the template once,
            // or when the LLM specifically asks for it via cta_type: 'show_all_tracks'.
            logger.info('🧠 Routing to LLM', { phone: phoneNumber, intent: intent.intent });
            const response = await this._handleWeleKnowledge(phoneNumber, lead, conversation);
            
            if (response && !response.isInteractive) {
                await whatsappService.sendText(phoneNumber, response.reply);
                conversation.messages.push({ role: 'assistant', content: response.reply, timestamp: new Date() });
                conversation.sentiment = response.sentiment || 'neutral';
                await conversation.save();
                
                // ONLY send CTA template if LLM explicitly sets show_all_tracks
                if (response.cta_type === 'show_all_tracks') {
                    await new Promise(r => setTimeout(r, 600));
                    await this._sendCourseCTAMessages(phoneNumber);
                }
                
                if (response.detected_info) await crmEngine.updateLeadFromAI(phoneNumber, response.detected_info, response);
            }
            return response;

        } catch (err) {
            logger.error('❌ Orchestrator error', { phone: phoneNumber, error: err.message });
        }
    }

    // ─── Determine routing (legacy, kept for reference) ──────────────────────
    _determineRoute(messageText, intent, lead) {
        const lowerMsg = (messageText || '').toLowerCase().trim();
        if (lowerMsg === 'agent' || lowerMsg === 'human' || lowerMsg.includes('talk to someone'))
            return 'human_agent';
        if (intent.intent === 'customer_support') return 'customer_support';
        return 'sales_ai';
    }

    // ─── Interactive ID Handler ─────────────────────────
    async _handleInteractiveId(phoneNumber, lead, conversation, interactiveId, messageText) {
        // Skillbridge Camp course CTA buttons
        if (['course_1', 'course_2', 'course_3'].includes(interactiveId)) {
            await this._handleCourseCTA(phoneNumber, lead, conversation, interactiveId);
            return true;
        }
        if (interactiveId === 'contact_human') {
            await this._handleHumanEscalation(phoneNumber, lead, conversation, 'User requested human via button');
            return true;
        }
        return false;
    }

    // ─── Send course picker as a single WhatsApp List Message ──────────────
    // Much cleaner than 3 separate button messages — all 3 courses in one card
    async _sendCourseCTAMessages(phoneNumber) {
        const bodyText =
            `WeLe AI Skillbridge Camp 2026\n\n` +
            `We offer 3 specialized course tracks designed for real-world outcomes:\n\n` +
            `1. Applied AI for Academic and Professional Excellence\n` +
            `Turn AI tools into your personal advantage — build smarter, work faster, grow further.\n\n` +
            `2. Fullstack Development with AI (Vibe Coding)\n` +
            `Build real, live web apps with AI-assisted coding — your portfolio, deployed in 4 weeks.\n\n` +
            `3. AI Agents and Workflow Automation\n` +
            `Automate real business tasks using AI agents — the skill every company is hiring for right now.\n\n` +
            `Each program: Rs 25,000+ value | Only Rs 3,999 | Offer ends April 10, 2026\n\n` +
            `Please select the course you are interested in below:`;

        const sections = [
            {
                title: 'Select Your Course Track',
                rows: [
                    {
                        id: 'course_1',
                        title: 'Applied AI',
                        description: 'Applied AI for Academic & Professional Excellence — Rs 3,999',
                    },
                    {
                        id: 'course_2',
                        title: 'Fullstack Dev with AI',
                        description: 'Fullstack Development with AI (Vibe Coding) — Rs 3,999',
                    },
                    {
                        id: 'course_3',
                        title: 'AI Agent Automation',
                        description: 'AI Agents and Workflow Automation — Rs 3,999',
                    },
                ],
            },
        ];

        try {
            await whatsappService.sendList(
                phoneNumber,
                bodyText,
                "View All 3 Courses",
                sections,
                'WeLe AI Skillbridge Camp 2026',
                'Limited seats. Enroll before April 10, 2026.'
            );
            logger.info('📤 Course list picker sent', { to: phoneNumber });
        } catch (e) {
            logger.error('❌ Course list message failed, falling back to buttons', { error: e.message });

            // ── Fallback: if list fails (older WhatsApp), send 3 compact button messages ──
            try {
                await whatsappService.sendButtons(
                    phoneNumber,
                    `Applied AI for Academic and Professional Excellence\nRs 25,000+ value — Only Rs 3,999\nBuild your AI workspace, research tools and career portfolio in 4 weeks.`,
                    [{ id: 'course_1', title: 'Applied AI — Join Now' }],
                    'WeLe AI Skillbridge Camp 2026'
                );
                await new Promise(r => setTimeout(r, 500));
                await whatsappService.sendButtons(
                    phoneNumber,
                    `Fullstack Development with AI (Vibe Coding)\nRs 25,000+ value — Only Rs 3,999\nBuild and deploy live websites and web apps using AI-assisted coding in 4 weeks.`,
                    [{ id: 'course_2', title: 'Fullstack Dev — Join Now' }],
                    'WeLe AI Skillbridge Camp 2026'
                );
                await new Promise(r => setTimeout(r, 500));
                await whatsappService.sendButtons(
                    phoneNumber,
                    `AI Agents and Workflow Automation\nRs 25,000+ value — Only Rs 3,999\nBuild real AI agents and automate business workflows using n8n in 4 weeks.`,
                    [{ id: 'course_3', title: 'AI Automation — Join Now' }],
                    'WeLe AI Skillbridge Camp 2026'
                );
            } catch (fallbackErr) {
                logger.error('❌ Fallback buttons also failed', { error: fallbackErr.message });
            }
        }

        logger.info('📤 Course CTA complete', { to: phoneNumber });
    }

    // ─── Handle Course CTA: send assets + admin alert ─────────────────────────
    async _handleCourseCTA(phoneNumber, lead, conversation, courseId) {
        const course = COURSES[courseId];
        if (!course) return;

        logger.info('🎯 Course CTA clicked', { phoneNumber, courseId, course: course.name });

        // Update lead
        try {
            lead.interested_course = course.name;
            await lead.save();
        } catch (e) { logger.warn('⚠️ Lead save failed', { error: e.message }); }

        // 1. Thank you message
        await whatsappService.sendText(
            phoneNumber,
            `🎉 Thank you for choosing *${course.name}*!\n\nYou've taken the first step toward a transformational learning experience. This is a 4-week hands-on program worth *${course.value}*, available to you at the special summer camp price of just *${course.offer}*.\n\nHere's what makes this different — you'll build *real projects*, use *modern AI tools*, and walk away with a *portfolio-ready outcome*, not just a certificate.`
        );

        await new Promise(r => setTimeout(r, 500));

        // 2. Callback promise message
        await whatsappService.sendText(
            phoneNumber,
            `📞 Our WeLe counselor will call you within *30 minutes* to help you with enrollment, answer your questions, and get you started!\n\nMeanwhile, here's the *program brochure*, *camp poster*, and *refund policy* for your reference 👇`
        );

        await new Promise(r => setTimeout(r, 500));

        // 3. Send brochure PDF via public link
        try {
            await whatsappService.sendDocument(phoneNumber, ASSET_URL_BROCHURE, '📄 WeLe AI Skillbridge Camp 2026 — Program Brochure', 'WeLe_Skillbridge_Brochure.pdf');
            logger.info('✅ Brochure sent', { to: phoneNumber });
        } catch (e) {
            logger.error('❌ Brochure send failed', { error: e.message, meta: e.response?.data });
        }

        await new Promise(r => setTimeout(r, 400));

        // 4. Send refund PDF via public link
        try {
            await whatsappService.sendDocument(phoneNumber, ASSET_URL_REFUND, '📋 WeLe AI Skillbridge Camp 2026 — Refund Policy', 'WeLe_Refund_Policy.pdf');
            logger.info('✅ Refund policy sent', { to: phoneNumber });
        } catch (e) {
            logger.error('❌ Refund policy send failed', { error: e.message, meta: e.response?.data });
        }

        await new Promise(r => setTimeout(r, 400));

        // 5. Send poster image via public link
        try {
            await whatsappService.client.post('/messages', {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: phoneNumber,
                type: 'image',
                image: { link: ASSET_URL_POSTER, caption: '🏕️ WeLe AI Skillbridge Camp 2026' },
            });
            logger.info('✅ Poster sent', { to: phoneNumber });
        } catch (e) {
            logger.error('❌ Poster send failed', { error: e.message, meta: e.response?.data });
        }

        // 6. Admin alert
        const adminPhone = config.adminPhone;
        if (adminPhone) {
            const adminMsg = `🚨 *New Course Interest — Skillbridge Camp 2026!*\n\n📱 Phone: +${phoneNumber}\n👤 Name: ${lead.name || 'Unknown'}\n📚 Course: *${course.name}*\n💰 Offer Price: ${course.offer}\n\n⚡ Please call this lead within 30 minutes to assist enrollment!`;
            try {
                await whatsappService.sendText(adminPhone, adminMsg);
                logger.info('📞 Admin alert sent', { adminPhone, courseId });
            } catch (e) {
                logger.error('❌ Admin alert failed', { error: e.message });
            }
        }

        // Store in conversation
        try {
            conversation.messages.push({ role: 'assistant', content: `[User expressed interest in: ${course.name}]`, timestamp: new Date() });
            conversation.routed_to = 'cta_handled';
            await conversation.save();
        } catch (e) { /* skip */ }

        try {
            await AnalyticsEvent.create({
                event_type: 'course_interest',
                phone_number: phoneNumber,
                lead_id: lead._id,
                data: { courseId, courseName: course.name },
            });
        } catch (e) { /* skip */ }

        // Create or detect Duplicate for WhatsApp Leads Dashboard
        let isNewLead = true;
        try {
            const existingLead = await WhatsAppLead.findOne({ phone_number: phoneNumber });
            isNewLead = !existingLead;
            await WhatsAppLead.create({
                name: lead?.name || 'Learner',
                phone_number: phoneNumber,
                course: course.name,
                status: 'Yet to Join',
                number_status: isNewLead ? 'New' : 'Duplicate',
                date: new Date()
            });
            logger.info('👤 WhatsApp Lead successfully tracked', { phone: phoneNumber, course: course.name });
        } catch (e) {
            logger.error('❌ Failed to track WhatsApp Lead', { error: e.message });
        }

        // Notify Zoho Cliq channel
        try {
            const now = new Date();
            const dateStr = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
            const timeStr = now.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase();
            const memberTag = isNewLead ? '🟢 New Member' : '🔁 Duplicate';

            const cliqMessage = `🚨 New Course Interest Alert!\n\nPhone Number: +${phoneNumber}\nCourse: ${course.name}\nDate: ${dateStr}\nTime: ${timeStr} (IST)\nStatus: ${memberTag}\n\nUser enquired this course. Kindly contact them within TAT time 30 minutes.`;

            const ZOHO_TOKEN = '1001.97ef6387ef6add290da512ed357053d8.f7c46b47f3c200434af4b4d01b1be29c';
            const ZOHO_URL = `https://cliq.zoho.com/company/902162992/api/v2/channelsbyname/whatsappleads/message?zapikey=${ZOHO_TOKEN}`;

            await axios.post(
                ZOHO_URL,
                { text: cliqMessage },
                { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
            );
            logger.info('✅ Zoho Cliq notification sent', { phone: phoneNumber, course: course.name });
        } catch (e) {
            logger.error('❌ Zoho Cliq notification failed', { error: e.message });
        }
    }

    async _handleCustomerSupport(phoneNumber) {
        const text = "You can reach our support team directly. How would you like to connect?\n\n📞 Call Us: +919043104868\n📧 Email: support@wele.in";
        await whatsappService.sendButtons(phoneNumber, text, [
            { id: 'contact_human', title: '👩‍💻 Connect to Agent' }
        ], 'Customer Support');
        return { reply: "[Sent support options]", isInteractive: true, intent: 'support', sentiment: 'neutral', confidence: 1 };
    }

    // ─── First-ever welcome: Skillbridge intro + course CTAs + brochure/poster
    async _sendFirstWelcome(phoneNumber) {
        // Welcome text
        try {
            await whatsappService.sendText(
                phoneNumber,
                `Thank you for your interest in upskilling with our AI Skill Bridge Camp!

We offer 3 specialized course tracks designed for real-world outcomes. Each is a 4-week intensive program worth Rs 25,000+, available this summer for just Rs 3,999.

Select the course you are interested in from the menu below to know more and get started.`
            );
        } catch (e) {
            logger.error('❌ First welcome msg failed', { error: e.message });
        }

        await new Promise(r => setTimeout(r, 800));
        await this._sendCourseCTAMessages(phoneNumber);
        await new Promise(r => setTimeout(r, 600));

        // Send brochure + poster
        try {
            await whatsappService.sendDocument(phoneNumber, ASSET_URL_BROCHURE, '📄 WeLe AI Skillbridge Camp 2026 — Program Brochure', 'WeLe_Skillbridge_Brochure.pdf');
        } catch (e) {
            logger.error('❌ First welcome brochure failed', { error: e.message });
        }

        await new Promise(r => setTimeout(r, 400));

        try {
            await whatsappService.client.post('/messages', {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to: phoneNumber,
                type: 'image',
                image: { link: ASSET_URL_POSTER, caption: '🏕️ WeLe AI Skillbridge Camp 2026 — Summer Offer ₹3,999 | Ends April 10' },
            });
        } catch (e) {
            logger.error('❌ First welcome poster failed', { error: e.message });
        }

        logger.info('✅ First welcome sequence complete', { to: phoneNumber });
    }

    // ─── WeLe Knowledge: answer WeLe questions via LLM ─────────────────────
    async _handleWeleKnowledge(phoneNumber, lead, conversation) {
        const history = conversation.messages.slice(-8).map(m => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content || '',
        })).filter(m => m.content && !m.content.startsWith('['));

        return llmService.generateSalesResponse(history, lead?.toObject ? lead.toObject() : lead);
    }

    // ─── Sales AI handler (legacy default — sends course CTAs) ───────────────
    async _handleSalesAI(phoneNumber, lead, conversation) {
        await this._sendCourseCTAMessages(phoneNumber);
        return {
            reply: '[Course CTA sent]',
            isInteractive: true,
            intent: 'cold',
            sentiment: 'neutral',
            confidence: 0.9,
            detected_info: {},
            suggested_action: 'none',
        };
    }

    // ─── RAG handler ──────────────────────────────────
    async _handleRAG(phoneNumber, lead, conversation, query) {
        const ragResult = await ragService.getRAGResponse(query);
        if (ragResult?.context) {
            const history = [
                ...conversation.messages.slice(-6).map(m => ({ role: m.role, content: m.content })),
                { role: 'system', content: `KNOWLEDGE BASE CONTEXT:\n${ragResult.context}\n\nUse this to answer accurately.` },
            ];
            return llmService.generateSalesResponse(history, lead.toObject());
        }
        return this._handleSalesAI(phoneNumber, lead, conversation);
    }

    // ─── Human escalation ─────────────────────────────
    async _handleHumanEscalation(phoneNumber, lead, conversation, reason) {
        if (conversation) {
            conversation.escalated = true;
            conversation.escalation_reason = reason;
            conversation.status = 'escalated';
            await conversation.save();
        }

        lead.needs_human = true;
        lead.human_handoff_reason = reason;
        await lead.save();

        const adminPhone = process.env.ADMIN_PHONE;
        const adminMsg = `🚨 Human Escalation Required!\n\n📱 Phone: +${phoneNumber}\n👤 Name: ${lead.name || 'Unknown'}\n🔄 Reason: ${reason}\n📊 Lead Score: ${lead.lead_score}\n\nPlease respond to this lead ASAP.`;
        try { if (adminPhone) await whatsappService.sendText(adminPhone, adminMsg); } catch (e) { /* skip */ }

        await AnalyticsEvent.create({
            event_type: 'human_escalation',
            phone_number: phoneNumber,
            lead_id: lead._id,
            data: { reason },
        });

        return {
            reply: "I understand you'd like to speak with a counselor! 🙋‍♂️\n\nI'm connecting you with our WeLe team right now. They'll reach out within the next few minutes.\n\nIs there anything specific you'd like them to help you with?",
            intent: 'warm', sentiment: 'neutral', confidence: 1.0,
            detected_info: {}, needs_human: true,
        };
    }

    // ─── Handle suggested actions ─────────────────────
    async _handleSuggestedAction(phoneNumber, lead, response) {
        try {
            switch (response.suggested_action) {
                case 'show_tracks':
                    await this._sendCourseCTAMessages(phoneNumber);
                    break;
                case 'send_brochure':
                    try { await whatsappService.sendLocalImage(phoneNumber, POSTER_PATH, '🏕️ WeLe AI Skillbridge Camp 2026'); } catch (e) { /* skip */ }
                    try { await whatsappService.sendLocalDocument(phoneNumber, BROCHURE_PATH, 'WeLe_Skillbridge_Camp_Brochure.pdf', '📄 Program Brochure'); } catch (e) { /* skip */ }
                    try { await whatsappService.sendLocalDocument(phoneNumber, REFUND_PATH, 'WeLe_Refund_Policy.pdf', '📋 Refund Policy'); } catch (e) { /* skip */ }
                    break;
                case 'schedule_callback':
                    await schedulerEngine.scheduleFollowUp(phoneNumber, 'hot_lead', 2);
                    break;
                case 'escalate_human':
                    if (!lead.needs_human) {
                        await this._handleHumanEscalation(phoneNumber, lead, null, 'AI suggested escalation');
                    }
                    break;
            }
        } catch (err) {
            logger.debug('Suggested action handling failed', { error: err.message });
        }
    }

    // ─── Get or create session ────────────────────────
    async _getOrCreateSession(phoneNumber, leadId) {
        let conv = await Conversation.findOne({
            phone_number: phoneNumber, status: { $in: ['active', 'idle'] },
        }).sort({ createdAt: -1 });

        if (!conv) {
            conv = await Conversation.create({
                phone_number: phoneNumber,
                lead_id: leadId,
                session_id: uuidv4(),
                status: 'active',
            });
        }
        return conv;
    }
}

export default new ConversationOrchestrator();
