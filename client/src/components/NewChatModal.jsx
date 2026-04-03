import { useState, useEffect, useRef } from 'react';
import styles from './NewChatModal.module.css';

export default function NewChatModal({ onClose, onSuccess, showToast }) {
    const [phone, setPhone] = useState('');
    const [activeTab, setActiveTab] = useState('text');
    const [message, setMessage] = useState('');
    const [sending, setSending] = useState(false);

    // Template state
    const [templates, setTemplates] = useState([]);
    const [selectedTemplate, setSelectedTemplate] = useState('');
    const [variableValues, setVariableValues] = useState({});
    const [headerImageUrl, setHeaderImageUrl] = useState('');
    const [headerMediaFile, setHeaderMediaFile] = useState(null);
    const headerMediaInputRef = useRef(null);

    // Fetch templates (always fresh — no cached data)
    useEffect(() => {
        fetch('/api/templates?refresh=1')
            .then(r => r.json())
            .then(data => { if (data.success) setTemplates(data.data); })
            .catch(() => { });
    }, []);

    // When template changes, reset variable values
    const handleTemplateChange = (e) => {
        const name = e.target.value;
        setSelectedTemplate(name);
        setHeaderImageUrl('');
        setHeaderMediaFile(null);
        const tpl = templates.find(t => t.name === name);
        if (tpl) {
            const initial = {};
            tpl.variables.forEach(v => { initial[v] = ''; });
            setVariableValues(initial);
        } else {
            setVariableValues({});
        }
    };

    const selectedTemplateInfo = templates.find(t => t.name === selectedTemplate);

    async function handleSend() {
        if (!phone || phone.length !== 10) {
            showToast('❌ Enter a valid 10-digit phone number', true);
            return;
        }
        const cleanPhone = '91' + phone;
        setSending(true);

        try {
            if (activeTab === 'text') {
                if (!message.trim()) { showToast('❌ Type a message', true); setSending(false); return; }
                const res = await fetch('/api/inbox/reply', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ phone_number: cleanPhone, message: message.trim() }),
                });
                const json = await res.json();
                if (json.success) { onSuccess(cleanPhone); onClose(); }
                else showToast('❌ ' + json.error, true);
            } else {
                if (!selectedTemplate) { showToast('❌ Please select a template', true); setSending(false); return; }

                // Validate media if template has media header
                if (selectedTemplateInfo?.headerFormat && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(selectedTemplateInfo.headerFormat)) {
                    if (!headerImageUrl.trim() && !headerMediaFile) {
                        showToast(`❌ Please provide the header ${selectedTemplateInfo.headerFormat.toLowerCase()}`, true);
                        setSending(false);
                        return;
                    }
                }

                // Check all variable values filled
                const missing = selectedTemplateInfo?.variables.filter(v => !variableValues[v]?.trim());
                if (missing && missing.length > 0) {
                    showToast(`❌ Fill in: ${missing.join(', ')}`, true);
                    setSending(false);
                    return;
                }

                let mediaId = null;
                if (headerMediaFile) {
                    try {
                        const mediaFormData = new FormData();
                        mediaFormData.append('file', headerMediaFile);
                        const mediaRes = await fetch('/api/media', { method: 'POST', body: mediaFormData });
                        const mediaData = await mediaRes.json();
                        if (!mediaData.success) { showToast('❌ Failed to upload media file', true); setSending(false); return; }
                        mediaId = mediaData.mediaId;
                    } catch (err) { showToast('❌ Error uploading media', true); setSending(false); return; }
                }

                // Build components — header first
                const components = [];
                if (selectedTemplateInfo?.headerFormat && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(selectedTemplateInfo.headerFormat)) {
                    const mediaType = selectedTemplateInfo.headerFormat.toLowerCase();
                    if (mediaId) {
                        components.push({
                            type: 'header',
                            parameters: [{ type: mediaType, [mediaType]: { id: mediaId } }]
                        });
                    } else if (headerImageUrl.trim()) {
                        components.push({
                            type: 'header',
                            parameters: [{ type: mediaType, [mediaType]: { link: headerImageUrl.trim() } }]
                        });
                    }
                }
                if (selectedTemplateInfo?.variables.length > 0) {
                    components.push({
                        type: 'body',
                        parameters: selectedTemplateInfo.variables.map(v => ({
                            type: 'text',
                            text: (variableValues[v] || '').replace(/[\r\n]+/g, ' ').trim(),
                        }))
                    });
                }

                const res = await fetch('/api/send-message', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        phone_number: cleanPhone,
                        template_name: selectedTemplate,
                        language: selectedTemplateInfo?.language || 'en_US',
                        components,
                    }),
                });
                const json = await res.json();
                if (json.success) { onSuccess(cleanPhone); onClose(); }
                else showToast('❌ ' + (json.error || 'Send failed'), true);
            }
        } catch {
            showToast('❌ Network error', true);
        } finally {
            setSending(false);
        }
    }

    return (
        <div className={styles.overlay} onClick={e => e.target === e.currentTarget && onClose()}>
            <div className={styles.modal}>
                <div className={styles.title}>✏️ New Message</div>
                <div className={styles.subtitle}>Send a WhatsApp message to any number</div>

                {/* Phone field */}
                <label className={styles.label}>
                    Phone Number <span className={styles.hint}>(10-digit mobile number)</span>
                </label>
                <div className={styles.phoneRow}>
                    <div className={styles.phonePrefix}>+91</div>
                    <input
                        className={styles.phoneInput}
                        type="tel"
                        placeholder="9876543210"
                        maxLength={10}
                        value={phone}
                        onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        onKeyDown={e => {
                            const allowed = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End'];
                            if (!allowed.includes(e.key) && !/^\d$/.test(e.key)) e.preventDefault();
                        }}
                        onPaste={e => {
                            e.preventDefault();
                            setPhone(e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 10));
                        }}
                        autoFocus
                    />
                    <div className={`${styles.phoneCounter} ${phone.length === 10 ? styles.phoneCounterDone : ''}`}>
                        {phone.length}/10
                    </div>
                </div>

                {/* Tabs */}
                <label className={styles.label}>Message Type</label>
                <div className={styles.tabs}>
                    {['text', 'template'].map(tab => (
                        <button
                            key={tab}
                            className={`${styles.tab} ${activeTab === tab ? styles.tabActive : ''}`}
                            onClick={() => setActiveTab(tab)}
                        >
                            {tab === 'text' ? '💬 Text Message' : '📋 Template'}
                        </button>
                    ))}
                </div>

                {/* Text Tab */}
                {activeTab === 'text' && (
                    <div>
                        <label className={styles.label}>Message</label>
                        <textarea
                            className={styles.textarea}
                            placeholder="Type your message..."
                            value={message}
                            onChange={e => setMessage(e.target.value)}
                        />
                        <div className={styles.note}>
                            ⚠️ Text messages only work if the user sent you a message within the last 24 hours. Use a Template for new contacts.
                        </div>
                    </div>
                )}

                {/* Template Tab */}
                {activeTab === 'template' && (
                    <div>
                        <label className={styles.label}>Select Template</label>
                        <select
                            className={styles.select}
                            value={selectedTemplate}
                            onChange={handleTemplateChange}
                        >
                            <option value="">-- Choose a template --</option>
                            {templates.map(t => (
                                <option key={t.id} value={t.name}>
                                    {t.name}  ({t.language})
                                </option>
                            ))}
                        </select>

                        {/* Dynamic variable fields */}
                        {['IMAGE', 'VIDEO', 'DOCUMENT'].includes(selectedTemplateInfo?.headerFormat) && (
                            <div className={styles.variablesBlock} style={{ marginTop: '14px' }}>
                                <div className={styles.variablesTitle}>📎 Header {selectedTemplateInfo.headerFormat}</div>
                                <div className={styles.variableRow}>
                                    <label className={styles.variableLabel}>Option 1: Public URL</label>
                                    <input
                                        className={styles.input}
                                        type="url"
                                        placeholder={`https://yoursite.com/file.${selectedTemplateInfo.headerFormat === 'IMAGE' ? 'jpg' : selectedTemplateInfo.headerFormat === 'VIDEO' ? 'mp4' : 'pdf'}`}
                                        value={headerImageUrl}
                                        onChange={e => {setHeaderImageUrl(e.target.value); setHeaderMediaFile(null);}}
                                    />
                                </div>
                                <div style={{ textAlign: 'center', margin: '8px 0', color: 'var(--text-muted, #888)' }}>— OR —</div>
                                <div className={styles.variableRow}>
                                    <label className={styles.variableLabel}>Option 2: Upload File</label>
                                    <input
                                        type="file"
                                        ref={headerMediaInputRef}
                                        style={{ display: 'none' }}
                                        accept={selectedTemplateInfo.headerFormat === 'IMAGE' ? 'image/*' : selectedTemplateInfo.headerFormat === 'VIDEO' ? 'video/mp4' : '.pdf,.doc,.docx'}
                                        onChange={e => {
                                            if (e.target.files && e.target.files[0]) {
                                                setHeaderMediaFile(e.target.files[0]);
                                                setHeaderImageUrl('');
                                            }
                                        }}
                                    />
                                    <button 
                                        type="button"
                                        style={{ padding: '8px', fontSize: '14px', width: '100%', border: '1px solid #ccc', borderRadius: '4px', cursor: 'pointer', backgroundColor: headerMediaFile ? '#e0f2fe' : '#f9f9f9', color: headerMediaFile ? '#0284c7' : '#333' }}
                                        onClick={() => headerMediaInputRef.current.click()}
                                    >
                                        {headerMediaFile ? `📎 ${headerMediaFile.name}` : 'Upload File From Computer'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {selectedTemplateInfo?.headerFormat && !['IMAGE', 'VIDEO', 'DOCUMENT'].includes(selectedTemplateInfo.headerFormat) && (
                            <div className={styles.note} style={{ marginTop: '12px' }}>
                                ℹ️ This template has a <strong>{selectedTemplateInfo.headerFormat}</strong> header (handled by Meta automatically).
                            </div>
                        )}
                        {selectedTemplateInfo && selectedTemplateInfo.variables.length === 0 && !selectedTemplateInfo.headerFormat && (
                            <div className={styles.note} style={{ marginTop: '12px' }}>
                                ✅ This template has no variables. It will be sent as-is.
                            </div>
                        )}

                        {selectedTemplateInfo && selectedTemplateInfo.variables.length > 0 && (
                            <div className={styles.variablesBlock}>
                                <div className={styles.variablesTitle}>
                                    📝 Fill in Template Variables
                                </div>
                                {selectedTemplateInfo.variables.map((variable, idx) => (
                                    <div key={variable} className={styles.variableRow}>
                                        <label className={styles.variableLabel}>
                                            <span className={styles.variableNum}>&#123;&#123;{idx + 1}&#125;&#125;</span>
                                            {variable.replace(/_/g, ' ')}
                                        </label>
                                        <input
                                            className={styles.input}
                                            type="text"
                                            placeholder={`Enter ${variable.replace(/_/g, ' ')}...`}
                                            value={variableValues[variable] || ''}
                                            onChange={e => setVariableValues(prev => ({
                                                ...prev,
                                                [variable]: e.target.value,
                                            }))}
                                        />
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className={styles.note} style={{ marginTop: '12px' }}>
                            💡 Templates work for any number at any time. Make sure the template is Active in Meta.
                        </div>
                    </div>
                )}

                <div className={styles.actions}>
                    <button className={styles.btnCancel} onClick={onClose}>Cancel</button>
                    <button className={styles.btnSend} onClick={handleSend} disabled={sending}>
                        {sending ? '⏳ Sending...' : 'Send ➤'}
                    </button>
                </div>
            </div>
        </div>
    );
}
