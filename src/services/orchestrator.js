// ============================================
// WeLe EdTech - Conversation Orchestrator
// Routes messages to AI, CTA handlers, or Human
// ============================================
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import Conversation from '../models/Conversation.js';
import llmService from './llm.service.js';
import ragService from './rag.service.js';
import crmEngine from './crm.engine.js';
import whatsappService from './whatsapp.service.js';
import schedulerEngine from './scheduler.engine.js';
import AnalyticsEvent from '../models/AnalyticsEvent.js';
import config from '../config/index.js';
import logger from '../utils/logger.js';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

// ESM-compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─── Asset Paths ───────────────────────────────────────────────────────────
const ASSETS_DIR = path.join(__dirname, '../../client/src/assets');
const BROCHURE_PATH = path.join(ASSETS_DIR, 'Broucher.pdf');
const POSTER_PATH = path.join(ASSETS_DIR, 'poster.png');
const REFUND_PATH = path.join(ASSETS_DIR, 'Refund.pdf');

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

            // Handle direct track selections via text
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

            const route = this._determineRoute(messageText, intent, lead);
            conversation.routed_to = route;
            conversation.detected_intents.push(intent.intent);
            await conversation.save();

            let response;
            switch (route) {
                case 'human_agent':
                    response = await this._handleHumanEscalation(phoneNumber, lead, conversation, messageText);
                    break;
                case 'customer_support':
                    response = await this._handleCustomerSupport(phoneNumber);
                    break;
                case 'rag_ai':
                    response = await this._handleRAG(phoneNumber, lead, conversation, messageText);
                    break;
                case 'sales_ai':
                default:
                    response = await this._handleSalesAI(phoneNumber, lead, conversation);
                    break;
            }

            if (response && !response.isInteractive) {
                await whatsappService.sendText(phoneNumber, response.reply);

                conversation.messages.push({ role: 'assistant', content: response.reply, timestamp: new Date() });
                conversation.sentiment = response.sentiment || 'neutral';
                await conversation.save();

                if (response.detected_info) {
                    await crmEngine.updateLeadFromAI(phoneNumber, response.detected_info, response);
                }

                await this._handleSuggestedAction(phoneNumber, lead, response);

                await AnalyticsEvent.create({
                    event_type: 'message_sent',
                    phone_number: phoneNumber,
                    data: { intent: intent.intent, route, confidence: response.confidence },
                });
            }

            return response;
        } catch (err) {
            logger.error('❌ Orchestrator error', { phone: phoneNumber, error: err.message });
        }
    }

    // ─── Determine routing ────────────────────────────
    _determineRoute(messageText, intent, lead) {
        const lowerMsg = messageText.toLowerCase().trim();
        if (lowerMsg === 'agent' || lowerMsg === 'human' || lowerMsg.includes('talk to someone'))
            return 'human_agent';
        if (intent.intent === 'customer_support' || intent.intent === 'complaint')
            return 'customer_support';
        if (intent.intent === 'technical_question' || intent.intent === 'course_inquiry')
            return 'rag_ai';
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

    // ─── Send 3 Course CTA Buttons ──────────────────────
    async _sendCourseCTAButtons(phoneNumber) {
        try {
            const body = `🎓 *WeLe AI Skillbridge Camp 2026*\n\nChoose a course below to express your interest — our team will call you within *30 minutes* to help you enroll!\n\n🔥 *Summer Offer: ₹3,999 per course* (Normal value ₹25,000+)\n⏰ Offer valid only until *April 10, 2026*`;

            await whatsappService.sendButtons(
                phoneNumber,
                body,
                [
                    { id: 'course_1', title: "I'm Interested – Applied AI" },
                    { id: 'course_2', title: "I'm Interested – Full Stack" },
                    { id: 'course_3', title: "I'm Interested – Automation" },
                ],
                '📚 Pick Your Course',
                'Tap to register interest'
            );
            logger.info('📤 Course CTA buttons sent', { to: phoneNumber });
        } catch (err) {
            logger.error('❌ Failed to send course CTA buttons', { error: err.message });
        }
    }

    // ─── Handle Course CTA: send assets + admin alert ────
    async _handleCourseCTA(phoneNumber, lead, conversation, courseId) {
        const course = COURSES[courseId];
        if (!course) return;

        logger.info('🎯 Course CTA clicked', { phoneNumber, courseId, course: course.name });

        // Update lead
        lead.interested_course = course.name;
        await lead.save();

        // Confirmation message
        const confirmMsg = `🎉 *Great choice!*\n\nYou've selected:\n📚 *${course.name}*\n💰 Summer Offer: *${course.offer}* (Original Value: ${course.value})\n\nOur WeLe counselor will call you within *30 minutes* to help you complete your enrollment!\n\nMeanwhile, here's the program brochure, poster, and refund policy for your reference 👇`;
        await whatsappService.sendText(phoneNumber, confirmMsg);

        // Send poster image
        try {
            await whatsappService.sendLocalImage(phoneNumber, POSTER_PATH, '🏕️ WeLe AI Skillbridge Camp 2026');
            logger.info('📸 Poster sent', { to: phoneNumber });
        } catch (e) { logger.warn('⚠️ Could not send poster', { error: e.message }); }

        // Send brochure PDF
        try {
            await whatsappService.sendLocalDocument(phoneNumber, BROCHURE_PATH, 'WeLe_Skillbridge_Camp_Brochure.pdf', '📄 Program Brochure – WeLe AI Skillbridge Camp 2026');
            logger.info('📄 Brochure sent', { to: phoneNumber });
        } catch (e) { logger.warn('⚠️ Could not send brochure', { error: e.message }); }

        // Send refund policy PDF
        try {
            await whatsappService.sendLocalDocument(phoneNumber, REFUND_PATH, 'WeLe_Refund_Policy.pdf', '📋 Refund Policy – WeLe AI Skillbridge Camp 2026');
            logger.info('📋 Refund policy sent', { to: phoneNumber });
        } catch (e) { logger.warn('⚠️ Could not send refund policy', { error: e.message }); }

        // Admin alert
        const adminPhone = process.env.ADMIN_PHONE;
        if (adminPhone) {
            const adminMsg = `🚨 *New Course Interest!*\n\n📱 Phone: +${phoneNumber}\n👤 Name: ${lead.name || 'Unknown'}\n📚 Course: *${course.name}*\n💰 Price: ${course.offer}\n\n⚡ Please call this lead within 30 minutes!`;
            try {
                await whatsappService.sendText(adminPhone, adminMsg);
                logger.info('📞 Admin alert sent', { adminPhone, courseId });
            } catch (e) { logger.warn('⚠️ Could not send admin alert', { error: e.message }); }
        }

        // Store in conversation
        const stored = `[User expressed interest in: ${course.name}]`;
        conversation.messages.push({ role: 'assistant', content: stored, timestamp: new Date() });
        conversation.routed_to = 'cta_handled';
        await conversation.save();

        await AnalyticsEvent.create({
            event_type: 'course_interest',
            phone_number: phoneNumber,
            lead_id: lead._id,
            data: { courseId, courseName: course.name },
        });
    }

    async _handleCustomerSupport(phoneNumber) {
        const text = "You can reach our support team directly. How would you like to connect?\n\n📞 Call Us: +919043104868\n📧 Email: support@wele.in";
        await whatsappService.sendButtons(phoneNumber, text, [
            { id: 'contact_human', title: '👩‍💻 Connect to Agent' }
        ], 'Customer Support');
        return { reply: "[Sent support options]", isInteractive: true, intent: 'support', sentiment: 'neutral', confidence: 1 };
    }

    // ─── Sales AI handler ─────────────────────────────
    async _handleSalesAI(phoneNumber, lead, conversation) {
        const history = conversation.messages.slice(-10).map(m => ({
            role: m.role, content: m.content,
        }));
        const response = await llmService.generateSalesResponse(history, lead.toObject());

        // After AI reply, always show the 3 CTA buttons
        if (response.suggested_action === 'show_tracks' || response.cta_type === 'show_all_tracks' || !lead.interested_course) {
            setTimeout(async () => {
                try { await this._sendCourseCTAButtons(phoneNumber); } catch (e) { /* skip */ }
            }, 1500);
        }

        return response;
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
                    await this._sendCourseCTAButtons(phoneNumber);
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
