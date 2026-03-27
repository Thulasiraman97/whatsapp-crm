// ============================================
// WeLe EdTech - WhatsApp Cloud API Service
// Handles all outbound communication
// ============================================
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import config from '../config/index.js';
import logger from '../utils/logger.js';

class WhatsAppService {
    constructor() {
        this.client = axios.create({
            baseURL: config.whatsapp.apiUrl,
            headers: {
                'Authorization': `Bearer ${config.whatsapp.accessToken}`,
                'Content-Type': 'application/json',
            },
            timeout: 30000,
        });
    }

    // ─── Send a plain text message ─────────────────────
    async sendText(to, text) {
        try {
            const payload = {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to,
                type: 'text',
                text: { preview_url: true, body: text },
            };
            const res = await this.client.post('/messages', payload);
            logger.info('📤 Text sent', { to, messageId: res.data?.messages?.[0]?.id });
            return res.data;
        } catch (err) {
            logger.error('❌ Send text failed', { to, error: err.response?.data || err.message });
            throw err;
        }
    }

    // ─── Send a template message ───────────────────────
    async sendTemplate(to, templateName, languageCode = 'en', components = []) {
        try {
            const payload = {
                messaging_product: 'whatsapp',
                to,
                type: 'template',
                template: {
                    name: templateName,
                    language: { code: languageCode },
                    ...(components.length > 0 && { components }),
                },
            };
            const res = await this.client.post('/messages', payload);
            logger.info('📤 Template sent', { to, template: templateName, messageId: res.data?.messages?.[0]?.id });
            return res.data;
        } catch (err) {
            const metaError = err.response?.data?.error;
            logger.error('❌ Send template failed', {
                to,
                template: templateName,
                language: languageCode,
                meta_code: metaError?.code,
                meta_subcode: metaError?.error_subcode,
                meta_message: metaError?.message,
                meta_data: metaError?.error_data,
                full_error: err.response?.data,
            });
            throw err;
        }
    }

    async sendButtons(to, bodyText, buttons, headerText = '', footerText = '', headerImageLink = '') {
        try {
            let headerObj = null;
            if (headerImageLink) {
                headerObj = { type: 'image', image: { link: headerImageLink } };
            } else if (headerText) {
                headerObj = { type: 'text', text: headerText };
            }

            const payload = {
                messaging_product: 'whatsapp',
                to,
                type: 'interactive',
                interactive: {
                    type: 'button',
                    ...(headerObj && { header: headerObj }),
                    body: { text: bodyText },
                    ...(footerText && { footer: { text: footerText } }),
                    action: {
                        buttons: buttons.map((btn, i) => ({
                            type: 'reply',
                            reply: { id: btn.id || `btn_${i}`, title: btn.title.substring(0, 20) },
                        })),
                    },
                },
            };
            const res = await this.client.post('/messages', payload);
            logger.info('📤 Buttons sent', { to });
            return res.data;
        } catch (err) {
            logger.error('❌ Send buttons failed', { to, error: err.response?.data || err.message });
            throw err;
        }
    }

    // ─── Send interactive list message ─────────────────
    async sendList(to, bodyText, buttonText, sections, headerText = '', footerText = '') {
        try {
            const payload = {
                messaging_product: 'whatsapp',
                to,
                type: 'interactive',
                interactive: {
                    type: 'list',
                    ...(headerText && { header: { type: 'text', text: headerText } }),
                    body: { text: bodyText },
                    ...(footerText && { footer: { text: footerText } }),
                    action: {
                        button: buttonText.substring(0, 20),
                        sections,
                    },
                },
            };
            const res = await this.client.post('/messages', payload);
            logger.info('📤 List sent', { to });
            return res.data;
        } catch (err) {
            logger.error('❌ Send list failed', { to, error: err.response?.data || err.message });
            throw err;
        }
    }

    // ─── Send document ─────────────────────────────────
    async sendDocument(to, documentLink, caption = '', filename = 'document.pdf') {
        try {
            const payload = {
                messaging_product: 'whatsapp',
                to,
                type: 'document',
                document: { link: documentLink, caption, filename },
            };
            const res = await this.client.post('/messages', payload);
            logger.info('📤 Document sent', { to, filename });
            return res.data;
        } catch (err) {
            logger.error('❌ Send document failed', { to, error: err.response?.data || err.message });
            throw err;
        }
    }

    // ─── Upload media to Meta, returns media_id ─────────
    async uploadMedia(fileBuffer, mimeType, filename) {
        try {
            const FormData = (await import('form-data')).default;
            const form = new FormData();
            form.append('file', fileBuffer, { filename, contentType: mimeType });
            form.append('type', mimeType);
            form.append('messaging_product', 'whatsapp');

            const res = await axios.post(
                `${config.whatsapp.apiUrl}/media`,
                form,
                {
                    headers: {
                        'Authorization': `Bearer ${config.whatsapp.accessToken}`,
                        ...form.getHeaders(),
                    },
                }
            );
            logger.info('📎 Media uploaded', { mediaId: res.data.id, filename });
            return res.data.id;
        } catch (err) {
            logger.error('❌ Media upload failed', { error: err.response?.data || err.message });
            throw err;
        }
    }

    // ─── Send media message using uploaded media_id ─────
    async sendMedia(to, type, mediaId, caption = '', filename = '') {
        try {
            const mediaObj = { id: mediaId };
            if (caption) mediaObj.caption = caption;
            if (filename && type === 'document') mediaObj.filename = filename;

            const payload = {
                messaging_product: 'whatsapp',
                recipient_type: 'individual',
                to,
                type,
                [type]: mediaObj,
            };
            const res = await this.client.post('/messages', payload);
            logger.info(`📤 ${type} sent`, { to, mediaId });
            return res.data;
        } catch (err) {
            logger.error(`❌ Send ${type} failed`, { to, error: err.response?.data || err.message });
            throw err;
        }
    }

    // ─── Upload a local file to Meta, returns media_id ───────────────────────
    async uploadLocalFile(localFilePath, mimeType, filename) {
        const resolvedPath = path.resolve(localFilePath);
        logger.info('📂 Checking local file for upload', { resolvedPath, mimeType, filename });

        if (!fs.existsSync(resolvedPath)) {
            const err = new Error(`File not found: ${resolvedPath}`);
            logger.error('❌ Local file does not exist', { resolvedPath });
            throw err;
        }

        const fileBuffer = fs.readFileSync(resolvedPath);
        logger.info('📄 File read from disk', { resolvedPath, bytes: fileBuffer.length });

        const mediaId = await this.uploadMedia(fileBuffer, mimeType, filename);
        logger.info('✅ Local file uploaded to Meta', { resolvedPath, mediaId });
        return mediaId;
    }

    // ─── Send a local PDF document to a WhatsApp user ───────────────────────
    async sendLocalDocument(to, localFilePath, filename, caption = '') {
        logger.info('📤 sendLocalDocument called', { to, localFilePath, filename, caption });
        const mediaId = await this.uploadLocalFile(localFilePath, 'application/pdf', filename);
        return this.sendMedia(to, 'document', mediaId, caption, filename);
    }

    // ─── Send a local image to a WhatsApp user ───────────────────────────────
    async sendLocalImage(to, localFilePath, caption = '') {
        logger.info('📤 sendLocalImage called', { to, localFilePath, caption });
        const ext = path.extname(localFilePath).toLowerCase();
        const mimeType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
        const filename = path.basename(localFilePath);
        const mediaId = await this.uploadLocalFile(localFilePath, mimeType, filename);
        return this.sendMedia(to, 'image', mediaId, caption);
    }

    // ─── Create a new WhatsApp message template ────────────
    async createTemplate(templateData) {
        try {
            const businessAccountId = config.whatsapp.businessAccountId;
            const apiVersion = config.whatsapp.apiVersion;

            const res = await axios.post(
                `https://graph.facebook.com/${apiVersion}/${businessAccountId}/message_templates`,
                templateData,
                {
                    params: { access_token: config.whatsapp.accessToken },
                    headers: { 'Content-Type': 'application/json' },
                }
            );

            logger.info('📋 Template created', { name: templateData.name });
            return res.data;
        } catch (err) {
            logger.error('❌ Create template failed', {
                name: templateData.name,
                error: err.response?.data || err.message,
            });
            throw err;
        }
    }

    // ─── Mark a message as read ─────────────────────────
    async markAsRead(messageId) {
        try {
            await this.client.post('/messages', {
                messaging_product: 'whatsapp',
                status: 'read',
                message_id: messageId,
            });
            logger.debug('✅ Marked as read', { messageId });
        } catch (err) {
            logger.debug('Mark as read failed', { messageId, error: err.response?.data?.error?.message || err.message });
            // Non-critical — don't throw, just log
        }
    }

    // ─── Create a new template in Meta Business API ───
    async createTemplate(templateData) {
        try {
            const businessAccountId = config.whatsapp.businessAccountId;
            const apiVersion = config.whatsapp.apiVersion;
            const accessToken = config.whatsapp.accessToken;

            const res = await axios.post(
                `https://graph.facebook.com/${apiVersion}/${businessAccountId}/message_templates`,
                templateData,
                {
                    headers: { 'Authorization': `Bearer ${accessToken}` }
                }
            );

            // Invalidate cache so it reflects updates sooner
            this._templateCache = null;
            this._templateCacheTime = 0;
            
            return res.data;
        } catch (err) {
            logger.error('❌ Failed to create template', { error: err.response?.data || err.message });
            throw err;
        }
    }

    // ─── Fetch templates from Meta Business API ───
    async getTemplates(statusFilter = 'APPROVED') {
        const now = Date.now();
        if (this._templateCache && now - this._templateCacheTime < 5 * 60 * 1000) {
            return statusFilter === 'ALL' ? this._templateCache : this._templateCache.filter(t => t.status === statusFilter);
        }

        try {
            const businessAccountId = config.whatsapp.businessAccountId;
            const apiVersion = config.whatsapp.apiVersion;
            const accessToken = config.whatsapp.accessToken;

            const res = await axios.get(
                `https://graph.facebook.com/${apiVersion}/${businessAccountId}/message_templates`,
                {
                    params: {
                        fields: 'name,status,language,category,components',
                        limit: 300,
                        access_token: accessToken,
                    },
                }
            );

            const rawTemplates = res.data?.data || [];

            const templates = rawTemplates.map((t, i) => {
                const bodyComponent = t.components?.find(c => c.type === 'BODY');
                const bodyText = bodyComponent?.text || '';

                const varRegex = /\{\{(\d+)\}\}/g;
                const positions = new Set();
                let m;
                while ((m = varRegex.exec(bodyText)) !== null) {
                    positions.add(parseInt(m[1]));
                }
                const varCount = positions.size;
                const variables = Array.from({ length: varCount }, (_, idx) => `variable_${idx + 1}`);

                const headerComponent = t.components?.find(c => c.type === 'HEADER');
                const headerFormat = headerComponent?.format || null; 

                const buttonsComponent = t.components?.find(c => c.type === 'BUTTONS');
                const buttons = buttonsComponent?.buttons || [];

                return {
                    id: String(t.id || i + 1),
                    name: t.name,
                    language: t.language,
                    category: t.category,
                    status: t.status,
                    variables,
                    headerFormat,
                    preview: bodyText,
                    buttons,
                    originalComponents: t.components
                };
            });

            this._templateCache = templates;
            this._templateCacheTime = now;
            
            logger.info(`📋 Fetched ${templates.length} total templates from Meta`);
            return statusFilter === 'ALL' ? templates : templates.filter(t => t.status === statusFilter);
        } catch (err) {
            logger.error('❌ Failed to fetch templates from Meta', { error: err.response?.data || err.message });
            return this._templateCache || [];
        }
    }

    // ─── Delete a template from Meta Business API ───
    async deleteTemplate(name) {
        try {
            const businessAccountId = config.whatsapp.businessAccountId;
            const apiVersion = config.whatsapp.apiVersion;
            const accessToken = config.whatsapp.accessToken;

            await axios.delete(
                `https://graph.facebook.com/${apiVersion}/${businessAccountId}/message_templates`,
                {
                    params: { name },
                    headers: { 'Authorization': `Bearer ${accessToken}` }
                }
            );
            
            this._templateCache = null;
            this._templateCacheTime = 0;
            return { success: true };
        } catch (err) {
            logger.error('❌ Failed to delete template', { error: err.response?.data || err.message });
            throw err;
        }
    }
}

export default new WhatsAppService();


