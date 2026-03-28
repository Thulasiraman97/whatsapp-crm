import { formatDate, formatMsgTime } from '../utils/helpers';
import styles from './MessageBubble.module.css';

/* ─── Resolve media URL (handles relative /api/uploads paths) ────── */
function resolveMediaUrl(url) {
    if (!url) return null;
    // Absolute URLs: return as-is
    if (url.startsWith('http')) return url;
    // Relative path like /api/uploads/... — Vite proxy forwards to backend at :3000
    // In production, Express serves both frontend + uploads so it works too
    return url;
}

/* ─── WhatsApp-style delivery ticks ─────────────────── */
function MessageTicks({ status }) {
    // If status is undefined (legacy messages), default to 'read' ticks
    if (!status) {
        status = 'read';
    }

    if (status === 'sending') {
        // Clock / pending
        return (
            <span className={styles.tickWrap} title="Sending…">
                <svg className={styles.tickIcon} viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M8 5v3.5l2 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
            </span>
        );
    }
    if (status === 'failed') {
        return (
            <span className={`${styles.tickWrap} ${styles.tickFailed}`} title="Failed to send">
                <svg className={styles.tickIcon} viewBox="0 0 16 16" fill="none">
                    <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M8 5v4M8 11v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
            </span>
        );
    }
    if (status === 'sent') {
        // Single gray tick ✓
        return (
            <span className={`${styles.tickWrap} ${styles.tickGray}`} title="Sent">
                <svg className={styles.tickIcon} viewBox="0 0 16 11" fill="none">
                    <path d="M1.5 5.5L5.5 9.5L14.5 1.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </span>
        );
    }
    if (status === 'delivered') {
        // Double gray tick ✓✓
        return (
            <span className={`${styles.tickWrap} ${styles.tickGray}`} title="Delivered">
                <svg className={styles.tickDouble} viewBox="0 0 22 11" fill="none">
                    <path d="M1 5.5L5 9.5L14 1.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M7 5.5L11 9.5L20 1.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </span>
        );
    }
    if (status === 'read') {
        // Double BLUE tick ✓✓
        return (
            <span className={`${styles.tickWrap} ${styles.tickBlue}`} title="Read">
                <svg className={styles.tickDouble} viewBox="0 0 22 11" fill="none">
                    <path d="M1 5.5L5 9.5L14 1.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M7 5.5L11 9.5L20 1.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </span>
        );
    }
    return null;
}

export default function MessageBubble({ msg, prevMsg }) {
    // In our system, 'user' is the WhatsApp Contact.
    // 'assistant' or 'system' is the Agent (You).
    const isContact = msg.role === 'user';
    const isAgent = !isContact;
    const d = new Date(msg.timestamp);
    const pD = prevMsg ? new Date(prevMsg.timestamp) : null;
    const showDivider = !pD || formatDate(d) !== formatDate(pD);
    const time = formatMsgTime(d);
    const mt = msg.message_type;

    function renderContent() {
        // ── Image ──────────────────────────────────────────
        if (mt === 'image') {
            const src = resolveMediaUrl(msg.metadata?.media_url);
            if (src) {
                return (
                    <div className={styles.mediaContent} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                        <img
                            src={src}
                            alt={msg.metadata?.filename || 'Image'}
                            className={styles.mediaImage}
                            onError={(e) => { e.target.style.display = 'none'; }}
                        />
                        {msg.content && !msg.content.startsWith('[') && (
                            <div className={styles.mediaCaption}>{msg.content}</div>
                        )}
                    </div>
                );
            }
            return (
                <div className={styles.mediaContent}>
                    <div className={styles.mediaThumb}>🖼️</div>
                    <div>
                        <div className={styles.mediaType}>Image</div>
                        {msg.metadata?.filename && <div className={styles.mediaCaption}>{msg.metadata.filename}</div>}
                        {msg.content && !msg.content.startsWith('[') && <div className={styles.mediaCaption}>{msg.content}</div>}
                    </div>
                </div>
            );
        }

        // ── Video ──────────────────────────────────────────
        if (mt === 'video') {
            const src = resolveMediaUrl(msg.metadata?.media_url);
            if (src) {
                return (
                    <div className={styles.mediaContent} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
                        <video src={src} controls className={styles.mediaVideo} />
                        {msg.content && !msg.content.startsWith('[') && (
                            <div className={styles.mediaCaption}>{msg.content}</div>
                        )}
                    </div>
                );
            }
            return (
                <div className={styles.mediaContent}>
                    <div className={styles.mediaThumb}>🎥</div>
                    <div>
                        <div className={styles.mediaType}>Video</div>
                        {msg.metadata?.filename && <div className={styles.mediaCaption}>{msg.metadata.filename}</div>}
                    </div>
                </div>
            );
        }

        // ── Audio ──────────────────────────────────────────
        if (mt === 'audio') {
            const src = resolveMediaUrl(msg.metadata?.media_url);
            return (
                <div className={styles.mediaContent} style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className={styles.mediaThumb}>🎵</div>
                        <div className={styles.mediaType}>Audio message</div>
                    </div>
                    {src ? (
                        <audio
                            src={src}
                            controls
                            controlsList="nodownload"
                            style={{ height: '36px', width: '220px', marginTop: '2px' }}
                        />
                    ) : (
                        <div className={styles.mediaCaption}>Audio not available for preview</div>
                    )}
                </div>
            );
        }

        // ── Document ───────────────────────────────────────
        if (mt === 'document') {
            const src = resolveMediaUrl(msg.metadata?.media_url);
            const filename = msg.metadata?.filename || msg.content || 'File';
            return (
                <div className={styles.mediaContent}>
                    <div className={styles.mediaThumb}>📄</div>
                    <div>
                        <div className={styles.mediaType}>Document</div>
                        {src ? (
                            <a
                                href={src}
                                target="_blank"
                                rel="noreferrer"
                                download={filename}
                                className={styles.mediaDocumentLink}
                            >
                                {filename}
                            </a>
                        ) : (
                            <div className={styles.mediaCaption}>{filename}</div>
                        )}
                    </div>
                </div>
            );
        }

        // ── Template ───────────────────────────────────────
        if (mt === 'template') {
            const templateName = msg.metadata?.template_name || 'Template';

            // Priority: use stored template_body from metadata (set at send time)
            // Fallback: strip internal bracket tokens from msg.content
            const bodyFromMeta = msg.metadata?.template_body;
            const bodyFromContent = msg.content
                ?.replace(/\[Template sent: [^\]]+\]/g, '')
                ?.replace(/\[Bulk Template: [^\]]+\]/g, '')
                ?.replace(/\[Bulk Send\]/g, '')
                ?.replace(/\[Template: [^\]]+\]/g, '')
                ?.replace(/Campaign ID: \S+/g, '')
                ?.replace(/Variables: /g, '')
                ?.trim();

            const displayContent = bodyFromMeta || bodyFromContent || '';

            const headerFormat = msg.metadata?.template_header_format;
            const headerUrl = msg.metadata?.template_header_url;
            const buttons = msg.metadata?.template_buttons || [];

            return (
                <div className={styles.templateCard}>
                    <div className={styles.templateHeader}>
                        <span>📋</span>
                        <span>Template</span>
                        <span className={styles.templateName}>{templateName}</span>
                    </div>
                    {/* Header Media */}
                    {(headerFormat === 'IMAGE' || (!headerFormat && headerUrl?.match(/\.(jpeg|jpg|png|gif)$/i))) && headerUrl && (
                        <div style={{ width: '100%', marginBottom: '8px', borderRadius: '6px', overflow: 'hidden', background: '#f8fafc' }}>
                            <img src={headerUrl} alt="Header" style={{ width: '100%', display: 'block', objectFit: 'cover', maxHeight: '200px' }} />
                        </div>
                    )}
                    {(headerFormat === 'VIDEO' || (!headerFormat && headerUrl?.match(/\.(mp4|mov|webm)$/i))) && headerUrl && (
                        <div style={{ width: '100%', marginBottom: '8px', borderRadius: '6px', overflow: 'hidden', background: '#000' }}>
                            <video src={headerUrl} controls style={{ width: '100%', display: 'block', maxHeight: '200px' }} />
                        </div>
                    )}
                    {headerFormat === 'DOCUMENT' && headerUrl && (
                        <div style={{ marginBottom: '8px', padding: '8px', background: '#f1f5f9', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>📄</span> <a href={headerUrl} target="_blank" rel="noopener noreferrer" style={{ color: '#0ea5e9', textDecoration: 'none', fontSize: '13px' }}>View attached document</a>
                        </div>
                    )}

                    {/* Text Body */}
                    {displayContent ? (
                        <div className={styles.templateBody} style={{ whiteSpace: 'pre-wrap', lineHeight: '1.6' }}>{displayContent}</div>
                    ) : (
                        <div className={styles.templateBody} style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '13px' }}>
                            Template sent — body not available for preview
                        </div>
                    )}

                    {/* Action Buttons */}
                    {buttons.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '12px' }}>
                            {buttons.map((btn, idx) => (
                                <div key={idx} style={{
                                    padding: '8px',
                                    background: '#f8fafc',
                                    border: '1px solid #e2e8f0',
                                    borderRadius: '6px',
                                    color: '#0284c7',
                                    fontWeight: '500',
                                    fontSize: '13px',
                                    display: 'flex',
                                    justifyContent: 'center',
                                    alignItems: 'center',
                                    gap: '6px'
                                }}>
                                    {btn.type === 'URL' ? '🔗' : btn.type === 'PHONE_NUMBER' ? '📞' : '↩️'} {btn.text}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            );
        }

        // ── Interactive ────────────────────────────────────
        if (mt === 'interactive' || mt === 'button') return (
            <div className={styles.mediaContent}>
                <div className={styles.mediaThumb}>🔘</div>
                <div className={styles.mediaType}>{msg.content || 'Button reply'}</div>
            </div>
        );

        // ── Default: text ──────────────────────────────────
        return <span dangerouslySetInnerHTML={{ __html: msg.content?.replace(/\n/g, '<br>') || '' }} />;
    }

    return (
        <>
            {showDivider && (
                <div className={styles.divider}>
                    <div className={styles.dividerLine} />
                    <div className={styles.dividerDate}>{formatDate(d)}</div>
                    <div className={styles.dividerLine} />
                </div>
            )}
            <div className={`${styles.row} ${isAgent ? styles.rowUser : styles.rowBot}`}>
                {isContact && <div className={styles.botAvatar}>🗣️</div>}
                <div className={`${styles.bubble} ${isAgent ? styles.bubbleUser : styles.bubbleBot}`}>
                    <div className={styles.roleLabel}>
                        {isAgent ? '👤 You' : '👥 Contact'}
                        {msg.metadata?.manual && <span className={styles.agentPill}>Agent</span>}
                        {msg.role === 'assistant' && !msg.metadata?.manual && <span className={styles.botPill}>AI</span>}
                    </div>
                    <div className={styles.text}>{renderContent()}</div>
                    <div className={styles.timeRow}>
                        <span className={styles.time}>{time}</span>
                        {/* Only outbound (agent) messages get ticks */}
                        {isAgent && (
                            <MessageTicks status={msg.delivery_status} />
                        )}
                    </div>
                    {/* Tail */}
                    <div className={isAgent ? styles.tailUser : styles.tailBot} />
                </div>
                {isAgent && <div className={styles.userAvatar}>U</div>}
            </div>
        </>
    );
}
