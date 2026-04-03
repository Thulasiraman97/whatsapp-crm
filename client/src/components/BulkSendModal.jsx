import { useState, useEffect, useRef } from 'react';
import styles from './BulkSendModal.module.css';

export default function BulkSendModal({ onClose, showToast }) {
    const [templates, setTemplates] = useState([]);
    const [selectedTemplate, setSelectedTemplate] = useState('');
    const [file, setFile] = useState(null);
    const [headerMediaFile, setHeaderMediaFile] = useState(null);
    const [sending, setSending] = useState(false);
    const fileInputRef = useRef(null);
    const headerMediaInputRef = useRef(null);

    // Fetch templates on mount
    useEffect(() => {
        fetch('/api/templates?refresh=1')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    setTemplates(data.data);
                }
            })
            .catch(err => console.error('Error fetching templates:', err));
    }, []);

    const handleFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleHeaderMediaChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setHeaderMediaFile(e.target.files[0]);
        }
    };

    const getRequiredHeaders = () => {
        const t = templates.find(t => t.name === selectedTemplate);
        if (!t) return [];
        const headers = ['phone_number', ...t.variables];
        if (t.headerFormat === 'IMAGE') headers.push('image_url');
        return headers;
    };

    const downloadSampleCsv = () => {
        const headers = getRequiredHeaders();
        if (headers.length === 0) return;

        const csvContent = headers.join(',') + '\n' + headers.map(h => {
            if (h === 'phone_number') return '919876543210';
            if (h === 'image_url') return 'https://yoursite.com/banner.jpg';
            if (h === 'name') return 'John Doe';
            return 'sample_value';
        }).join(',');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sample_${selectedTemplate}_bulk.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const selectedTemplateInfo = templates.find(t => t.name === selectedTemplate);

    const handleSend = async () => {
        if (!selectedTemplate) {
            showToast?.('Please select a template', true);
            return;
        }
        if (!file) {
            showToast?.('Please select a CSV file', true);
            return;
        }

        setSending(true);

        let mediaId = null;
        if (headerMediaFile) {
            try {
                const mediaFormData = new FormData();
                mediaFormData.append('file', headerMediaFile);
                const mediaRes = await fetch('/api/media', {
                    method: 'POST',
                    body: mediaFormData,
                });
                const mediaData = await mediaRes.json();
                if (!mediaData.success) {
                    showToast?.('❌ Failed to upload media file', true);
                    setSending(false);
                    return;
                }
                mediaId = mediaData.mediaId;
            } catch (err) {
                showToast?.('❌ Error uploading media', true);
                setSending(false);
                return;
            }
        }

        const formData = new FormData();
        formData.append('template_name', selectedTemplate);
        formData.append('file', file);
        if (mediaId) {
            formData.append('media_id', mediaId);
        }

        try {
            const res = await fetch('/api/campaigns/bulk-upload', {
                method: 'POST',
                body: formData,
            });
            const contentType = res.headers.get("content-type");

            if (contentType && contentType.includes("application/json")) {
                const data = await res.json();
                if (data.success) {
                    showToast?.('✅ ' + data.message);
                    onClose();
                } else {
                    showToast?.('❌ ' + (data.error || 'Failed to upload'), true);
                }
            } else {
                // If it's not JSON, assume it is an excel Blob report
                const blob = await res.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                // try grabbing content-disposition from header
                let filename = `dispatch_report_${selectedTemplate}.xlsx`;
                const disposition = res.headers.get('content-disposition');
                if (disposition && disposition.indexOf('attachment') !== -1) {
                    const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
                    const matches = filenameRegex.exec(disposition);
                    if (matches != null && matches[1]) {
                        filename = matches[1].replace(/['"]/g, '');
                    }
                }
                a.download = filename;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.URL.revokeObjectURL(url);
                showToast?.('✅ Bulk Send initiated! Dispatch report downloaded.');
                onClose();
            }
        } catch (err) {
            showToast?.('❌ Network error during upload', true);
            console.error(err);
        } finally {
            setSending(false);
        }
    };

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={e => e.stopPropagation()}>
                <div className={styles.header}>
                    <h3 className={styles.title}>🚀 Bulk Send Campaign</h3>
                    <button className={styles.closeBtn} onClick={onClose}>&times;</button>
                </div>

                <div className={styles.body}>
                    <div className={styles.field}>
                        <label className={styles.label}>1. Select Template</label>
                        <select
                            className={styles.select}
                            value={selectedTemplate}
                            onChange={e => {
                                setSelectedTemplate(e.target.value);
                                setFile(null);
                                setHeaderMediaFile(null);
                            }}
                        >
                            <option value="">-- Choose a template --</option>
                            {templates.map(t => (
                                <option key={t.id} value={t.name}>
                                    {t.name} ({t.language}){t.headerFormat === 'IMAGE' ? ' 🖼️' : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    {selectedTemplate && (
                        <div className={styles.infoBox}>
                            <p className={styles.infoText}>
                                Your CSV file <strong>MUST</strong> contain these exact column headers:
                            </p>
                            <div className={styles.codeBlock}>
                                {getRequiredHeaders().join(', ')}
                            </div>
                            {['IMAGE', 'VIDEO', 'DOCUMENT'].includes(selectedTemplateInfo?.headerFormat) && (
                                <p className={styles.infoText} style={{ marginTop: '10px', color: '#f59e0b' }}>
                                    🖼️ <strong>Note:</strong> You can upload a media file below to use for all contacts, OR provide a public URL in the CSV column (if applicable).
                                </p>
                            )}
                            <button className={styles.downloadBtn} onClick={downloadSampleCsv}>
                                📥 Download Sample CSV
                            </button>
                        </div>
                    )}

                    {selectedTemplate && (
                        <div className={styles.field} style={{ marginTop: '8px' }}>
                            <label className={styles.label}>2. Upload CSV File</label>
                            <input
                                type="file"
                                ref={fileInputRef}
                                style={{ display: 'none' }}
                                accept=".csv"
                                onChange={handleFileChange}
                            />
                            <div
                                className={`${styles.fileBox} ${file ? styles.fileSelected : ''}`}
                                onClick={() => fileInputRef.current.click()}
                            >
                                <span className={styles.fileIcon}>📄</span>
                                <div className={styles.fileName}>
                                    {file ? file.name : 'Click to browse CSV file'}
                                </div>
                                <div className={styles.fileHint}>
                                    {file ? `${(file.size / 1024).toFixed(1)} KB` : 'Only .csv files are supported'}
                                </div>
                            </div>
                        </div>
                    )}

                    {selectedTemplate && ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(selectedTemplateInfo?.headerFormat) && (
                        <div className={styles.field} style={{ marginTop: '8px' }}>
                            <label className={styles.label}>3. Upload Header Media (Optional)</label>
                            <input
                                type="file"
                                ref={headerMediaInputRef}
                                style={{ display: 'none' }}
                                accept={selectedTemplateInfo.headerFormat === 'IMAGE' ? 'image/*' : selectedTemplateInfo.headerFormat === 'VIDEO' ? 'video/mp4' : '.pdf,.doc,.docx'}
                                onChange={handleHeaderMediaChange}
                            />
                            <div
                                className={`${styles.fileBox} ${headerMediaFile ? styles.fileSelected : ''}`}
                                onClick={() => headerMediaInputRef.current.click()}
                            >
                                <span className={styles.fileIcon}>📎</span>
                                <div className={styles.fileName}>
                                    {headerMediaFile ? headerMediaFile.name : `Click to browse ${selectedTemplateInfo.headerFormat.toLowerCase()} file`}
                                </div>
                                <div className={styles.fileHint}>
                                    {headerMediaFile ? `${(headerMediaFile.size / 1024).toFixed(1)} KB` : 'This file will be sent to all contacts'}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                <button
                    className={styles.sendBtn}
                    onClick={handleSend}
                    disabled={sending || !selectedTemplate || !file}
                >
                    {sending ? (
                        <><span className={styles.spinner}></span> Sending Bulk Messages...</>
                    ) : (
                        'Rocket Start Bulk Send'
                    )}
                </button>
            </div>
        </div>
    );
}
