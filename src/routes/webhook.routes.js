// ============================================
// WeLe EdTech - WhatsApp Webhook Routes
// ============================================
import { Router } from 'express';
import config from '../config/index.js';
import orchestrator from '../services/orchestrator.js';
import logger from '../utils/logger.js';
import Conversation from '../models/Conversation.js';
import CommentLead from '../models/CommentLead.js';
import Lead from '../models/Lead.js';
import axios from 'axios';
import path from 'path';

const ZOHO_TOKEN = '1001.97ef6387ef6add290da512ed357053d8.f7c46b47f3c200434af4b4d01b1be29c';
const ZOHO_URL = `https://cliq.zoho.com/company/902162992/api/v2/channelsbyname/whatsappleads/message?zapikey=${ZOHO_TOKEN}`;

async function sendZohoCliqNotification(phoneNumber, message) {
    try {
        const now = new Date();
        const istDate = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
        const istTime = now.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });

        const cliqMsg = `🔔 New Warm Lead Alert!

Phone Number: +${phoneNumber}
Date: ${istDate}
Time: ${istTime} (IST)

${message}`;

        await axios.post(ZOHO_URL, { text: cliqMsg });
        logger.info('📱 Zoho Cliq warm lead notification sent', { phone: phoneNumber });
    } catch (err) {
        logger.error('❌ Failed to send Zoho Cliq notification', { error: err.message });
    }
}

const router = Router();

// ─── Webhook Verification (GET) ─────────────────────
router.get('/webhook', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (mode === 'subscribe' && token === config.whatsapp.verifyToken) {
        logger.info('✅ Webhook verified');
        return res.status(200).send(challenge);
    }
    logger.warn('❌ Webhook verification failed', { mode, token });
    return res.sendStatus(403);
});

// ─── Webhook Handler (POST) ─────────────────────────
router.post('/webhook', async (req, res) => {
    // Always respond 200 immediately to WhatsApp
    res.sendStatus(200);

    try {
        const body = req.body;
        const io = req.app.get('io');

        // 🟢 1. Handle Instagram & Facebook Comments (Real-time)
        if (body.object === 'instagram' || body.object === 'page') {
            const entries = body.entry || [];
            for (const entry of entries) {
                const changes = entry.changes || [];
                for (const change of changes) {
                    // Handle Facebook Lead Forms
                    if (change.field === 'leadgen') {
                        try {
                            const leadgenId = change.value.leadgen_id;
                            if (leadgenId) {
                                logger.info('🎯 New Facebook LeadGen received', { leadgenId });
                                
                                const leadUrl = `https://graph.facebook.com/${config.whatsapp.apiVersion}/${leadgenId}?access_token=${config.facebook.accessToken}`;
                                const leadRes = await axios.get(leadUrl);
                                const fieldData = leadRes.data.field_data || [];
                                
                                    let phone = null;
                                    let name = null;
                                    let email = 'N/A';
                                    let status = 'N/A';
                                    let startTime = 'N/A';
                                    
                                    for (const field of fieldData) {
                                        const fName = field.name.toLowerCase();
                                        const val = field.values[0] || 'N/A';

                                        if ((fName.includes('phone') || fName.includes('mobile') || fName.includes('contact') || fName.includes('whatsapp'))) {
                                            phone = val;
                                        } else if ((fName.includes('name') || fName.includes('first_name') || fName.includes('full_name'))) {
                                            name = val;
                                        } else if (fName.includes('email')) {
                                            email = val;
                                        } else if (fName.includes('current_status') || fName.includes('status')) {
                                            status = val;
                                        } else if (fName.includes('start') || fName.includes('when')) {
                                            startTime = val;
                                        }
                                    }
                                    
                                    if (phone && phone !== 'N/A') {
                                        phone = phone.replace(/[^0-9]/g, ''); // Ensure only numbers
                                        phone = phone.replace(/^0+/, ''); // Remove any leading zeros
                                        
                                        if (phone.length === 10) {
                                            phone = '91' + phone;
                                        }

                                        logger.info('📱 Sending april_camp template to new FB lead', { phone, name });
                                        
                                        const whatsappService = (await import('../services/whatsapp.service.js')).default;
                                        
                                        // 📄 Upload and Attach Brochure as Header
                                        let components = [];
                                        try {
                                            const brochurePath = path.join(process.cwd(), 'src', 'assets', 'Brochure.pdf');
                                            const mediaId = await whatsappService.uploadLocalFile(brochurePath, 'application/pdf', 'WeLe_Brochure.pdf');
                                            components.push({
                                                type: 'header',
                                                parameters: [
                                                    {
                                                        type: 'document',
                                                        document: { id: mediaId, filename: 'WeLe_Brochure.pdf' }
                                                    }
                                                ]
                                            });
                                        } catch (mediaErr) {
                                            logger.error('❌ Failed to upload brochure for template', { error: mediaErr.message });
                                        }

                                        await whatsappService.sendTemplate(phone, 'april_camp', 'en', components);

                                        // Save the Lead
                                        await Lead.findOneAndUpdate(
                                            { phone_number: phone },
                                            {
                                                phone_number: phone,
                                                wa_id: phone,
                                                name: name || 'LeadGen User',
                                                email: email !== 'N/A' ? email : undefined,
                                                lead_tag: 'warm',
                                                lead_score: 25,
                                                source: 'facebook_ad',
                                                first_interaction: new Date(),
                                                last_interaction: new Date(),
                                                funnel_stage: 'interest',
                                                metadata: { status, startTime }
                                            },
                                            { upsert: true, new: true }
                                        );

                                        // ── Notify Zoho Cliq with IST Date/Time ──
                                        const now = new Date();
                                        const istDate = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
                                        const istTime = now.toLocaleTimeString('en-US', { 
                                            timeZone: 'Asia/Kolkata', 
                                            hour: '2-digit', 
                                            minute: '2-digit', 
                                            hour12: true 
                                        });

                                        const cliqMsg = `🌟 *New Facebook Lead Alert!*\n\n` +
                                            `👤 *Name:* ${name || 'N/A'}\n` +
                                            `📱 *Phone:* +${phone}\n` +
                                            `📧 *Email:* ${email}\n` +
                                            `🎓 *Status:* ${status}\n` +
                                            `⏳ *Start Timing:* ${startTime}\n` +
                                            `📝 *Form:* April_Campaign\n\n` +
                                            `📅 *Received:* ${istDate} | ${istTime} (IST)\n\n` +
                                            `✅ *Action:* april_camp template sent automatically.`;

                                        await sendZohoCliqNotification(phone, cliqMsg);
                                    } else {
                                        logger.warn('⚠️ No phone number found in lead data', { leadgenId, fieldData });
                                    }
                            }
                        } catch (err) {
                            logger.error('❌ Failed to process leadgen webhook', { error: err.response?.data || err.message });
                        }
                    }

                    // Instagram field is 'comments', Facebook field is 'feed'
                    if (change.field === 'comments' || change.field === 'feed') {
                        const value = change.value;
                        if (!value || value.verb === 'remove') continue; // Skip deletions

                        // Extract data
                        const commentId = value.id || value.comment_id;
                        const message = value.text || value.message;
                        const userName = value.from?.name || value.from?.username || 'Unknown User';
                        const userId = value.from?.id || 'hidden';
                        
                        // Handle FB page_id_post_id vs IG media_id
                        let postId = value.id?.split('_')[0] || value.post_id || value.media?.id;

                        if (commentId && message) {
                            // Skip internal account comments (wele.intellitech)
                            if (userName.toLowerCase().includes('wele.intellitech') || userId.includes('17841477964597576') || userId.toLowerCase().includes('wele.intellitech')) {
                                continue;
                            }

                            logger.info(`✨ Real-time Comment Detected`, { platform: body.object, userName, message: message.substring(0, 50) });
                            
                            await CommentLead.findOneAndUpdate(
                                { comment_id: commentId },
                                {
                                    user_id: userId,
                                    user_name: userName,
                                    message: message,
                                    post_id: postId,
                                    created_time: new Date()
                                },
                                { upsert: true, new: true }
                            );

                            // Notify frontend to refresh comments table
                            if (io) io.emit('comment_received', { post_id: postId });

                            // Send Notification to Zoho Cliq
                            if (body.object === 'instagram') {
                                try {
                                    const now = new Date();
                                    const istDate = now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
                                    const istTime = now.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });

                                    const cliqMsg = `*Instagram*\n*user name:* ${userName}\n*user ID:* ${userId}\n*Date:* ${istDate}\n*Time:* ${istTime}\n*comment:* ${message}`;
                                    
                                    const ZOHO_TOKEN = '1001.97ef6387ef6add290da512ed357053d8.f7c46b47f3c200434af4b4d01b1be29c';
                                    const ZOHO_URL = `https://cliq.zoho.com/company/902162992/api/v2/channelsbyname/whatsappleads/message?zapikey=${ZOHO_TOKEN}`;

                                    await axios.post(ZOHO_URL, {
                                        text: cliqMsg
                                    });
                                    logger.info('📱 Zoho Cliq notification sent for Instagram comment');
                                } catch (cliqErr) {
                                    logger.error('❌ Failed to send Zoho Cliq notification', { error: cliqErr.message });
                                }
                            }
                        }
                    }
                }
            }
            return;
        }

        // 🔵 2. Handle WhatsApp Messages
        if (body.object !== 'whatsapp_business_account') return;

        const entries = body.entry || [];
        for (const entry of entries) {
            const changes = entry.changes || [];
            for (const change of changes) {
                if (change.field !== 'messages') continue;

                const value = change.value;

                // Handle message statuses (sent, delivered, read, failed)
                if (value.statuses) {
                    for (const status of value.statuses) {
                        const { id: messageId, status: deliveryStatus, recipient_id } = status;
                        logger.debug('📋 Status update', { messageId, deliveryStatus, recipient_id });

                        // Only update known delivery statuses
                        if (['sent', 'delivered', 'read', 'failed'].includes(deliveryStatus)) {
                            try {
                                await Conversation.updateOne(
                                    { 'messages.message_id': messageId },
                                    { $set: { 'messages.$.delivery_status': deliveryStatus } }
                                );

                                // Import Campaign at top? Let's assume it's imported or we need to import it. Wait! Campaign is NOT uploaded. Let's make sure it's imported at top.
                                await import('../models/Campaign.js').then(({ default: Campaign }) => {
                                    return Campaign.updateOne(
                                        { 'recipients.message_id': messageId },
                                        { $set: { 'recipients.$.status': deliveryStatus } }
                                    );
                                }).catch(e => logger.warn('Failed to update Campaign on webhook', { error: e.message }));
                            } catch (err) {
                                logger.warn('⚠️ Could not update delivery_status', { messageId, err: err.message });
                            }
                        }
                    }
                    continue;
                }

                // Handle incoming messages
                const messages = value.messages || [];
                const contacts = value.contacts || [];

                for (const message of messages) {
                    const phoneNumber = message.from;
                    const waId = contacts?.[0]?.wa_id || phoneNumber;
                    const profileName = contacts?.[0]?.profile?.name || '';

                    let messageText = '';
                    let messageType = message.type;
                    let interactiveId = null;

                    switch (message.type) {
                        case 'text':
                            messageText = message.text?.body || '';
                            break;
                        case 'interactive':
                            if (message.interactive?.type === 'button_reply') {
                                messageText = message.interactive.button_reply.title;
                                interactiveId = message.interactive.button_reply.id;
                            } else if (message.interactive?.type === 'list_reply') {
                                messageText = message.interactive.list_reply.title;
                                interactiveId = message.interactive.list_reply.id;
                            }
                            break;
                        case 'button':
                            messageText = message.button?.text || '[button message]';
                            interactiveId = message.button?.payload || null;
                            break;
                        case 'image':
                        case 'document':
                        case 'audio':
                        case 'video':
                            const media = message[message.type];
                            messageText = media?.caption || `[${message.type} received]`;
                            break;
                        default:
                            messageText = `[${message.type} message]`;
                    }

                    if (!messageText) continue;

                    logger.info('📥 Message received', {
                        from: phoneNumber,
                        name: profileName,
                        type: messageType,
                        text: messageText.substring(0, 100),
                    });

                    // ─── NEW CONTACT HANDLER ─────────────────────────────────────────────
                    // Check if this is a new lead (no existing conversation)
                    const existingConversation = await Conversation.findOne({ phone_number: phoneNumber });
                    const existingLead = await Lead.findOne({ phone_number: phoneNumber });
                    
                    const isNewContact = !existingConversation && !existingLead;
                    
                    if (isNewContact && message.type === 'text') {
                        logger.info('🆕 New WhatsApp contact detected', { phone: phoneNumber });

                        // Save as warm lead in database
                        try {
                            const newLead = await Lead.findOneAndUpdate(
                                { phone_number: phoneNumber },
                                {
                                    phone_number: phoneNumber,
                                    wa_id: waId || phoneNumber,
                                    name: profileName || 'Learner',
                                    lead_tag: 'warm',
                                    lead_score: 15,
                                    source: 'whatsapp',
                                    first_interaction: new Date(),
                                    last_interaction: new Date(),
                                    funnel_stage: 'interest',
                                },
                                { upsert: true, new: true }
                            );
                            logger.info('💾 New warm lead saved', { phone: phoneNumber, leadId: newLead._id });
                            
                            // Send Zoho Cliq notification
                            await sendZohoCliqNotification(phoneNumber, "Someone enquiry about our course, kindly check with him.");
                        } catch (leadErr) {
                            logger.error('❌ Failed to save new lead', { phone: phoneNumber, error: leadErr.message });
                        }
                    }
                    // ─── END NEW CONTACT HANDLER ─────────────────────────────────────────

                    // Process through orchestrator
                    await orchestrator.handleIncomingMessage(
                        phoneNumber, messageText, message.id, waId, interactiveId, messageType,
                        ['image', 'document', 'audio', 'video'].includes(messageType) ? message[message.type] : null
                    );
                }
            }
        }
    } catch (err) {
        logger.error('❌ Webhook processing error', { error: err.message, stack: err.stack });
    }
});

export default router;
