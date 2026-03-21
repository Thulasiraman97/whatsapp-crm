import { useState, useRef, useEffect } from 'react';
import styles from './TemplatesPage.module.css';

const LANGUAGES = [
    { code: 'en', label: 'English (en)' },
    { code: 'en_US', label: 'English US (en_US)' },
    { code: 'hi', label: 'Hindi (hi)' },
    { code: 'ar', label: 'Arabic (ar)' },
    { code: 'es', label: 'Spanish (es)' },
    { code: 'pt', label: 'Portuguese (pt)' },
    { code: 'id', label: 'Indonesian (id)' },
    { code: 'zh_CN', label: 'Chinese Simplified (zh_CN)' },
    { code: 'zh_TW', label: 'Chinese Traditional (zh_TW)' },
    { code: 'fr', label: 'French (fr)' },
    { code: 'de', label: 'German (de)' },
    { code: 'it', label: 'Italian (it)' },
    { code: 'ja', label: 'Japanese (ja)' },
    { code: 'ko', label: 'Korean (ko)' },
    { code: 'ru', label: 'Russian (ru)' },
    { code: 'tr', label: 'Turkish (tr)' },
    { code: 'vi', label: 'Vietnamese (vi)' },
    { code: 'th', label: 'Thai (th)' },
    { code: 'ms', label: 'Malay (ms)' },
    { code: 'bn', label: 'Bengali (bn)' },
];

const CATEGORIES = ['MARKETING', 'UTILITY', 'AUTHENTICATION'];
const BUTTON_TYPES = ['QUICK_REPLY', 'URL', 'PHONE_NUMBER'];

export default function TemplatesPage({ showToast, onBack }) {
    const [viewMode, setViewMode] = useState('list'); // 'list' | 'create'
    const [templatesList, setTemplatesList] = useState([]);
    const [loadingTemplates, setLoadingTemplates] = useState(true);
    const [name, setName] = useState('');
    const [category, setCategory] = useState('MARKETING');
    const [language, setLanguage] = useState('en_US');

    // Header
    const [headerType, setHeaderType] = useState('TEXT');
    const [headerText, setHeaderText] = useState('');
    const [headerMediaFile, setHeaderMediaFile] = useState(null); // { file, previewUrl }
    const headerFileRef = useRef();

    // Body
    const [bodyText, setBodyText] = useState('');
    const [exampleValues, setExampleValues] = useState([]);

    // Footer
    const [footerText, setFooterText] = useState('');

    // Buttons
    const [buttons, setButtons] = useState([]);

    const [submitting, setSubmitting] = useState(false);

    const fetchTemplatesList = async () => {
        setLoadingTemplates(true);
        try {
            const res = await fetch('/api/templates?status=ALL');
            const data = await res.json();
            if (res.ok && data.success) {
                setTemplatesList(data.data || []);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoadingTemplates(false);
        }
    };

    useEffect(() => {
        if (viewMode === 'list') fetchTemplatesList();
    }, [viewMode]);

    const handleDeleteTemplate = async (templateName) => {
        if (!window.confirm(`Delete template "${templateName}"? This action cannot be undone.`)) return;
        try {
            const res = await fetch(`/api/templates/${templateName}`, { method: 'DELETE' });
            if (res.ok) {
                showToast(`✅ Template ${templateName} deleted`);
                fetchTemplatesList();
            } else {
                showToast(`❌ Failed to delete ${templateName}`, true);
            }
        } catch (err) {
            showToast(`❌ ${err.message}`, true);
        }
    };

    const handleEditTemplate = (t) => {
        setName(t.name);
        setLanguage(t.language);
        setCategory(t.category);
        setBodyText(t.preview || '');
        setHeaderType('TEXT');
        setHeaderText('');
        setButtons([]);
        setExampleValues([]);
        setViewMode('create');
    };

    const handleCreateNew = () => {
        setName('');
        setLanguage('en_US');
        setCategory('MARKETING');
        setBodyText('');
        setHeaderType('TEXT');
        setHeaderText('');
        setButtons([]);
        setExampleValues([]);
        setViewMode('create');
    };

    // ── Build API payload ──────────────────────────────────────────────
    const buildPayload = () => {
        const components = [];

        if (headerType === 'TEXT' && headerText.trim()) {
            components.push({
                type: 'HEADER',
                format: 'TEXT',
                text: headerText,
                example: { header_text: [exampleValues[0] || 'Sample Header'] },
            });
        } else if (headerType === 'IMAGE' && headerMediaFile) {
            components.push({
                type: 'HEADER',
                format: 'IMAGE',
                example: { header_handle: ['<uploaded_media_id>'] },
            });
        } else if (headerType === 'VIDEO' && headerMediaFile) {
            components.push({
                type: 'HEADER',
                format: 'VIDEO',
                example: { header_handle: ['<uploaded_media_id>'] },
            });
        } else if (headerType === 'DOCUMENT' && headerMediaFile) {
            components.push({
                type: 'HEADER',
                format: 'DOCUMENT',
                example: { header_handle: ['<uploaded_media_id>'] },
            });
        }

        if (bodyText.trim()) {
            const filledExamples = exampleValues.filter(v => v.trim());
            components.push({
                type: 'BODY',
                text: bodyText,
                example: filledExamples.length > 0
                    ? { body_text: [filledExamples.map(v => v)] }
                    : undefined,
            });
        }

        if (footerText.trim()) {
            components.push({ type: 'FOOTER', text: footerText });
        }

        if (buttons.length > 0) {
            const validButtons = buttons.filter(b => b.text.trim());
            if (validButtons.length > 0) {
                components.push({
                    type: 'BUTTONS',
                    buttons: validButtons.map(b => {
                        if (b.type === 'QUICK_REPLY') return { type: 'QUICK_REPLY', text: b.text };
                        if (b.type === 'URL') return { type: 'URL', text: b.text, url: b.url || 'https://example.com/{{1}}' };
                        if (b.type === 'PHONE_NUMBER') return { type: 'PHONE_NUMBER', text: b.text, phone_number: b.phone || '+1234567890' };
                        return null;
                    }).filter(Boolean),
                });
            }
        }

        return { name: name.trim(), language, category, components };
    };

    // ── Helpers ────────────────────────────────────────────────────────
    const getBodyVariables = () => (bodyText.match(/\{\{(\d+)\}\}/g) || []).map(v => v);

    const insertVariable = () => {
        const count = getBodyVariables().length;
        const next = count + 1;
        setBodyText(prev => prev + `{{${next}}}`);
    };

    const addButton = (type) => {
        if (buttons.length >= 10) return;
        setButtons(prev => [...prev, { id: Date.now(), type, text: '', url: '', phone: '' }]);
    };

    const removeButton = (id) => setButtons(prev => prev.filter(b => b.id !== id));
    const updateButton = (id, field, value) => {
        setButtons(prev => prev.map(b => b.id === id ? { ...b, [field]: value } : b));
    };

    const handleHeaderMediaChange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const previewUrl = URL.createObjectURL(file);
        setHeaderMediaFile({ file, previewUrl });
    };

    const getSubstitutedBody = () => {
        let text = bodyText;
        exampleValues.forEach((v, i) => {
            text = text.replace(new RegExp(`\\{\\{${i + 1}\\}\\}`, 'g'), v || `{{${i + 1}}}`);
        });
        return text;
    };

    // ── Submit ─────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        if (!name.trim()) { showToast('❌ Template name is required', true); return; }
        if (!bodyText.trim()) { showToast('❌ Body text is required', true); return; }
        if (headerType === 'TEXT' && !headerText.trim()) { showToast('❌ Header text is required', true); return; }

        const payload = buildPayload();

        // Validate buttons
        for (const b of buttons) {
            if (!b.text.trim()) { showToast('❌ All buttons must have text', true); return; }
            if (b.type === 'URL' && !b.url.trim()) { showToast('❌ URL buttons need a URL', true); return; }
            if (b.type === 'PHONE_NUMBER' && !b.phone.trim()) { showToast('❌ Phone buttons need a number', true); return; }
        }

        setSubmitting(true);
        try {
            // If header has media, upload first
            let finalPayload = { ...payload };
            if (headerMediaFile && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerType)) {
                const formData = new FormData();
                formData.append('file', headerMediaFile.file);
                formData.append('type', headerMediaFile.file.type);
                formData.append('messaging_product', 'whatsapp');

                const uploadRes = await fetch('/api/media', { method: 'POST', body: formData });
                const uploadJson = await uploadRes.json();
                if (!uploadRes.ok || !uploadJson.success) throw new Error(uploadJson.error || 'Media upload failed');

                const mediaId = uploadJson.mediaId;
                // Replace header component with media handle
                finalPayload.components = payload.components.map(c => {
                    if (c.type === 'HEADER') {
                        return { type: 'HEADER', format: headerType, example: { header_handle: [mediaId] } };
                    }
                    return c;
                });
            }

            const res = await fetch('/api/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(finalPayload),
            });
            const json = await res.json();
            if (!res.ok || !json.success) throw new Error(json.error || 'Failed to create template');

            showToast(`✅ Template "${payload.name}" created! Pending Meta review.`);
            setTimeout(() => { fetchTemplatesList(); setViewMode('list'); }, 1800);
        } catch (err) {
            showToast(`❌ ${err.message}`, true);
        } finally {
            setSubmitting(false);
        }
    };

    // ── Render WhatsApp preview bubble ──────────────────────────────────
    const renderPreview = () => {
        const vars = getBodyVariables();
        const substitutedBody = getSubstitutedBody();
        const hasHeader = (headerType === 'TEXT' && headerText) || (headerMediaFile && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerType));

        return (
            <div className={styles.waPreview}>
                <div className={styles.waPreviewLabel}>WhatsApp Template Preview</div>
                <div className={styles.waBubble}>
                    {hasHeader && (
                        <div className={styles.waHeader}>
                            {headerType === 'TEXT' && <div className={styles.waHeaderText}>{headerText || 'Header Text'}</div>}
                            {headerType === 'IMAGE' && headerMediaFile && (
                                <img src={headerMediaFile.previewUrl} alt="header" className={styles.waHeaderMedia} />
                            )}
                            {headerType === 'VIDEO' && headerMediaFile && (
                                <video src={headerMediaFile.previewUrl} className={styles.waHeaderMedia} controls />
                            )}
                            {headerType === 'DOCUMENT' && headerMediaFile && (
                                <div className={styles.waDoc}><span>📄</span> {headerMediaFile.file.name}</div>
                            )}
                        </div>
                    )}
                    <div className={styles.waBody}>
                        <div className={styles.waBodyText}>{substitutedBody || 'Body text goes here...'}</div>
                    </div>
                    {footerText && <div className={styles.waFooter}>{footerText}</div>}
                    {buttons.length > 0 && (
                        <div className={styles.waButtons}>
                            {buttons.filter(b => b.text.trim()).map(btn => (
                                <div key={btn.id} className={`${styles.waBtn} ${btn.type === 'URL' ? styles.waBtnUrl : ''}`}>
                                    {btn.type === 'QUICK_REPLY' ? btn.text : btn.type === 'URL' ? `🔗 ${btn.text}` : `📞 ${btn.text}`}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <div className={styles.waMeta}>
                    <span className={styles.waLang}>{language}</span>
                    <span className={styles.waCat}>{category}</span>
                </div>
            </div>
        );
    };

    return (
        <div className={styles.page}>
            <div className={styles.topBar}>
                <button className={styles.backBtn} onClick={viewMode === 'list' ? onBack : () => setViewMode('list')}>
                    ← {viewMode === 'list' ? 'Dashboard' : 'Back to List'}
                </button>
                <h2 className={styles.title}>{viewMode === 'list' ? 'WhatsApp Templates' : 'Create Template'}</h2>
                {viewMode === 'list' && (
                    <button className={styles.primaryBtn} style={{ marginLeft: 'auto', padding: '10px 20px', fontSize: '12px' }} onClick={handleCreateNew}>
                        + Add Template
                    </button>
                )}
            </div>

            {viewMode === 'list' ? (
                <div className={styles.form}>
                    {loadingTemplates ? (
                        <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px' }}>Loading templates...</div>
                    ) : templatesList.length === 0 ? (
                        <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px' }}>
                            <div style={{ marginBottom: '16px' }}>No templates found. Create one to get started!</div>
                            <button className={styles.primaryBtn} onClick={handleCreateNew}>
                                + Create New Template
                            </button>
                        </div>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                                <thead>
                                    <tr style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-muted)', textAlign: 'left' }}>
                                        <th style={{ padding: '16px 12px', fontWeight: '600' }}>Template Name</th>
                                        <th style={{ padding: '16px 12px', fontWeight: '600' }}>Category</th>
                                        <th style={{ padding: '16px 12px', fontWeight: '600' }}>Language</th>
                                        <th style={{ padding: '16px 12px', fontWeight: '600' }}>Status</th>
                                        <th style={{ padding: '16px 12px', fontWeight: '600' }}>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {templatesList.map((t, idx) => (
                                        <tr key={idx} style={{ borderBottom: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                                            <td style={{ padding: '12px 12px', fontWeight: '500' }}>{t.name}</td>
                                            <td style={{ padding: '12px 12px', textTransform: 'capitalize' }}>{t.category?.toLowerCase()}</td>
                                            <td style={{ padding: '12px 12px' }}>{t.language}</td>
                                            <td style={{ padding: '12px 12px' }}>
                                                <span style={{
                                                    fontSize: '11px', fontWeight: '600', padding: '4px 8px', borderRadius: '12px',
                                                    background: t.status === 'APPROVED' ? 'rgba(16,185,129,0.1)' : t.status === 'REJECTED' ? 'rgba(239,68,68,0.1)' : 'rgba(245,158,11,0.1)',
                                                    color: t.status === 'APPROVED' ? '#10b981' : t.status === 'REJECTED' ? '#ef4444' : '#f59e0b'
                                                }}>
                                                    {t.status}
                                                </span>
                                            </td>
                                            <td style={{ padding: '12px 12px' }}>
                                                <button className={styles.varBtn} style={{ marginRight: '8px' }} onClick={() => handleEditTemplate(t)}>📝 Edit</button>
                                                <button className={styles.removeBtn} style={{ display: 'inline-flex', padding: '5px 8px', width: 'auto', height: 'auto' }} onClick={() => handleDeleteTemplate(t.name)}>🗑️ Delete</button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            ) : (
            <div className={styles.layout}>
                {/* ── Form ── */}
                <div className={styles.form}>

                    {/* Basic Info */}
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Basic Info</h3>
                        <div className={styles.field}>
                            <label className={styles.label}>Template Name <span className={styles.req}>*</span></label>
                            <input
                                className={styles.input}
                                type="text"
                                placeholder="e.g. course_enrollment_reminder"
                                value={name}
                                onChange={e => setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
                                maxLength={512}
                            />
                            <span className={styles.hint}>Lowercase + underscores only, no spaces, max 512 chars</span>
                        </div>
                        <div className={styles.row}>
                            <div className={styles.field}>
                                <label className={styles.label}>Category <span className={styles.req}>*</span></label>
                                <select className={styles.select} value={category} onChange={e => setCategory(e.target.value)}>
                                    {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>
                            <div className={styles.field}>
                                <label className={styles.label}>Language <span className={styles.req}>*</span></label>
                                <select className={styles.select} value={language} onChange={e => setLanguage(e.target.value)}>
                                    {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                                </select>
                            </div>
                        </div>
                    </section>

                    {/* Header */}
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Header</h3>
                        <div className={styles.field}>
                            <label className={styles.label}>Header Type</label>
                            <select className={styles.select} value={headerType} onChange={e => { setHeaderType(e.target.value); setHeaderMediaFile(null); }}>
                                <option value="none">None</option>
                                <option value="TEXT">Text</option>
                                <option value="IMAGE">Image</option>
                                <option value="VIDEO">Video</option>
                                <option value="DOCUMENT">Document</option>
                            </select>
                        </div>

                        {headerType === 'TEXT' && (
                            <div className={styles.field}>
                                <label className={styles.label}>Header Text</label>
                                <input
                                    className={styles.input}
                                    type="text"
                                    placeholder="e.g. Don't miss the {{1}}!"
                                    value={headerText}
                                    onChange={e => setHeaderText(e.target.value)}
                                    maxLength={60}
                                />
                                <span className={styles.hint}>Max 60 chars. Use {"{{n}}"} for variables.</span>
                            </div>
                        )}

                        {['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerType) && (
                            <div className={styles.field}>
                                <label className={styles.label}>Upload {headerType.toLowerCase()}</label>
                                <div
                                    className={styles.dropZone}
                                    onClick={() => headerFileRef.current?.click()}
                                >
                                    {headerMediaFile ? (
                                        <div className={styles.dropZonePreview}>
                                            {headerType === 'IMAGE' && <img src={headerMediaFile.previewUrl} alt="preview" className={styles.dropZoneImg} />}
                                            {headerType === 'VIDEO' && <video src={headerMediaFile.previewUrl} className={styles.dropZoneImg} />}
                                            {headerType === 'DOCUMENT' && <span>📄 {headerMediaFile.file.name}</span>}
                                            <span className={styles.dropZoneChange}>Click to change</span>
                                        </div>
                                    ) : (
                                        <div className={styles.dropZoneEmpty}>
                                            <span className={styles.dropZoneIcon}>📎</span>
                                            <span>Click to upload {headerType.toLowerCase()}</span>
                                            <span className={styles.dropZoneHint}>PNG, JPG, MP4, PDF — max 16MB</span>
                                        </div>
                                    )}
                                </div>
                                <input
                                    ref={headerFileRef}
                                    type="file"
                                    accept={headerType === 'IMAGE' ? 'image/*' : headerType === 'VIDEO' ? 'video/*' : 'application/pdf'}
                                    style={{ display: 'none' }}
                                    onChange={handleHeaderMediaChange}
                                />
                            </div>
                        )}
                    </section>

                    {/* Body */}
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Body <span className={styles.req}>*</span></h3>
                        <div className={styles.field}>
                            <label className={styles.label}>Body Text</label>
                            <textarea
                                className={styles.textarea}
                                rows={5}
                                placeholder="Hi {{1}}, enroll now in {{2}} and get 30% off!"
                                value={bodyText}
                                onChange={e => {
                                    setBodyText(e.target.value);
                                    const vars = (e.target.value.match(/\{\{(\d+)\}\}/g) || []);
                                    setExampleValues(prev => {
                                        const next = Array(vars.length).fill('');
                                        return prev.slice(0, vars.length).map((v, i) => v || next[i]);
                                    });
                                }}
                            />
                            <div className={styles.varRow}>
                                <button type="button" className={styles.varBtn} onClick={insertVariable}>
                                    + Insert {"{{n}}"} Variable
                                </button>
                            </div>
                        </div>

                        {getBodyVariables().length > 0 && (
                            <div className={styles.field}>
                                <label className={styles.label}>Example Values</label>
                                <div className={styles.exampleGrid}>
                                    {getBodyVariables().map((v, i) => (
                                        <div key={i} className={styles.exampleItem}>
                                            <span className={styles.exampleLabel}>{v}</span>
                                            <input
                                                className={styles.input}
                                                type="text"
                                                placeholder="example value"
                                                value={exampleValues[i] || ''}
                                                onChange={e => {
                                                    const updated = [...exampleValues];
                                                    updated[i] = e.target.value;
                                                    setExampleValues(updated);
                                                }}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Footer */}
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Footer</h3>
                        <div className={styles.field}>
                            <label className={styles.label}>Footer Text</label>
                            <input
                                className={styles.input}
                                type="text"
                                placeholder="Reply STOP to unsubscribe"
                                value={footerText}
                                onChange={e => setFooterText(e.target.value)}
                                maxLength={60}
                            />
                        </div>
                    </section>

                    {/* Buttons */}
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Buttons <span className={styles.hintInline}>(optional, max 10)</span></h3>
                        {buttons.map(btn => (
                            <div key={btn.id} className={styles.buttonItem}>
                                <select
                                    className={styles.select}
                                    value={btn.type}
                                    onChange={e => updateButton(btn.id, 'type', e.target.value)}
                                >
                                    {BUTTON_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                                <input
                                    className={styles.input}
                                    type="text"
                                    placeholder="Button text"
                                    value={btn.text}
                                    onChange={e => updateButton(btn.id, 'text', e.target.value)}
                                    maxLength={25}
                                />
                                {btn.type === 'URL' && (
                                    <input
                                        className={styles.input}
                                        type="text"
                                        placeholder="https://example.com/{{1}}"
                                        value={btn.url}
                                        onChange={e => updateButton(btn.id, 'url', e.target.value)}
                                    />
                                )}
                                {btn.type === 'PHONE_NUMBER' && (
                                    <input
                                        className={styles.input}
                                        type="text"
                                        placeholder="+1234567890"
                                        value={btn.phone}
                                        onChange={e => updateButton(btn.id, 'phone', e.target.value)}
                                    />
                                )}
                                <button type="button" className={styles.removeBtn} onClick={() => removeButton(btn.id)}>✕</button>
                            </div>
                        ))}
                        <div className={styles.btnRow}>
                            {BUTTON_TYPES.map(type => (
                                <button key={type} type="button" className={styles.addBtn} onClick={() => addButton(type)}>
                                    + {type.replace('_', ' ')}
                                </button>
                            ))}
                        </div>
                    </section>

                    {/* Submit */}
                    <div className={styles.submitRow}>
                        <button className={styles.cancelBtn} onClick={() => setViewMode('list')} disabled={submitting}>
                            Cancel & Back
                        </button>
                        <button className={styles.submitBtn} style={{ flex: 2 }} onClick={handleSubmit} disabled={submitting}>
                            {submitting ? 'Submitting...' : 'Submit to Meta'}
                        </button>
                    </div>
                </div>

                {/* ── WhatsApp Preview ── */}
                <div className={styles.preview}>
                    <h3 className={styles.sectionTitle}>Live Preview</h3>
                    {renderPreview()}
                </div>
            </div>
            )}
        </div>
    );
}
