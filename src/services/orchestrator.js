// ============================================
// WeLe EdTech - Conversation Orchestrator
// Routes messages to Sales AI, RAG AI, FAQ, or Human
// ============================================
import { v4 as uuidv4 } from 'uuid';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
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

// ESM-compatible __dirname (not available natively in ES modules)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);


class ConversationOrchestrator {
    // ─── Main message handler ─────────────────────────
    async handleIncomingMessage(phoneNumber, messageText, messageId, waId, interactiveId = null, messageType = 'text', media = null) {
        try {
            // Mark as read
            if (messageId) await whatsappService.markAsRead(messageId);

            // Track analytics
            await AnalyticsEvent.create({
                event_type: 'message_received',
                phone_number: phoneNumber,
                data: { message: messageText?.substring(0, 200) },
            });

            // Get or create lead
            const lead = await crmEngine.getOrCreateLead(phoneNumber, waId);

            // Get or create conversation session
            const conversation = await this._getOrCreateSession(phoneNumber, lead._id);

            // Always store user message first (before any routing)
            const messageToStore = {
                role: 'user',
                content: messageText,
                message_id: messageId,
                timestamp: new Date(),
                message_type: messageType,
            };

            // If this is a media message, process and store the media
            if (media && media.id && ['image', 'document', 'audio', 'video'].includes(messageType)) {
                try {
                    // Step 1: Get the temporary download URL from Meta Graph API
                    const mediaRes = await axios.get(
                        `https://graph.facebook.com/${config.whatsapp.apiVersion}/${media.id}`,
                        {
                            headers: {
                                'Authorization': `Bearer ${config.whatsapp.accessToken}`,
                            },
                        }
                    );

                    const downloadUrl = mediaRes.data.url;
                    logger.info(`📥 Media download URL fetched`, { messageType, mediaId: media.id, downloadUrl });

                    // Step 2: Download the actual binary — MUST include Authorization header
                    const mediaResponse = await axios.get(downloadUrl, {
                        responseType: 'arraybuffer',  // use arraybuffer for reliable binary handling
                        headers: {
                            'Authorization': `Bearer ${config.whatsapp.accessToken}`,
                        },
                        timeout: 30000,
                    });

                    // Determine file extension from mime type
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

                    // Generate filename — prefer what WhatsApp told us, otherwise derive from messageId
                    const fileName = media.filename || `${messageId}${extension}`;
                    const localFileName = `${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

                    // Save to /public/uploads (served by Express static)
                    // __dirname = src/services  →  ../../public/uploads = <project-root>/public/uploads
                    const uploadsDir = path.join(__dirname, '../../public/uploads');
                    if (!fs.existsSync(uploadsDir)) {
                        fs.mkdirSync(uploadsDir, { recursive: true });
                    }

                    const filePath = path.join(uploadsDir, localFileName);
                    fs.writeFileSync(filePath, Buffer.from(mediaResponse.data));

                    logger.info(`✅ Media saved locally`, { filePath, size: mediaResponse.data.byteLength });

                    // Store the relative URL (Vite proxy / Express static both serve /api/uploads/*)
                    messageToStore.metadata = {
                        media_url: `/api/uploads/${localFileName}`,
                        filename: media.filename || fileName,
                        mime_type: mimeType,
                    };
                } catch (mediaError) {
                    logger.warn(`⚠️ Failed to process ${messageType} media:`, { 
                        error: mediaError.message,
                        status: mediaError.response?.status,
                        data: mediaError.response?.data,
                    });
                    // Continue without media — message stored with just text
                }
            }

            conversation.messages.push(messageToStore);
            conversation.unread_count = (conversation.unread_count || 0) + 1;
            conversation.last_message_at = new Date();
            await conversation.save();


            // 2. Interactive Button/List ID Check
            if (interactiveId) {
                const handled = await this._handleInteractiveId(phoneNumber, lead, conversation, interactiveId, messageText);
                if (handled) return;
            }

            // Detect intent
            const intent = await llmService.detectIntent(messageText);
            logger.info('🧠 Intent detected', { phone: phoneNumber, intent: intent.intent, confidence: intent.confidence });

            // Update lead score from intent
            const scoreDelta = crmEngine.getScoreDelta(intent.intent);
            if (scoreDelta) await crmEngine.updateLeadScore(phoneNumber, scoreDelta);

            // Route message
            const route = lead.ai_reply_enabled === false ? 'paused' : this._determineRoute(messageText, intent, lead);
            conversation.routed_to = route;
            conversation.detected_intents.push(intent.intent);
            await conversation.save();

            if (lead.ai_reply_enabled === false) {
                logger.info('⏸️ AI reply is disabled for this lead', { phone: phoneNumber });
                return;
            }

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

            // Send response
            if (response && !response.isInteractive) {
                await whatsappService.sendText(phoneNumber, response.reply);


                // Store assistant message
                conversation.messages.push({
                    role: 'assistant', content: response.reply, timestamp: new Date(),
                });
                conversation.sentiment = response.sentiment || 'neutral';
                await conversation.save();

                // Update CRM from AI
                if (response.detected_info) {
                    await crmEngine.updateLeadFromAI(phoneNumber, response.detected_info, response);
                }

                // Handle suggested actions
                await this._handleSuggestedAction(phoneNumber, lead, response);

                // Track response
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

        // Human escalation triggers
        if (lowerMsg === 'agent' || lowerMsg === 'human' || lowerMsg.includes('talk to someone'))
            return 'human_agent';


        if (intent.intent === 'customer_support' || intent.intent === 'agent_request' || intent.intent === 'complaint') {
            return 'customer_support';
        }


        // RAG for technical / course-specific queries
        if (intent.intent === 'technical_question' || intent.intent === 'course_inquiry')
            return 'rag_ai';

        // Default to sales AI
        return 'sales_ai';
    }

    // ─── Interactive ID Handler ─────────────────────────
    async _handleInteractiveId(phoneNumber, lead, conversation, interactiveId, messageText) {
        if (interactiveId === 'contact_human') {
            await this._handleHumanEscalation(phoneNumber, lead, conversation, 'User requested human via button');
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

    // ─── Sales AI handler ─────────────────────────────
    async _handleSalesAI(phoneNumber, lead, conversation) {
        const history = conversation.messages.slice(-10).map(m => ({
            role: m.role, content: m.content,
        }));
        return llmService.generateSalesResponse(history, lead.toObject());
    }

    // ─── RAG handler ──────────────────────────────────
    async _handleRAG(phoneNumber, lead, conversation, query) {
        const ragResult = await ragService.getRAGResponse(query);
        if (ragResult?.context) {
            const history = [
                ...conversation.messages.slice(-6).map(m => ({ role: m.role, content: m.content })),
                { role: 'system', content: `KNOWLEDGE BASE CONTEXT:\n${ragResult.context}\n\nUse this to answer accurately. If the context doesn't answer the question, use your general knowledge and relate to WeLe courses.` },
            ];
            return llmService.generateSalesResponse(history, lead.toObject());
        }
        return this._handleSalesAI(phoneNumber, lead, conversation);
    }


    // ─── Human escalation ─────────────────────────────
    async _handleHumanEscalation(phoneNumber, lead, conversation, reason) {
        conversation.escalated = true;
        conversation.escalation_reason = reason;
        conversation.status = 'escalated';
        await conversation.save();

        lead.needs_human = true;
        lead.human_handoff_reason = reason;
        await lead.save();

        // Notify admin
        const adminMsg = `🚨 Human Escalation Required!\n\n📱 Phone: ${phoneNumber}\n👤 Name: ${lead.name || 'Unknown'}\n🔄 Reason: ${reason}\n📊 Lead Score: ${lead.lead_score}\n\nPlease respond to this lead ASAP.`;
        try { await whatsappService.sendText(config.adminPhone, adminMsg); } catch (e) { /* skip */ }

        await AnalyticsEvent.create({
            event_type: 'human_escalation',
            phone_number: phoneNumber,
            lead_id: lead._id,
            data: { reason },
        });

        return {
            reply: "I understand you'd like to speak with a counselor! 🙋‍♂️\n\nI'm connecting you with our career advisor right now. They'll reach out within the next few minutes.\n\nIn the meantime, is there anything specific you'd like them to address?",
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
                case 'invite_masterclass':
                    await whatsappService.sendButtons(phoneNumber,
                        '🎓 We have an upcoming free masterclass! Would you like to register?',
                        [{ id: 'register_yes', title: 'Yes, Register!' }, { id: 'register_no', title: 'Not now' }],
                        'Free Masterclass', 'Limited seats available'
                    );
                    break;
                case 'send_brochure':
                    // Placeholder for document sending
                    break;
                case 'enroll':
                    await whatsappService.sendButtons(phoneNumber,
                        '🎉 Ready to start your learning journey? Choose an option:',
                        [{ id: 'enroll_now', title: 'Enroll Now' }, { id: 'talk_counselor', title: 'Talk to Advisor' }],
                        'Enrollment', 'WeLe EdTech'
                    );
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
