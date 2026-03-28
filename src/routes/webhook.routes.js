// ============================================
// WeLe EdTech - WhatsApp Webhook Routes
// ============================================
import { Router } from 'express';
import config from '../config/index.js';
import orchestrator from '../services/orchestrator.js';
import logger from '../utils/logger.js';
import Conversation from '../models/Conversation.js';
import axios from 'axios';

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
