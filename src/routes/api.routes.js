// ============================================
// WeLe EdTech - API Routes (CRM & Admin)
// ============================================
import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import axios from 'axios';
import { fileURLToPath } from 'url';
import Lead from '../models/Lead.js';
import Campaign from '../models/Campaign.js';
import Conversation from '../models/Conversation.js';
import AnalyticsEvent from '../models/AnalyticsEvent.js';
import WhatsAppLead from '../models/WhatsAppLead.js';
import CommentLead from '../models/CommentLead.js';
import InstaAdLead from '../models/InstaAdLead.js';
import googleSheetsService from '../services/google.sheets.service.js';
import crmEngine from '../services/crm.engine.js';
import facebookService from '../services/facebook.service.js';
import campaignEngine from '../services/campaign.engine.js';
import schedulerEngine from '../services/scheduler.engine.js';
import whatsappService from '../services/whatsapp.service.js';
import logger from '../utils/logger.js';
import config from '../config/index.js';
import { parse as parseCsv } from 'csv-parse/sync';
import ExcelJS from 'exceljs';

// ─── Templates Definition for Bulk Send ───────────────
export const TEMPLATES = [
    {
        id: '1',
        name: 'hello_world',
        language: 'en',
        variables: []
    }
];

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = Router();

// Multer: store files in memory (no disk), max 30MB
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 30 * 1024 * 1024 } });

// Helper: get WhatsApp media type from MIME
function getMediaType(mimeType) {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    return 'document';
}

// Helper: remap MIME types unsupported by Meta to supported equivalents
// Chrome records audio as audio/webm;codecs=opus — Meta doesn't accept webm,
// but the OPUS stream inside is identical to ogg/opus which Meta DOES accept.
function remapMimeForMeta(mimeType, filename) {
    if (mimeType.startsWith('audio/webm')) {
        return {
            mimeType: 'audio/ogg',
            filename: filename.replace(/\.webm$/i, '.ogg').replace(/\.weba$/i, '.ogg') || 'voice.ogg',
        };
    }
    return { mimeType, filename };
}

// ─── Health Check ───────────────────────────────────
router.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'WeLe WhatsApp Automation', uptime: process.uptime() });
});

// ─── System Settings ────────────────────────────────
import orchestrator from '../services/orchestrator.js';

router.get('/settings/ai', (req, res) => {
    res.json({ success: true, ai_enabled: orchestrator.isGlobalAiEnabled });
});

router.post('/settings/ai', (req, res) => {
    const { ai_enabled } = req.body;
    if (typeof ai_enabled !== 'boolean') return res.status(400).json({ success: false, error: 'ai_enabled must be boolean' });
    orchestrator.setGlobalAi(ai_enabled);
    res.json({ success: true, ai_enabled: orchestrator.isGlobalAiEnabled });
});

// ─── Dashboard Stats ────────────────────────────────
router.get('/dashboard', async (req, res) => {
    try {
        const stats = await crmEngine.getDashboardStats();
        res.json({ success: true, data: stats });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ═════════════════════════════════════════════════════
// LEADS
// ═════════════════════════════════════════════════════
router.get('/leads', async (req, res) => {
    try {
        const { tag, segment, page = 1, limit = 20 } = req.query;
        const filter = {};
        if (tag) filter.lead_tag = tag;
        if (segment) filter.segment = segment;
        const leads = await Lead.find(filter)
            .sort({ lead_score: -1, updatedAt: -1 })
            .skip((page - 1) * limit).limit(parseInt(limit));
        const total = await Lead.countDocuments(filter);
        res.json({ success: true, data: leads, total, page: parseInt(page), pages: Math.ceil(total / limit) });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/leads/:phone', async (req, res) => {
    try {
        const lead = await Lead.findOne({ phone_number: req.params.phone });
        if (!lead) return res.status(404).json({ success: false, error: 'Lead not found' });
        const conversations = await Conversation.find({ phone_number: req.params.phone }).sort({ createdAt: -1 }).limit(5);
        res.json({ success: true, data: { lead, conversations } });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.put('/leads/:phone', async (req, res) => {
    try {
        const lead = await Lead.findOneAndUpdate({ phone_number: req.params.phone }, req.body, { new: true });
        res.json({ success: true, data: lead });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/leads/hot/all', async (req, res) => {
    try {
        const leads = await crmEngine.getHotLeads();
        res.json({ success: true, data: leads });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ═════════════════════════════════════════════════════
// TEMPLATES
// ═════════════════════════════════════════════════════
router.get('/templates', async (req, res) => {
    try {
        if (req.query.refresh === '1') {
            whatsappService._templateCache = null;
            whatsappService._templateCacheTime = 0;
        }
        const statusFilter = req.query.status || 'APPROVED';
        const templates = await whatsappService.getTemplates(statusFilter);
        res.json({ success: true, data: templates });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.delete('/templates/:name', async (req, res) => {
    try {
        const { name } = req.params;
        if (!name) return res.status(400).json({ success: false, error: 'name query is required' });
        
        await whatsappService.deleteTemplate(name);
        res.json({ success: true, message: `Template ${name} deleted successfully` });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post('/templates', async (req, res) => {
    try {
        const { name, language, category, components } = req.body;

        if (!name || !language || !category || !components) {
            return res.status(400).json({ success: false, error: 'name, language, category, and components are required' });
        }

        // Basic validation: name must be lowercase + underscores, max 512 chars
        if (!/^[a-z0-9_]{1,512}$/.test(name)) {
            return res.status(400).json({
                success: false,
                error: 'Template name must be lowercase with underscores only, no spaces or special characters (max 512 chars)',
            });
        }

        // Body component is required
        const bodyComponent = components.find(c => c.type === 'BODY');
        if (!bodyComponent || !bodyComponent.text) {
            return res.status(400).json({ success: false, error: 'A BODY component with text is required' });
        }

        const result = await whatsappService.createTemplate({ name, language, category, components });
        res.status(201).json({ success: true, data: result });
    } catch (err) {
        const metaError = err.response?.data?.error?.message || err.message;
        res.status(500).json({ success: false, error: metaError });
    }
});

// ═════════════════════════════════════════════════════
// CAMPAIGNS — Static routes MUST be before /:id routes
// ═════════════════════════════════════════════════════
router.get('/campaigns', async (req, res) => {
    try {
        const campaigns = await campaignEngine.listCampaigns(req.query.status || null);
        res.json({ success: true, data: campaigns });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.post('/campaigns', async (req, res) => {
    try {
        const campaign = await campaignEngine.createCampaign(req.body);
        res.status(201).json({ success: true, data: campaign });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ⚠️ MUST be before /campaigns/:id routes or Express reads 'bulk-upload' as :id
router.post('/campaigns/bulk-upload', upload.single('file'), async (req, res) => {
    try {
        const { template_name, media_id, media_url } = req.body;
        const file = req.file;

        if (!file || !template_name) return res.status(400).json({ success: false, error: 'CSV file and template_name are required' });

        const allTemplates = await whatsappService.getTemplates();
        const templateInfo = allTemplates.find(t => t.name === template_name);
        if (!templateInfo) return res.status(400).json({ success: false, error: `Template '${template_name}' not found or not approved in Meta` });

        // Parse CSV
        const records = parseCsv(file.buffer, { columns: true, skip_empty_lines: true });

        logger.info(`Bulk upload triggered! CSV rows parsed: ${records.length}`, { template_name });

        if (records.length === 0) return res.status(400).json({ success: false, error: 'Empty CSV file' });

        const firstRowKeys = Object.keys(records[0]).map(k => k.trim());
        if (!firstRowKeys.includes('phone_number')) return res.status(400).json({ success: false, error: 'Missing phone_number column' });

        for (const v of templateInfo.variables) {
            if (!firstRowKeys.includes(v)) return res.status(400).json({ success: false, error: `Missing required column from CSV header: ${v}` });
        }

        // Create campaign record
        const campaign = await Campaign.create({
            name: `CSV Bulk: ${template_name} - ${new Date().toISOString()}`,
            template_name,
            template_language: templateInfo.language,
            segment: 'custom',
            status: 'sending',
            total_recipients: records.length,
            target_phones: records.map(r => String(r['phone_number']).trim()),
            created_by: 'admin',
        });

        // Process recipients in series with a small delay to avoid rate limiting
        const recipientResults = [];
        for (const row of records) {
            const phone = String(row['phone_number']).trim();
            const name = String(row['name'] || row['User name'] || row['username'] || 'Unknown');

            // Build components array — header (if image/video/document template) then body
            const components = [];

            if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(templateInfo.headerFormat)) {
                if (media_id) {
                    const mediaType = templateInfo.headerFormat.toLowerCase();
                    components.push({
                        type: 'header',
                        parameters: [{ type: mediaType, [mediaType]: { id: media_id } }]
                    });
                }
            }

            if (templateInfo.variables.length > 0) {
                components.push({
                    type: 'body',
                    parameters: templateInfo.variables.map(v => ({ type: 'text', text: String(row[v] || '').replace(/[\r\n]+/g, ' ').trim() }))
                });
            }

            let messageId = null;
            let deliveryStatus = 'failed';

            try {
                const result = await whatsappService.sendTemplate(phone, template_name, templateInfo.language, components);
                messageId = result?.messages?.[0]?.id || null;
                deliveryStatus = 'sent';

                // ── Save to Conversation so it shows in Inbox ──
                try {
                    let conversation = await Conversation.findOne({ phone_number: phone }).sort({ createdAt: -1 });
                    if (!conversation) {
                        conversation = await Conversation.create({
                            phone_number: phone,
                            session_id: `${phone}_${Date.now()}`,
                            status: 'active',
                        });
                    }

                    // Create meaningful content for bulk template messages
                    let bulkContent = `[Bulk Template: ${template_name}]`;
                    // Note: In bulk send, we don't have easy access to the variable values per recipient
                    // but we know it's a bulk operation
                    bulkContent += `\n[Bulk Send]`;
                    if (campaign._id) {
                        bulkContent += `\nCampaign ID: ${campaign._id}`;
                    }

                    let metadataObj = {
                        manual: true,
                        sent_by: 'bulk',
                        template_name,
                        campaign_id: campaign._id,
                        template_header_format: templateInfo.headerFormat,
                        template_body: templateInfo.preview || ''
                    };
                    if (media_url) {
                        metadataObj.template_header_url = media_url;
                    } else if (templateInfo.headerFormat === 'IMAGE') {
                        // Fallback in case old CSV syntax uploaded
                        const imageUrl = String(row['image_url'] || '').trim();
                        if (imageUrl) metadataObj.template_header_url = imageUrl;
                    }

                    conversation.messages.push({
                        role: 'assistant',
                        content: bulkContent,
                        timestamp: new Date(),
                        message_type: 'template',
                        message_id: messageId,
                        delivery_status: 'sent',
                        metadata: metadataObj,
                    });
                    conversation.last_message_at = new Date();
                    await conversation.save();
                } catch (saveErr) {
                    logger.warn(`Could not save bulk message to inbox for ${phone}`, { error: saveErr.message });
                }

            } catch (err) {
                logger.error(`CSV Bulk failed for ${phone}`, { error: err.response?.data || err.message });
            }

            recipientResults.push({ phone_number: phone, name, status: deliveryStatus, message_id: messageId });
            // Small pause between messages to stay safe with Meta rate limits
            await new Promise(resolve => setTimeout(resolve, 150));
        }

        const successes = recipientResults.filter(r => r.status === 'sent').length;
        const failures = recipientResults.filter(r => r.status === 'failed').length;

        campaign.delivered = successes;
        campaign.failed = failures;
        campaign.status = 'sent';
        campaign.recipients = recipientResults;
        await campaign.save();

        // Generate Excel report
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Dispatch Report');
        worksheet.columns = [
            { header: 'Date', key: 'date', width: 12 },
            { header: 'Time (IST)', key: 'time', width: 15 },
            { header: 'User Name', key: 'name', width: 20 },
            { header: 'Phone Number', key: 'phone', width: 15 },
            { header: 'Status', key: 'status', width: 12 },
        ];

        const now = new Date();
        const optionsDate = { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' };
        const optionsTime = { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };
        const formattedDate = new Intl.DateTimeFormat('en-IN', optionsDate).format(now);
        const formattedTime = new Intl.DateTimeFormat('en-IN', optionsTime).format(now);

        recipientResults.forEach(r => {
            worksheet.addRow({
                date: formattedDate,
                time: formattedTime,
                name: r.name,
                phone: r.phone_number,
                status: r.status === 'sent' ? 'Sent' : 'Failed'
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument/spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="dispatch_report_${template_name}.xlsx"`);
        res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        logger.error('Bulk upload route error', { error: err.message });
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post('/campaigns/:id/execute', async (req, res) => {
    try {
        const result = await campaignEngine.executeCampaign(req.params.id);
        res.json({ success: true, data: result });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.post('/campaigns/:id/schedule', async (req, res) => {
    try {
        const { scheduled_at } = req.body;
        const result = await campaignEngine.scheduleCampaign(req.params.id, new Date(scheduled_at));
        res.json({ success: true, data: result });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/campaigns/:id/analytics', async (req, res) => {
    try {
        const data = await campaignEngine.getCampaignAnalytics(req.params.id);
        res.json({ success: true, data });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.get('/campaigns/:id/delivery-report', async (req, res) => {
    try {
        const campaign = await Campaign.findById(req.params.id);
        if (!campaign) return res.status(404).json({ success: false, error: 'Campaign not found' });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Delivery Report');
        worksheet.columns = [
            { header: 'Date', key: 'date', width: 12 },
            { header: 'Time (IST)', key: 'time', width: 15 },
            { header: 'User Name', key: 'name', width: 20 },
            { header: 'Phone Number', key: 'phone', width: 15 },
            { header: 'Status', key: 'status', width: 15 },
        ];

        const now = new Date();
        const optionsDate = { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' };
        const optionsTime = { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true };
        const formattedDate = new Intl.DateTimeFormat('en-IN', optionsDate).format(now);
        const formattedTime = new Intl.DateTimeFormat('en-IN', optionsTime).format(now);

        // Handle older campaigns that used target_phones without detailed recipient arrays
        const reportingData = (campaign.recipients && campaign.recipients.length > 0) 
            ? campaign.recipients 
            : (campaign.target_phones || []).map(phone => ({
                phone_number: phone,
                name: 'Unknown (Old Schema)',
                status: 'sent'
            }));

        if (reportingData.length === 0) {
            worksheet.addRow({ date: formattedDate, time: formattedTime, name: 'No Recipient Data Found', phone: '-', status: '-' });
        } else {
            reportingData.forEach(r => {
                let statusLabel = 'Not Delivered';
                if (r.status === 'sent' || r.status === 'delivered' || r.status === 'read') {
                    statusLabel = 'Delivered';
                }

                worksheet.addRow({
                    date: formattedDate,
                    time: formattedTime,
                    name: r.name,
                    phone: r.phone_number,
                    status: statusLabel
                });
            });
        }

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument/spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="delivery_report_${campaign.template_name}.xlsx"`);
        res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ═════════════════════════════════════════════════════
// SCHEDULER
// ═════════════════════════════════════════════════════
router.post('/scheduler/masterclass', async (req, res) => {
    try {
        const { phone_number, masterclass_name, masterclass_time } = req.body;
        const events = await schedulerEngine.scheduleMasterclassReminders(
            phone_number, masterclass_name, new Date(masterclass_time)
        );
        res.json({ success: true, data: events });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

router.post('/scheduler/follow-up', async (req, res) => {
    try {
        const { phone_number, reason, delay_hours } = req.body;
        await schedulerEngine.scheduleFollowUp(phone_number, reason || 'general', delay_hours || 24);
        res.json({ success: true, message: 'Follow-up scheduled' });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ═════════════════════════════════════════════════════
// SEND DIRECT MESSAGE
// ═════════════════════════════════════════════════════
router.post('/send-message', async (req, res) => {
    try {
        const { phone_number, message, template_name, language, components, media_url } = req.body;
        let result;
        if (template_name) {
            // Pass language and components (variable values) if provided
            result = await whatsappService.sendTemplate(
                phone_number,
                template_name,
                language || 'en',
                components || []
            );
        } else {
            result = await whatsappService.sendText(phone_number, message);
        }

        // Save to conversation so it shows in the UI
        let conversation = await Conversation.findOne({ phone_number }).sort({ createdAt: -1 });
        if (!conversation) {
            conversation = await Conversation.create({
                phone_number,
                session_id: `${phone_number}_${Date.now()}`,
                status: 'active'
            });
        }
        const waMessageId = result?.messages?.[0]?.id || null;

        // Fetch templates to construct proper content display
        let content = message;
        let metadata = { manual: true, sent_by: 'agent', template_name };
        
        if (template_name) {
            const allTemplates = await whatsappService.getTemplates();
            const templateInfo = allTemplates.find(t => t.name === template_name);
            
            if (templateInfo) {
                // Body text — this is the actual readable content
                const bodyText = templateInfo.preview || '';
                content = bodyText || `[Template: ${template_name}]`;
                
                // Store body separately so MessageBubble can always show it
                metadata.template_body = bodyText;
                metadata.template_name = template_name;
                
                // Add buttons
                if (templateInfo.buttons && templateInfo.buttons.length > 0) {
                    metadata.template_buttons = templateInfo.buttons;
                }
                
                metadata.template_header_format = templateInfo.headerFormat;

                // Parse user-provided components
                if (components && components.length > 0) {
                    // Substitute variables in body
                    const bodyComponent = components.find(c => c.type === 'body');
                    if (bodyComponent && bodyComponent.parameters) {
                        bodyComponent.parameters.forEach((param, idx) => {
                            if (param.type === 'text') {
                                content = content.replace(new RegExp(`\\{\\{${idx + 1}\\}\\}`, 'g'), param.text);
                                metadata.template_body = metadata.template_body?.replace(new RegExp(`\\{\\{${idx + 1}\\}\\}`, 'g'), param.text);
                            }
                        });
                    }
                    
                    if (media_url) {
                        metadata.template_header_url = media_url;
                    } else {
                        // Extract header image/video URL if provided by the user
                        const headerComponent = components.find(c => c.type === 'header');
                        if (headerComponent && headerComponent.parameters && headerComponent.parameters.length > 0) {
                            const hParam = headerComponent.parameters[0];
                            if (hParam.type === 'image' && (hParam.image?.link || hParam.image?.id)) {
                                metadata.template_header_url = hParam.image.link || `[media_id: ${hParam.image.id}]`;
                            } else if (hParam.type === 'video' && (hParam.video?.link || hParam.video?.id)) {
                                metadata.template_header_url = hParam.video.link || `[media_id: ${hParam.video.id}]`;
                            } else if (hParam.type === 'document' && (hParam.document?.link || hParam.document?.id)) {
                                metadata.template_header_url = hParam.document.link || `[media_id: ${hParam.document.id}]`;
                            }
                        }
                    }
                }
            } else {
                content = `[Template: ${template_name}]`;
            }
        }

        conversation.messages.push({
            role: 'assistant',
            content: content,
            timestamp: new Date(),
            message_type: template_name ? 'template' : 'text',
            message_id: waMessageId,
            delivery_status: 'sent',
            metadata: metadata,
        });
        conversation.last_message_at = new Date();
        await conversation.save();
        res.json({ success: true, data: result });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ═════════════════════════════════════════════════════
// ANALYTICS
// ═════════════════════════════════════════════════════
router.get('/analytics/summary', async (req, res) => {
    try {
        const { days = 7 } = req.query;
        const since = new Date(); since.setDate(since.getDate() - parseInt(days));
        const [events, conversionRate, avgResponseTime] = await Promise.all([
            AnalyticsEvent.aggregate([
                { $match: { timestamp: { $gte: since } } },
                { $group: { _id: '$event_type', count: { $sum: 1 } } },
            ]),
            crmEngine.getDashboardStats(),
            AnalyticsEvent.aggregate([
                { $match: { event_type: { $in: ['message_received', 'message_sent'] }, timestamp: { $gte: since } } },
                { $group: { _id: null, count: { $sum: 1 } } },
            ]),
        ]);
        res.json({
            success: true,
            data: {
                period: `${days} days`,
                events: events.reduce((acc, e) => ({ ...acc, [e._id]: e.count }), {}),
                dashboard: conversionRate,
                totalInteractions: avgResponseTime[0]?.count || 0,
            },
        });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ═════════════════════════════════════════════════════
// INBOX (Chat UI backend)
// ═════════════════════════════════════════════════════
// GET /api/inbox — list all conversations (latest message per contact)
router.get('/inbox', async (req, res) => {
    try {
        const conversations = await Conversation.find({})
            .sort({ last_message_at: -1 })
            .limit(1000)
            .lean();

        // Bulk-fetch lead names for all phone numbers in one DB query
        const phones = conversations.map(c => c.phone_number);
        const leads = await Lead.find({ phone_number: { $in: phones } }, 'phone_number name').lean();
        const leadNameMap = {};
        for (const l of leads) {
            leadNameMap[l.phone_number] = l.name || null;
        }

        const inbox = conversations.map(c => ({
            phone_number: c.phone_number,
            name: leadNameMap[c.phone_number] || null,
            session_id: c.session_id,
            status: c.status,
            unread_count: c.unread_count || 0,
            last_message_at: c.last_message_at,
            message_count: c.messages.length,
            last_message: c.messages.length > 0 ? c.messages[c.messages.length - 1] : null,
        }));

        res.json({ success: true, data: inbox });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// GET /api/inbox/:phone — get full message history for a number
router.get('/inbox/:phone', async (req, res) => {
    try {
        await Conversation.updateMany(
            { phone_number: req.params.phone, unread_count: { $gt: 0 } },
            { $set: { unread_count: 0 } }
        );

        const conversations = await Conversation.find({ phone_number: req.params.phone })
            .sort({ createdAt: -1 })
            .limit(10)
            .lean();

        // Flatten all messages across sessions, sorted by time
        const allMessages = conversations
            .flatMap(c => c.messages.map(m => ({ ...m, session_id: c.session_id })))
            .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        const lead = await Lead.findOne({ phone_number: req.params.phone }).lean();

        res.json({ success: true, data: { messages: allMessages, lead } });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/inbox/reply — send a manual reply from the inbox
router.post('/inbox/reply', async (req, res) => {
    try {
        const { phone_number, message } = req.body;
        if (!phone_number || !message) {
            return res.status(400).json({ success: false, error: 'phone_number and message are required' });
        }

        // Send via WhatsApp API
        const result = await whatsappService.sendText(phone_number, message);

        // Save the sent message to the conversation so it shows in the inbox
        const waMessageId = result?.messages?.[0]?.id || null;
        let conversation = await Conversation.findOne({ phone_number }).sort({ createdAt: -1 });
        if (!conversation) {
            conversation = await Conversation.create({
                phone_number,
                session_id: `${phone_number}_${Date.now()}`,
                status: 'active'
            });
        }

        conversation.messages.push({
            role: 'assistant',
            content: message,
            timestamp: new Date(),
            message_type: 'text',
            message_id: waMessageId,          // ← track for delivery receipts
            delivery_status: 'sent',           // ← starts as ✓ single tick
            metadata: { manual: true, sent_by: 'agent' }
        });
        conversation.last_message_at = new Date();
        await conversation.save();

        logger.info('📤 Manual reply sent from inbox', { phone_number, message });
        res.json({ success: true, data: result });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// POST /api/media — upload media file, returns { success, mediaId }
router.post('/media', upload.single('file'), async (req, res) => {
    try {
        const file = req.file;
        if (!file) return res.status(400).json({ success: false, error: 'No file provided' });

        const { mimeType: finalMime, filename: finalName } = remapMimeForMeta(file.mimetype, file.originalname);
        const mediaId = await whatsappService.uploadMedia(file.buffer, finalMime, finalName);

        // Save locally for dashboard UI preview
        const localFileName = `${Date.now()}_${finalName}`;
        const uploadsDir = path.join(__dirname, '../../public/uploads');
        if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
        fs.writeFileSync(path.join(uploadsDir, localFileName), file.buffer);
        const mediaUrl = `/api/uploads/${localFileName}`;

        res.json({ success: true, mediaId, mediaUrl });
    } catch (err) {
        logger.error('❌ POST /media failed', { error: err.message });
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /api/inbox/send-media — upload file, send as WhatsApp media message
router.post('/inbox/send-media', upload.single('file'), async (req, res) => {
    try {
        const { phone_number, caption } = req.body;
        const file = req.file;

        if (!phone_number || !file) {
            return res.status(400).json({ success: false, error: 'phone_number and file are required' });
        }

        const mediaType = getMediaType(file.mimetype);

        // Remap audio/webm → audio/ogg (Chrome records webm/opus, Meta only accepts ogg/opus)
        const { mimeType: finalMime, filename: finalName } = remapMimeForMeta(file.mimetype, file.originalname);

        // 1. Upload to Meta
        const mediaId = await whatsappService.uploadMedia(file.buffer, finalMime, finalName);

        // 2. Send via WhatsApp API
        await whatsappService.sendMedia(phone_number, mediaType, mediaId, caption || '', finalName);

        // 3. Save locally for dashboard playback/preview
        const localFileName = `${Date.now()}_${finalName}`;
        const uploadsDir = path.join(__dirname, '../../public/uploads');
        fs.writeFileSync(path.join(uploadsDir, localFileName), file.buffer);
        const mediaUrl = `/api/uploads/${localFileName}`;

        // 4. Save to conversation
        let conversation = await Conversation.findOne({ phone_number }).sort({ createdAt: -1 });
        if (!conversation) {
            conversation = await Conversation.create({
                phone_number,
                session_id: `${phone_number}_${Date.now()}`,
                status: 'active'
            });
        }

        conversation.messages.push({
            role: 'assistant',
            content: caption || `[${mediaType}: ${finalName}]`,
            timestamp: new Date(),
            message_type: mediaType,
            message_id: null,                  // media messages don't always return id immediately
            delivery_status: 'sent',           // ← starts as ✓ single tick
            metadata: {
                manual: true,
                sent_by: 'agent',
                filename: finalName,
                media_type: mediaType,
                media_url: mediaUrl
            }
        });
        conversation.last_message_at = new Date();
        await conversation.save();

        logger.info('📎 Media sent from inbox', { phone_number, mediaType, filename: file.originalname });
        res.json({ success: true, mediaType, filename: file.originalname });
    } catch (err) { res.status(500).json({ success: false, error: err.message }); }
});

// ─── WHATSAPP LEADS API ────────────────────────────────────────────────
router.get('/whatsapp-leads', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 30;
        const skip = (page - 1) * limit;
        const leadType = req.query.lead_type || null;

        const filter = {};
        if (leadType) {
            if (leadType === 'hot') {
                // Include legacy records without lead_type as hot
                filter.$or = [{ lead_type: 'hot' }, { lead_type: { $exists: false } }];
            } else {
                filter.lead_type = leadType;
            }
        }

        const total = await WhatsAppLead.countDocuments(filter);
        const leads = await WhatsAppLead.find(filter)
            .sort({ date: -1 })
            .skip(skip)
            .limit(limit);

        const baseFilter = filter.$or ? filter : filter;
        const yetToJoin = await WhatsAppLead.countDocuments({ ...baseFilter, status: 'Yet to Join' });
        const joined = await WhatsAppLead.countDocuments({ ...baseFilter, status: 'Joined' });
        const notInterested = await WhatsAppLead.countDocuments({ ...baseFilter, status: 'Not Interested' });
        
        res.json({
            success: true,
            data: leads,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            },
            dashboard: {
                total,
                yetToJoin,
                joined,
                notInterested
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.get('/whatsapp-leads/export', async (req, res) => {
    try {
        const leads = await WhatsAppLead.find().sort({ date: -1 });
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('WhatsApp Leads');
        worksheet.columns = [
            { header: 'Date', key: 'date', width: 14 },
            { header: 'Time (IST)', key: 'time', width: 14 },
            { header: 'User Name', key: 'name', width: 22 },
            { header: 'Phone Number', key: 'phone_number', width: 18 },
            { header: 'Interested Course', key: 'course', width: 32 },
            { header: 'Lead Status', key: 'status', width: 18 },
            { header: 'Number Status', key: 'number_status', width: 16 },
            { header: 'Remarks', key: 'remarks', width: 40 }
        ];

        leads.forEach(l => {
            const dateObj = new Date(l.date);
            const formattedDate = dateObj.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
            const formattedTime = dateObj.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' });

            worksheet.addRow({
                date: formattedDate,
                time: formattedTime,
                name: l.name,
                phone_number: l.phone_number,
                course: l.course,
                status: l.status,
                number_status: l.number_status,
                remarks: l.remarks
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="WhatsApp_Leads_${new Date().getTime()}.xlsx"`);
        res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.put('/whatsapp-leads/:id', async (req, res) => {
    try {
        const updateData = { ...req.body };
        // Prevent lead_type from being changed by frontend
        delete updateData.lead_type;

        const lead = await WhatsAppLead.findByIdAndUpdate(
            req.params.id,
            { $set: updateData },
            { new: true, runValidators: true }
        );
        if (!lead) return res.status(404).json({ success: false, error: 'Lead not found' });
        res.json({ success: true, data: lead });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.delete('/whatsapp-leads/:id', async (req, res) => {
    try {
        const lead = await WhatsAppLead.findByIdAndDelete(req.params.id);
        if (!lead) return res.status(404).json({ success: false, error: 'Lead not found' });
        res.json({ success: true, message: 'Lead deleted' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ─── Clean Brochure Serving Route ────────────────────────────────────────────
const BROCHURE_MAP = {
    course_1: 'applied_ai_brochure.pdf',
    course_2: 'fullstack_brochure.pdf',
    course_3: 'ai_agent_brochure.pdf',
};


router.get('/brochure/:courseId', (req, res) => {
    const { courseId } = req.params;
    const filename = BROCHURE_MAP[courseId];
    if (!filename) return res.status(404).json({ error: 'Course not found' });

    const assetsDir = path.join(process.cwd(), 'src/assets');
    const filePath = path.join(assetsDir, filename);

    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: `Brochure file not found at: ${filePath}` });
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.sendFile(filePath);
});

// ─── Facebook/Instagram Comments API ──────────────────────────────────────

router.get('/facebook/posts', async (req, res) => {
    try {
        const posts = await facebookService.getPosts();
        res.json({ success: true, data: posts });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.post('/facebook/comments/sync', async (req, res) => {
    try {
        const { post_id } = req.body;
        const result = await facebookService.syncComments(post_id);
        res.json(result);
    } catch (err) {
        logger.error('Sync API Error', { error: err.message });
        res.status(500).json({ success: false, error: err.message });
    }
});

router.get('/facebook/comments', async (req, res) => {
    try {
        const { post_id } = req.query;
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 100;
        const skip = (page - 1) * limit;

        let query = {
            user_name: { $not: /wele\.intellitech/i },
            user_id: { $not: /wele\.intellitech/i }
        };

        if (post_id && post_id !== 'all') {
            const ids = post_id.split(',');
            query.post_id = { $in: ids };
        }

        const total = await CommentLead.countDocuments(query);
        const comments = await CommentLead.find(query)
            .sort({ created_time: -1 })
            .skip(skip)
            .limit(limit);

        res.json({
            success: true,
            data: comments,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

router.get('/facebook/comments/export', async (req, res) => {
    try {
        const { post_id } = req.query;
        let query = {
            user_name: { $not: /wele\.intellitech/i },
            user_id: { $not: /wele\.intellitech/i }
        };

        if (post_id && post_id !== 'all') {
            const ids = post_id.split(',');
            query.post_id = { $in: ids };
        }

        const comments = await CommentLead.find(query).sort({ created_time: -1 });
        
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Instagram Comments');
        
        worksheet.columns = [
            { header: 'Date', key: 'date', width: 14 },
            { header: 'Time (IST)', key: 'time', width: 14 },
            { header: 'User Name', key: 'user_name', width: 25 },
            { header: 'User ID', key: 'user_id', width: 20 },
            { header: 'Comment', key: 'message', width: 60 }
        ];

        comments.forEach(c => {
            const dateObj = new Date(c.created_time);
            const formattedDate = dateObj.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
            const formattedTime = dateObj.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });

            worksheet.addRow({
                date: formattedDate,
                time: formattedTime,
                user_name: c.user_name,
                user_id: c.user_id,
                message: c.message
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument/spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="Instagram_Comments_${new Date().getTime()}.xlsx"`);
        res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ─── LeadGen Debug / Diagnostic Routes ───────────────────────────────────

/**
 * GET /api/debug/leadgen
 * Checks:
 *   1. FB token validity
 *   2. Page webhook subscriptions (is 'leadgen' field subscribed?)
 *   3. Optionally fetch a raw leadgen by ?leadgen_id=XXX
 */
router.get('/debug/leadgen', async (req, res) => {
    const token = config.facebook.accessToken;
    const pageId = config.facebook.pageId;
    const result = { token_valid: false, page_subscriptions: null, leadgen_subscribed: false, lead_data: null, errors: [] };

    // 1. Check token validity
    try {
        const meRes = await axios.get(`https://graph.facebook.com/v22.0/me`, {
            params: { access_token: token, fields: 'id,name' }
        });
        result.token_valid = true;
        result.page_info = meRes.data;
    } catch (err) {
        result.errors.push({ step: 'token_check', error: err.response?.data || err.message });
    }

    // 2. Check page webhook subscriptions
    try {
        const subRes = await axios.get(`https://graph.facebook.com/v22.0/${pageId}/subscribed_apps`, {
            params: { access_token: token }
        });
        result.page_subscriptions = subRes.data;
        // Look for leadgen in subscribed fields
        const apps = subRes.data?.data || [];
        result.leadgen_subscribed = apps.some(app =>
            app.subscribed_fields && app.subscribed_fields.includes('leadgen')
        );
    } catch (err) {
        result.errors.push({ step: 'subscription_check', error: err.response?.data || err.message });
    }

    // 3. Optionally fetch a specific leadgen by ID
    if (req.query.leadgen_id) {
        try {
            const leadRes = await axios.get(`https://graph.facebook.com/v22.0/${req.query.leadgen_id}`, {
                params: { access_token: token }
            });
            result.lead_data = leadRes.data;
        } catch (err) {
            result.errors.push({ step: 'fetch_lead', error: err.response?.data || err.message });
        }
    }

    res.json(result);
});

/**
 * POST /api/debug/leadgen/subscribe
 * Subscribes the page to the 'leadgen' field (fixes missing subscription)
 */
router.post('/debug/leadgen/subscribe', async (req, res) => {
    const token = config.facebook.accessToken;
    const pageId = config.facebook.pageId;
    try {
        const subRes = await axios.post(`https://graph.facebook.com/v22.0/${pageId}/subscribed_apps`, null, {
            params: {
                access_token: token,
                subscribed_fields: 'leadgen,feed,messages,messaging_postbacks'
            }
        });
        logger.info('✅ Page re-subscribed to leadgen', subRes.data);
        res.json({ success: true, data: subRes.data });
    } catch (err) {
        logger.error('❌ Failed to subscribe page', { error: err.response?.data || err.message });
        res.status(500).json({ success: false, error: err.response?.data || err.message });
    }
});

/**
 * POST /api/debug/leadgen/simulate
 * Manually triggers the leadgen processing pipeline with a real leadgen_id.
 * Body: { "leadgen_id": "<your_leadgen_id>" }
 * Use this to test end-to-end without waiting for Meta to fire the webhook.
 */
router.post('/debug/leadgen/simulate', async (req, res) => {
    const { leadgen_id } = req.body;
    if (!leadgen_id) return res.status(400).json({ success: false, error: 'leadgen_id is required' });

    const token = config.facebook.accessToken;
    const diagnostics = { leadgen_id, steps: [] };

    try {
        // Step 1: Fetch lead data
        diagnostics.steps.push({ step: 'fetch_lead', status: 'started' });
        const leadUrl = `https://graph.facebook.com/${config.whatsapp.apiVersion}/${leadgen_id}?access_token=${token}`;
        const leadRes = await axios.get(leadUrl);
        const fieldData = leadRes.data.field_data || [];
        diagnostics.steps[0].status = 'success';
        diagnostics.steps[0].field_data = fieldData;

        // Step 2: Parse fields
        let phone = null, name = null, email = 'N/A', status = 'N/A', startTime = 'N/A';
        for (const field of fieldData) {
            const fName = field.name.toLowerCase();
            const val = field.values[0] || 'N/A';
            if (fName.includes('phone') || fName.includes('mobile') || fName.includes('contact') || fName.includes('whatsapp')) {
                phone = val;
            } else if (fName.includes('name') || fName.includes('first_name') || fName.includes('full_name')) {
                name = val;
            } else if (fName.includes('email')) {
                email = val;
            } else if (fName.includes('current_status') || fName.includes('status')) {
                status = val;
            } else if (fName.includes('start') || fName.includes('when')) {
                startTime = val;
            }
        }
        diagnostics.steps.push({ step: 'parse_fields', phone, name, email, status, startTime });

        if (!phone || phone === 'N/A') {
            return res.status(422).json({ success: false, error: 'No phone number found in lead data', diagnostics });
        }

        // Step 3: Normalize phone
        phone = phone.replace(/[^0-9]/g, '').replace(/^0+/, '');
        if (phone.length === 10) phone = '91' + phone;
        diagnostics.steps.push({ step: 'normalize_phone', result: phone });

        // Step 4: Send template
        try {
            const whatsappService = (await import('../services/whatsapp.service.js')).default;
            let components = [];
            try {
                const brochurePath = path.join(process.cwd(), 'src', 'assets', 'Brochure.pdf');
                const mediaId = await whatsappService.uploadLocalFile(brochurePath, 'application/pdf', 'WeLe_Brochure.pdf');
                components.push({ type: 'header', parameters: [{ type: 'document', document: { id: mediaId, filename: 'WeLe_Brochure.pdf' } }] });
                diagnostics.steps.push({ step: 'upload_brochure', status: 'success', mediaId });
            } catch (mediaErr) {
                diagnostics.steps.push({ step: 'upload_brochure', status: 'failed', error: mediaErr.message });
            }
            await whatsappService.sendTemplate(phone, 'april_camp', 'en', components);
            diagnostics.steps.push({ step: 'send_template', status: 'success', phone });
        } catch (waErr) {
            diagnostics.steps.push({ step: 'send_template', status: 'failed', error: waErr.response?.data || waErr.message });
        }

        res.json({ success: true, diagnostics });
    } catch (err) {
        diagnostics.steps.push({ step: 'error', error: err.response?.data || err.message });
        res.status(500).json({ success: false, error: err.response?.data || err.message, diagnostics });
    }
});

// ═════════════════════════════════════════════════════
// INSTA AD LEADS (Google Sheets → WhatsApp Automation)
// ═════════════════════════════════════════════════════

// GET /api/insta-ad-leads — paginated list with optional search
router.get('/insta-ad-leads', async (req, res) => {
    try {
        const page  = parseInt(req.query.page)  || 1;
        const limit = parseInt(req.query.limit) || 50;
        const skip  = (page - 1) * limit;
        const search = req.query.search || '';

        const filter = { is_test_lead: { $ne: true } };
        if (search) {
            const re = new RegExp(search, 'i');
            filter.$or = [
                { full_name: re },
                { phone_number: re },
                { email: re },
                { ad_name: re },
                { campaign_name: re },
            ];
        }

        const [total, leads] = await Promise.all([
            InstaAdLead.countDocuments(filter),
            InstaAdLead.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
        ]);

        // Dashboard stats
        const [totalAll, templateSent, templateFailed] = await Promise.all([
            InstaAdLead.countDocuments({ is_test_lead: { $ne: true } }),
            InstaAdLead.countDocuments({ template_sent: true }),
            InstaAdLead.countDocuments({ template_sent: false, is_test_lead: { $ne: true }, normalized_phone: { $ne: '' } }),
        ]);

        res.json({
            success: true,
            data: leads,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
            stats: { total: totalAll, templateSent, templateFailed },
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /api/insta-ad-leads/sync — manually trigger a Google Sheets sync
router.post('/insta-ad-leads/sync', async (req, res) => {
    try {
        const result = await googleSheetsService.syncLeads();
        res.json({ success: true, data: result });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

export default router;
