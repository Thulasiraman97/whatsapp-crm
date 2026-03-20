import { useState } from 'react';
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
    const [name, setName] = useState('');
    const [category, setCategory] = useState('MARKETING');
    const [language, setLanguage] = useState('en_US');

    // Header
    const [headerType, setHeaderType] = useState('none'); // none | TEXT | IMAGE | VIDEO | DOCUMENT
    const [headerText, setHeaderText] = useState('');

    // Body
    const [bodyText, setBodyText] = useState('');
    const [exampleValues, setExampleValues] = useState(['', '']);

    // Footer
    const [footerText, setFooterText] = useState('');

    // Buttons
    const [buttons, setButtons] = useState([]);

    const [submitting, setSubmitting] = useState(false);

    // ── Live preview payload ────────────────────────────────────────────
    const buildPayload = () => {
        const components = [];

        if (headerType === 'TEXT' && headerText.trim()) {
            components.push({
                type: 'HEADER',
                format: 'TEXT',
                text: headerText,
                example: { header_text: [exampleValues[0] || 'Sample Header'] },
            });
        }

        if (bodyText.trim()) {
            const exampleBody = exampleValues.filter(v => v.trim()).length > 0
                ? [exampleValues.map(v => v || 'Sample')]
                : undefined;
            components.push({
                type: 'BODY',
                text: bodyText,
                ...(exampleBody && { example: { body_text: exampleBody } }),
            });
        }

        if (footerText.trim()) {
            components.push({ type: 'FOOTER', text: footerText });
        }

        if (buttons.length > 0) {
            components.push({
                type: 'BUTTONS',
                buttons: buttons.map(b => {
                    if (b.type === 'QUICK_REPLY') return { type: 'QUICK_REPLY', text: b.text };
                    if (b.type === 'URL') return { type: 'URL', text: b.text, url: b.url || 'https://example.com/{{1}}' };
                    if (b.type === 'PHONE_NUMBER') return { type: 'PHONE_NUMBER', text: b.text, phone_number: b.phone || '+1234567890' };
                    return b;
                }),
            });
        }

        return {
            name: name.trim() || 'template_name',
            language: language,
            category,
            components,
        };
    };

    // ── Insert variable placeholder ───────────────────────────────────
    const insertVariable = (field) => {
        const nextNum = (bodyText.match(/\{\{(\d+)\}\}/g) || []).length + 1;
        const placeholder = `{{${nextNum}}}`;
        setBodyText(prev => prev + placeholder);
    };

    // ── Add button ────────────────────────────────────────────────────
    const addButton = (type) => {
        if (buttons.length >= 10) return;
        setButtons(prev => [
            ...prev,
            { id: Date.now(), type, text: '', url: '', phone: '' },
        ]);
    };

    const removeButton = (id) => {
        setButtons(prev => prev.filter(b => b.id !== id));
    };

    const updateButton = (id, field, value) => {
        setButtons(prev => prev.map(b => b.id === id ? { ...b, [field]: value } : b));
    };

    // ── Submit ─────────────────────────────────────────────────────────
    const handleSubmit = async () => {
        if (!name.trim()) { showToast('❌ Template name is required', true); return; }
        if (!bodyText.trim()) { showToast('❌ Body text is required', true); return; }
        if (headerType === 'TEXT' && !headerText.trim()) { showToast('❌ Header text is required when header type is TEXT', true); return; }
        if (buttons.some(b => !b.text.trim())) { showToast('❌ All buttons must have text', true); return; }
        if (buttons.some(b => b.type === 'URL' && !b.url.trim())) { showToast('❌ URL buttons must have a URL', true); return; }
        if (buttons.some(b => b.type === 'PHONE_NUMBER' && !b.phone.trim())) { showToast('❌ Phone buttons must have a phone number', true); return; }

        const payload = buildPayload();
        setSubmitting(true);
        try {
            const res = await fetch('/api/templates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const json = await res.json();
            if (!res.ok || !json.success) {
                throw new Error(json.error || 'Failed to create template');
            }
            showToast(`✅ Template "${payload.name}" created successfully! It will be reviewed by Meta.`);
            // Navigate to bulk send after short delay
            setTimeout(() => {
                if (onBack) onBack();
            }, 1500);
        } catch (err) {
            showToast(`❌ ${err.message}`, true);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className={styles.page}>
            <div className={styles.topBar}>
                <button className={styles.backBtn} onClick={onBack}>← Dashboard</button>
                <h2 className={styles.title}>Create WhatsApp Template</h2>
            </div>

            <div className={styles.layout}>
                {/* ── Form ── */}
                <div className={styles.form}>

                    {/* Template Name */}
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
                            <span className={styles.hint}>Lowercase with underscores only, max 512 characters</span>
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
                        <h3 className={styles.sectionTitle}>Header (optional)</h3>
                        <div className={styles.field}>
                            <label className={styles.label}>Header Type</label>
                            <select className={styles.select} value={headerType} onChange={e => setHeaderType(e.target.value)}>
                                <option value="none">None</option>
                                <option value="TEXT">Text</option>
                                <option value="IMAGE">Image (future)</option>
                                <option value="VIDEO">Video (future)</option>
                                <option value="DOCUMENT">Document (future)</option>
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
                                <span className={styles.hint}>Type your header text. Supports {"{{1}}"}, {"{{2}}"}... variables (use buttons below to insert).</span>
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
                                onChange={e => setBodyText(e.target.value)}
                            />
                            <div className={styles.varRow}>
                                <button type="button" className={styles.varBtn} onClick={() => insertVariable('body')}>
                                    + Insert {"{{n}}"} Variable
                                </button>
                                <span className={styles.varHint}>Click while typing body to add {"{{1}}"}, {"{{2}}"}...</span>
                            </div>
                        </div>
                        <div className={styles.field}>
                            <label className={styles.label}>Example Values (for preview)</label>
                            <div className={styles.exampleGrid}>
                                {(bodyText.match(/\{\{(\d+)\}\}/g) || []).map((v, i) => (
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
                                {((bodyText.match(/\{\{(\d+)\}\}/g) || []).length === 0) && (
                                    <span className={styles.hint}>Insert variables above to see example fields</span>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Footer */}
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Footer (optional)</h3>
                        <div className={styles.field}>
                            <label className={styles.label}>Footer Text</label>
                            <input
                                className={styles.input}
                                type="text"
                                placeholder="e.g. Reply STOP to unsubscribe"
                                value={footerText}
                                onChange={e => setFooterText(e.target.value)}
                                maxLength={60}
                            />
                            <span className={styles.hint}>Max 60 characters</span>
                        </div>
                    </section>

                    {/* Buttons */}
                    <section className={styles.section}>
                        <h3 className={styles.sectionTitle}>Buttons (optional, max 10)</h3>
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
                        <button
                            className={styles.submitBtn}
                            onClick={handleSubmit}
                            disabled={submitting}
                        >
                            {submitting ? 'Creating...' : 'Submit to Meta'}
                        </button>
                    </div>
                </div>

                {/* ── Live Preview ── */}
                <div className={styles.preview}>
                    <h3 className={styles.sectionTitle}>Payload Preview</h3>
                    <pre className={styles.json}>{JSON.stringify(buildPayload(), null, 2)}</pre>
                </div>
            </div>
        </div>
    );
}
