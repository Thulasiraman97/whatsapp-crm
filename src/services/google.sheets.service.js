// ============================================
// WeLe EdTech - Google Sheets Sync Service
// Polls Google Sheet for new Meta Ad leads,
// sends april_camp WA template + Zoho Cliq
// ============================================
import axios from 'axios';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import InstaAdLead from '../models/InstaAdLead.js';
import Conversation from '../models/Conversation.js';
import whatsappService from './whatsapp.service.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Config ────────────────────────────────────────────────────────────────────
const SHEET_ID       = '1G-FBwdwOVqJYGfwxHnzqIfIYE3-4IaGyAnDlbukLYAI';
const SHEET_CSV_URL  = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=0`;
const ZOHO_TOKEN     = '1001.97ef6387ef6add290da512ed357053d8.f7c46b47f3c200434af4b4d01b1be29c';
const ZOHO_URL       = `https://cliq.zoho.com/company/902162992/api/v2/channelsbyname/whatsappleads/message?zapikey=${ZOHO_TOKEN}`;

// ── Expected column header names (exact lowercase, trimmed) ───────────────────
const COL = {
    id:           'id',
    created_time: 'created_time',
    ad_id:        'ad_id',
    ad_name:      'ad_name',
    adset_id:     'adset_id',
    adset_name:   'adset_name',
    campaign_id:  'campaign_id',
    campaign_name:'campaign_name',
    form_id:      'form_id',
    form_name:    'form_name',
    is_organic:   'is_organic',
    platform:     'platform',
    current_status:'current_status',
    want_to_start: 'when_do_you_want_to_start?',
    full_name:    'full_name',
    phone_number: 'phone_number',
    email:        'email',
    lead_status:  'lead_status',
};

// ── Parse CSV (handles quoted fields with commas inside) ──────────────────────
function parseCSV(text) {
    const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    const rows = lines.map(line => {
        const result = [];
        let current = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
                else inQuotes = !inQuotes;
            } else if (ch === ',' && !inQuotes) {
                result.push(current.trim());
                current = '';
            } else {
                current += ch;
            }
        }
        result.push(current.trim());
        return result;
    });
    return rows;
}

// ── Normalize phone number for WhatsApp ───────────────────────────────────────
// Returns null for test/dummy data, or a clean numeric string (e.g. "919698220578")
function normalizePhone(raw) {
    if (!raw) return null;

    // Strip "p:" prefix if present (Google Sheet sometimes adds this)
    let phone = raw.replace(/^p:\s*/i, '').trim();

    // Skip test/dummy lead data
    if (phone.toLowerCase().includes('test lead') ||
        phone.toLowerCase().includes('dummy') ||
        phone.toLowerCase().includes('<') ||
        phone.length < 7) {
        return null;
    }

    // Remove everything except digits and leading +
    phone = phone.replace(/[^0-9+]/g, '');

    // Remove leading +
    phone = phone.replace(/^\+/, '');

    // Remove leading zeros
    phone = phone.replace(/^0+/, '');

    // If 10 digits → add country code 91
    if (phone.length === 10) {
        phone = '91' + phone;
    }

    // Must be 12 digits for India (91 + 10 digits) or at least 11 digits
    if (phone.length < 11) return null;

    return phone;
}

// ── Format IST date/time from created_time ────────────────────────────────────
function formatIST(createdTimeStr) {
    try {
        const d = new Date(createdTimeStr);
        if (isNaN(d.getTime())) throw new Error('invalid date');
        const date = d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' });
        const time = d.toLocaleTimeString('en-US', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit', minute: '2-digit', hour12: true
        });
        return { date, time };
    } catch {
        const now = new Date();
        return {
            date: now.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }),
            time: now.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true }),
        };
    }
}

class GoogleSheetsService {

    // ── Main sync: fetch sheet, process new rows ──────────────────────────────
    async syncLeads() {
        try {
            logger.info('📊 Google Sheets sync started...');

            // Fetch CSV from public Google Sheet
            const res = await axios.get(SHEET_CSV_URL, {
                timeout: 15000,
                headers: { 'Accept': 'text/csv' },
                // Prevent axios from following to HTML login page
                maxRedirects: 5,
            });

            const rows = parseCSV(res.data);
            if (!rows || rows.length < 2) {
                logger.info('📊 Google Sheet: no data rows found');
                return;
            }

            // First row = headers (lowercase + trim for matching)
            const headers = rows[0].map(h => h.toLowerCase().trim());
            const dataRows = rows.slice(1);

            // Build column index map
            const idx = {};
            for (const [key, colName] of Object.entries(COL)) {
                idx[key] = headers.indexOf(colName);
            }

            logger.info(`📊 Google Sheet: ${dataRows.length} data rows fetched`);

            let newCount = 0;
            let skipped = 0;

            for (const row of dataRows) {
                // Must have at least an id
                const rowId = idx.id >= 0 ? (row[idx.id] || '').trim() : '';
                if (!rowId) { skipped++; continue; }

                // Skip if already processed
                const exists = await InstaAdLead.findOne({ sheet_row_id: rowId });
                if (exists) { skipped++; continue; }

                // Extract fields
                const rawPhone    = idx.phone_number  >= 0 ? (row[idx.phone_number]  || '') : '';
                const fullName    = idx.full_name      >= 0 ? (row[idx.full_name]     || '') : '';
                const email       = idx.email          >= 0 ? (row[idx.email]         || '') : '';
                const adName      = idx.ad_name        >= 0 ? (row[idx.ad_name]       || '') : '';
                const adsetName   = idx.adset_name     >= 0 ? (row[idx.adset_name]    || '') : '';
                const campaignName= idx.campaign_name  >= 0 ? (row[idx.campaign_name] || '') : '';
                const formName    = idx.form_name      >= 0 ? (row[idx.form_name]     || '') : '';
                const currStatus  = idx.current_status >= 0 ? (row[idx.current_status]|| '') : '';
                const wantToStart = idx.want_to_start  >= 0 ? (row[idx.want_to_start] || '') : '';
                const createdTime = idx.created_time   >= 0 ? (row[idx.created_time]  || '') : '';
                const platform    = idx.platform       >= 0 ? (row[idx.platform]      || '') : '';
                const isOrganic   = idx.is_organic     >= 0 ? (row[idx.is_organic]    || '') : '';
                const adId        = idx.ad_id          >= 0 ? (row[idx.ad_id]         || '') : '';
                const adsetId     = idx.adset_id       >= 0 ? (row[idx.adset_id]      || '') : '';
                const campaignId  = idx.campaign_id    >= 0 ? (row[idx.campaign_id]   || '') : '';
                const formId      = idx.form_id        >= 0 ? (row[idx.form_id]       || '') : '';
                const leadStatus  = idx.lead_status    >= 0 ? (row[idx.lead_status]   || '') : '';

                const normalizedPhone = normalizePhone(rawPhone);
                const isTestLead = !normalizedPhone;

                // Save to DB
                const lead = await InstaAdLead.create({
                    sheet_row_id:   rowId,
                    created_time:   createdTime,
                    ad_id:          adId,
                    ad_name:        adName,
                    adset_id:       adsetId,
                    adset_name:     adsetName,
                    campaign_id:    campaignId,
                    campaign_name:  campaignName,
                    form_id:        formId,
                    form_name:      formName,
                    is_organic:     isOrganic,
                    platform:       platform,
                    current_status: currStatus,
                    want_to_start:  wantToStart,
                    full_name:      fullName,
                    phone_number:   rawPhone,
                    email:          email,
                    lead_status:    leadStatus,
                    normalized_phone: normalizedPhone || '',
                    is_test_lead:   isTestLead,
                });

                newCount++;

                if (isTestLead) {
                    logger.info(`⚠️ Test/dummy lead skipped — no valid phone`, { rowId, rawPhone });
                    continue;
                }

                const { date: istDate, time: istTime } = formatIST(createdTime);

                // ── 1. Send april_camp WhatsApp template with Brochure header ──
                try {
                    const brochurePath = path.join(process.cwd(), 'src', 'assets', 'Brochure.pdf');
                    let components = [];

                    try {
                        const mediaId = await whatsappService.uploadLocalFile(
                            brochurePath, 'application/pdf', 'WeLe_Brochure.pdf'
                        );
                        components.push({
                            type: 'header',
                            parameters: [{
                                type: 'document',
                                document: { id: mediaId, filename: 'WeLe_Brochure.pdf' }
                            }]
                        });
                    } catch (uploadErr) {
                        logger.error('❌ Brochure upload failed, sending template without header', { error: uploadErr.message });
                    }

                    const waResult = await whatsappService.sendTemplate(normalizedPhone, 'april_camp', 'en', components);
                    const waMessageId = waResult?.messages?.[0]?.id || null;

                    lead.template_sent    = true;
                    lead.template_sent_at = new Date();
                    await lead.save();
                    logger.info(`✅ april_camp template sent`, { phone: normalizedPhone, name: fullName });

                    // ── Save to Conversation so it appears in Inbox UI ────────
                    try {
                        let conversation = await Conversation.findOne({ phone_number: normalizedPhone }).sort({ createdAt: -1 });
                        if (!conversation) {
                            conversation = await Conversation.create({
                                phone_number: normalizedPhone,
                                session_id:   `${normalizedPhone}_${Date.now()}`,
                                status:       'active',
                            });
                        }
                        conversation.messages.push({
                            role:            'assistant',
                            content:         `[Template: april_camp] — Insta Ad Lead (${adName || campaignName || 'Meta Form'})`,
                            timestamp:       new Date(),
                            message_type:    'template',
                            message_id:      waMessageId,
                            delivery_status: 'sent',
                            metadata: {
                                manual:                false,
                                sent_by:               'insta_ad_sync',
                                template_name:         'april_camp',
                                template_header_format:'DOCUMENT',
                                template_body:         'april_camp template with brochure',
                                ad_name:               adName,
                                campaign_name:         campaignName,
                                lead_name:             fullName,
                            },
                        });
                        conversation.last_message_at = new Date();
                        await conversation.save();
                        logger.info(`💬 Saved to Inbox for ${normalizedPhone}`);
                    } catch (convErr) {
                        logger.error('❌ Failed to save template to Conversation', { error: convErr.message });
                    }
                    // ─────────────────────────────────────────────────────────

                } catch (waErr) {
                    lead.error_message = `WA: ${waErr.message}`;
                    await lead.save();
                    logger.error('❌ WhatsApp template send failed', { phone: normalizedPhone, error: waErr.message });
                }

                // ── 2. Zoho Cliq notification ──────────────────────────────────
                try {
                    const cliqMsg =
                        `🌟 *New Instagram Ad Lead!*\n\n` +
                        `📅 *Date:* ${istDate}\n` +
                        `⏰ *Time:* ${istTime} (IST)\n` +
                        `👤 *Full Name:* ${fullName || 'N/A'}\n` +
                        `📱 *Phone:* +${normalizedPhone}\n` +
                        `📧 *Email:* ${email || 'N/A'}\n` +
                        `📣 *Ad Name:* ${adName || 'N/A'}\n` +
                        `🎯 *Campaign:* ${campaignName || 'N/A'}\n` +
                        `🎓 *Current Status:* ${currStatus || 'N/A'}\n` +
                        `⏳ *Want to Start:* ${wantToStart || 'N/A'}\n\n` +
                        `✅ *Action:* april_camp template sent automatically.`;

                    await axios.post(ZOHO_URL, { text: cliqMsg });
                    lead.cliq_notified = true;
                    await lead.save();
                    logger.info(`📱 Zoho Cliq notified for lead`, { name: fullName });

                } catch (cliqErr) {
                    logger.error('❌ Zoho Cliq notification failed', { error: cliqErr.message });
                }
            }

            logger.info(`✅ Google Sheets sync done — ${newCount} new, ${skipped} skipped`);
            return { newCount, skipped };

        } catch (err) {
            logger.error('❌ Google Sheets sync failed', { error: err.message });
        }
    }
}

export default new GoogleSheetsService();
