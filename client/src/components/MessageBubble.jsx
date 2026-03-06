import { formatDate, formatMsgTime } from '../utils/helpers';
import styles from './MessageBubble.module.css';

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
        if (mt === 'image') return (
            <div className={styles.mediaContent}>
                <div className={styles.mediaThumb}>🖼️</div>
                <div><div className={styles.mediaType}>Image</div>
                    {msg.content && !msg.content.startsWith('[') && <div className={styles.mediaCaption}>{msg.content}</div>}
                </div>
            </div>
        );
        if (mt === 'video') return (
            <div className={styles.mediaContent}>
                <div className={styles.mediaThumb}>🎥</div>
                <div><div className={styles.mediaType}>Video</div>
                    {msg.content && !msg.content.startsWith('[') && <div className={styles.mediaCaption}>{msg.content}</div>}
                </div>
            </div>
        );
        if (mt === 'audio') return (
            <div className={styles.mediaContent}>
                <div className={styles.mediaThumb}>🎵</div>
                <div>
                    <div className={styles.mediaType}>Audio message</div>
                    {msg.metadata?.media_url && (
                        <audio src={msg.metadata.media_url} controls controlsList="nodownload" style={{ height: '28px', width: '200px', marginTop: '4px' }} />
                    )}
                </div>
            </div>
        );
        if (mt === 'document') return (
            <div className={styles.mediaContent}>
                <div className={styles.mediaThumb}>📄</div>
                <div>
                    <div className={styles.mediaType}>Document</div>
                    <div className={styles.mediaCaption}>{msg.metadata?.filename || msg.content || 'File'}</div>
                </div>
            </div>
        );
        if (mt === 'interactive') return (
            <div className={styles.mediaContent}>
                <div className={styles.mediaThumb}>🔘</div>
                <div className={styles.mediaType}>{msg.content || 'Button reply'}</div>
            </div>
        );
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
