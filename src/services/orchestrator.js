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
import EnrollmentLog from '../models/EnrollmentLog.js';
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


class ConversationOrchestrator {
    // ─── Global AI Master Switch ───────────────────────
    isGlobalAiEnabled = true;

    setGlobalAi(status) {
        this.isGlobalAiEnabled = status;
        logger.info(`🌐 Global AI is now ${status ? 'ENABLED' : 'DISABLED'}`);
    }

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

            // Handle interactive CTA buttons or text-based quick replies like "View Course Brochure"
            const handledInteractive = await this._handleInteractiveId(phoneNumber, lead, conversation, interactiveId, messageText);
            if (handledInteractive) return;


            if (lead.ai_reply_enabled === false) {
                logger.info('⏸️ AI reply disabled for this lead', { phone: phoneNumber });
                return;
            }

            if (!this.isGlobalAiEnabled) {
                logger.info('⏸️ Global AI is disabled, ignoring message', { phone: phoneNumber });
                return;
            }

            const intent = llmService.detectIntent(messageText);
            logger.info('🧠 Intent detected', { phone: phoneNumber, intent: intent.intent, confidence: intent.confidence });

            const scoreDelta = crmEngine.getScoreDelta(intent.intent);
            if (scoreDelta) await crmEngine.updateLeadScore(phoneNumber, scoreDelta);

            // ── ROUTING LOGIC ──────────────────────────────────────────────
            const lowerMsg = (messageText || '').toLowerCase().trim();

            // ── First-time contact: send welcome text + Brochure.pdf ──────
            const isFirstEverSession = (await Conversation.countDocuments({ phone_number: phoneNumber })) <= 1;
            const isFirstEverMessage = isFirstEverSession && conversation.messages.filter(m => m.role === 'user').length <= 1;

            if (isFirstEverMessage && messageType === 'text') {
                logger.info('🆕 First message — sending welcome text + brochure', { phone: phoneNumber });
                try {
                    const welcomeText =
`Hi👋
Thank you for your interest in our AI Agent Automation Course 🚀

Curious to see what you'll actually build in 8 weeks and how this can shape your career? 👀

🌐 Explore on WeLe: https://wele.in/

This program is specially designed for freshers to help you build real AI Agents and become job-ready fast.

⚡ *Limited seats available — filling fast!*
Secure your spot early to avoid missing out.

If you have any questions or need guidance, feel free to reply here — we're happy to help 😊

📞 Need more details or enrollment assistance?
Call/WhatsApp: +91 93423 35655`;

                    await whatsappService.sendText(phoneNumber, welcomeText);

                    // Send Brochure PDF
                    const path1 = path.join(__dirname, '../assets/Brochure.pdf');
                    const path2 = path.join(process.cwd(), 'src/assets/Brochure.pdf');
                    const path3 = path.join(process.cwd(), 'assets/Brochure.pdf');
                    let brochurePath = null;
                    if (fs.existsSync(path1)) brochurePath = path1;
                    else if (fs.existsSync(path2)) brochurePath = path2;
                    else if (fs.existsSync(path3)) brochurePath = path3;

                    if (brochurePath) {
                        await whatsappService.sendLocalDocument(
                            phoneNumber,
                            brochurePath,
                            'WeLe_AI_Course_Brochure.pdf',
                            '📄 Here is our complete course brochure!'
                        );
                        logger.info('✅ Welcome text + brochure sent to new contact', { phone: phoneNumber });
                    } else {
                        logger.error('❌ Brochure.pdf not found for new contact', { path1, path2, path3 });
                    }

                    // ── Zoho Cliq notification ─────────────────────────────
                    try {
                        const ZOHO_TOKEN = '1001.97ef6387ef6add290da512ed357053d8.f7c46b47f3c200434af4b4d01b1be29c';
                        const ZOHO_URL = `https://cliq.zoho.com/company/902162992/api/v2/channelsbyname/whatsappleads/message?zapikey=${ZOHO_TOKEN}`;
                        const now = new Date();
                        const istDate = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
                        const istTime = now.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
                        const cliqMsg = `🔔 *New WhatsApp Lead!*\n\n📱 Phone: +${phoneNumber}\n📅 Date: ${istDate}\n⏰ Time: ${istTime} (IST)\n💬 First Message: "${messageText?.substring(0, 100)}"\n\n✅ Welcome text + Brochure sent automatically.`;
                        await axios.post(ZOHO_URL, { text: cliqMsg });
                        logger.info('📱 Zoho Cliq new lead notification sent', { phone: phoneNumber });
                    } catch (cliqErr) {
                        logger.error('❌ Zoho Cliq notification failed', { error: cliqErr.message });
                    }

                    conversation.messages.push({
                        role: 'assistant',
                        content: '[Sent welcome text + Brochure.pdf]',
                        timestamp: new Date(),
                    });
                    await conversation.save();
                } catch (err) {
                    logger.error('❌ Failed to send welcome message to new contact', { phone: phoneNumber, error: err.message });
                }
                return { reply: '[Sent welcome message]', isInteractive: true };
            }

            // Priority order:
            // 1. Human escalation request
            // 2. WeLe knowledge / LLM answer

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

            // 2. WeLe Chatbot AI flow
            logger.info('🧠 Routing to LLM', { phone: phoneNumber, intent: intent.intent });
            const response = await this._handleWeleKnowledge(phoneNumber, lead, conversation);
            
            if (response && !response.isInteractive) {
                await whatsappService.sendText(phoneNumber, response.reply);
                conversation.messages.push({ role: 'assistant', content: response.reply, timestamp: new Date() });
                conversation.sentiment = response.sentiment || 'neutral';
                await conversation.save();
                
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
        if (interactiveId === 'contact_human') {
            await this._handleHumanEscalation(phoneNumber, lead, conversation, 'User requested human via button');
            return true;
        }

        if (interactiveId === 'speak_to_counselor' || (messageText && messageText.includes('Speak to Counselor'))) {
            await whatsappService.sendText(phoneNumber, 'Please contact our counselor directly at this number:\n\n📞 +91 9342335655\n\nThey will be happy to assist you!');
            
            conversation.messages.push({
                role: 'assistant',
                content: '[Sent Counselor Number +91 9342335655]',
                timestamp: new Date(),
            });
            await conversation.save();
            return true;
        }

        // Handle "View Course Brochure" button click
        const lowerInteractText = messageText ? messageText.toLowerCase() : '';
        const lowerInteractId = interactiveId ? interactiveId.toLowerCase() : '';
        logger.info('🔍 _handleInteractiveId check', { lowerInteractText, lowerInteractId, interactiveId, messageText });
        if (lowerInteractText.includes('view course brochure') || lowerInteractId.includes('brochure')) {
            logger.info('📄 Brochure button triggered', { phone: phoneNumber, messageText, interactiveId });
            try {
                // Try all possible paths and log each one for debugging
                const path1 = path.join(__dirname, '../assets/Brochure.pdf');
                const path2 = path.join(process.cwd(), 'src/assets/Brochure.pdf');
                const path3 = path.join(process.cwd(), 'assets/Brochure.pdf');

                logger.info('📂 Brochure path candidates', {
                    path1, exists1: fs.existsSync(path1),
                    path2, exists2: fs.existsSync(path2),
                    path3, exists3: fs.existsSync(path3),
                });

                let brochurePath = null;
                if (fs.existsSync(path1)) brochurePath = path1;
                else if (fs.existsSync(path2)) brochurePath = path2;
                else if (fs.existsSync(path3)) brochurePath = path3;

                if (!brochurePath) {
                    logger.error('❌ Brochure.pdf not found in any path', { path1, path2, path3 });
                    await whatsappService.sendText(phoneNumber,
                        '📄 Sorry, we are unable to send the brochure right now. Please contact us directly:\n\n📞 +91 9342335655\n📧 info@wele.in\n\nWe will share the brochure with you shortly!'
                    );
                } else {
                    logger.info('✅ Brochure found, sending...', { brochurePath });
                    await whatsappService.sendLocalDocument(
                        phoneNumber,
                        brochurePath,
                        'WeLe_AI_Course_Brochure.pdf',
                        'Here is the complete course brochure! 🚀 Let me know if you have any questions or need enrollment assistance.'
                    );
                    logger.info('✅ Brochure sent successfully', { phone: phoneNumber });
                }

                conversation.messages.push({
                    role: 'assistant',
                    content: '[Sent Course Brochure PDF]',
                    timestamp: new Date(),
                });
                await conversation.save();

                await AnalyticsEvent.create({
                    event_type: 'brochure_download',
                    phone_number: phoneNumber,
                    lead_id: lead._id,
                    data: { source: 'camp_template_button' },
                });
            } catch (err) {
                logger.error('❌ Failed to send brochure', { error: err.message, stack: err.stack, phone: phoneNumber });
                // Send fallback message so the user is never left hanging
                try {
                    await whatsappService.sendText(phoneNumber,
                        '📄 Sorry, we are having trouble sending the brochure right now. Please contact us:\n\n📞 +91 9342335655\n📧 info@wele.in\n\nWe will share the brochure with you shortly!'
                    );
                } catch (_) { /* best effort */ }
            }
            return true;
        }

        // Handle View Referrals button click
        if (interactiveId && interactiveId.startsWith('VIEW_REFS_')) {
            try {
                const referralCode = interactiveId.replace('VIEW_REFS_', '');
                const referrals = await EnrollmentLog.find({ referralCode, paymentStatus: 'SUCCESS' });
                
                if (referrals.length === 0) {
                    await whatsappService.sendText(phoneNumber, `Ah! You don't have any successful referrals yet for the code ${referralCode}. Keep sharing!`);
                } else {
                    let msgList = `📊 *Your Referral Stats for ${referralCode}*\n\n`;
                    msgList += `Total Referrals: *${referrals.length}*\n\n`;
                    msgList += `*List of Users:*\n`;
                    referrals.forEach((ref, idx) => {
                        msgList += `${idx + 1}. ${ref.learnerName} - ${ref.batchName}\n`;
                    });
                    
                    await whatsappService.sendText(phoneNumber, msgList);
                }

                conversation.messages.push({
                    role: 'assistant',
                    content: '[Sent Referral List]',
                    timestamp: new Date(),
                });
                await conversation.save();

                await AnalyticsEvent.create({
                    event_type: 'referral_list_viewed',
                    phone_number: phoneNumber,
                    lead_id: lead._id,
                    data: { referralCode },
                });
            } catch (err) {
                logger.error('❌ Failed to fetch referral list', { error: err.message, phone: phoneNumber });
            }
            return true;
        }

        return false;
    }

    async _handleCustomerSupport(phoneNumber) {
        const text = "You can reach our support team directly. How would you like to connect?\n\n📞 Call Us: +919043104868\n📧 Email: support@wele.in";
        await whatsappService.sendButtons(phoneNumber, text, [
            { id: 'contact_human', title: '👩‍💻 Connect to Agent' }
        ], 'Customer Support');
        return { reply: "[Sent support options]", isInteractive: true, intent: 'support', sentiment: 'neutral', confidence: 1 };
    }

    // ─── WeLe Knowledge: answer WeLe questions via LLM ─────────────────────
    async _handleWeleKnowledge(phoneNumber, lead, conversation) {
        const history = conversation.messages.slice(-8).map(m => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.content || '',
        })).filter(m => m.content && !m.content.startsWith('['));

        return llmService.generateSalesResponse(history, lead?.toObject ? lead.toObject() : lead);
    }

    // ─── Sales AI handler (fallback) ───────────────
    async _handleSalesAI(phoneNumber, lead, conversation) {
        return this._handleWeleKnowledge(phoneNumber, lead, conversation);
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
