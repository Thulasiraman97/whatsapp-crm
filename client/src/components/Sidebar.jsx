import { formatTime } from '../utils/helpers';
import Spinner from './Spinner';
import styles from './Sidebar.module.css';

export default function Sidebar({ conversations, loading, activePhone, onSelect, onRefresh, onNewChat, searchQuery, onSearch }) {
    const filtered = conversations.filter(c =>
        c.phone_number.includes(searchQuery) ||
        (c.name && c.name.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    return (
        <aside className={styles.sidebar}>
            {/* Header */}
            <div className={styles.header}>
                <div className={styles.headerTop}>
                    <div className={styles.headerTitle}>
                        <span className={styles.icon}>◉</span> Conversations
                    </div>
                    <div className={styles.headerActions}>
                        <button className={styles.iconBtn} onClick={onRefresh} title="Refresh">↻</button>
                        <button className={styles.composeBtn} onClick={onNewChat} title="New message">
                            <span>+</span>
                        </button>
                    </div>
                </div>
                <div className={styles.countRow}>
                    <span className={styles.count}>{conversations.length}</span>
                    <span className={styles.countLabel}>active chats</span>
                </div>
            </div>

            {/* Search */}
            <div className={styles.searchWrap}>
                <div className={styles.searchInner}>
                    <span className={styles.searchIcon}>⌕</span>
                    <input
                        type="text"
                        placeholder="Search phone number..."
                        value={searchQuery}
                        onChange={e => onSearch(e.target.value)}
                    />
                </div>
            </div>

            {/* List */}
            <div className={styles.list}>
                {loading && conversations.length === 0 ? (
                    <Spinner size={20} text="Loading..." />
                ) : filtered.length === 0 ? (
                    <div className={styles.empty}>
                        <div className={styles.emptyIcon}>◎</div>
                        <div>{conversations.length === 0 ? 'No conversations yet' : 'No results found'}</div>
                    </div>
                ) : (
                    filtered.map((conv, i) => (
                        <ConvItem
                            key={conv.phone_number}
                            conv={conv}
                            active={conv.phone_number === activePhone}
                            onClick={() => onSelect(conv.phone_number)}
                            index={i}
                        />
                    ))
                )}
            </div>
        </aside>
    );
}

function ConvItem({ conv, active, onClick, index }) {
    const lastMsg = conv.last_message?.content || 'No messages';
    const msgType = conv.last_message?.message_type;

    // Human-readable preview labels for each media / special type
    const mediaLabels = {
        image: '📷 Image',
        video: '🎥 Video',
        audio: '🎵 Voice message',
        document: '📄 Document',
        template: '📋 Template message',
        interactive: '🔘 Interactive',
        reaction: '😊 Reaction',
    };

    const isMedia = msgType && msgType !== 'text';
    const preview = isMedia
        ? mediaLabels[msgType] || `📎 ${msgType}`
        : lastMsg.replace(/\[Template sent:[^\]]+\]/g, '📋 Template')
               .replace(/\[Bulk Template:[^\]]+\]/g, '📋 Bulk Template')
               .replace(/<br>/gi, ' ')
               .slice(0, 38) + (lastMsg.length > 38 ? '…' : '');

    const statusColor = conv.status === 'active' ? '#10b981' : conv.status === 'idle' ? '#f59e0b' : '#475569';
    const initials = conv.phone_number.slice(-4);
    // Pick avatar gradient based on phone number hash
    const gradients = [
        'linear-gradient(135deg,#6366f1,#8b5cf6)',
        'linear-gradient(135deg,#3b82f6,#06b6d4)',
        'linear-gradient(135deg,#10b981,#22c55e)',
        'linear-gradient(135deg,#ec4899,#8b5cf6)',
        'linear-gradient(135deg,#f59e0b,#ef4444)',
    ];
    const grad = gradients[parseInt(conv.phone_number.slice(-1)) % gradients.length];

    return (
        <div
            className={`${styles.item} ${active ? styles.itemActive : ''}`}
            onClick={onClick}
            style={{ animationDelay: `${index * 0.04}s` }}
        >
            {active && <div className={styles.activeIndicator} />}

            {/* Avatar */}
            <div className={styles.avatar} style={{ background: grad }}>
                {initials}
                <div className={styles.statusBadge} style={{ background: statusColor, boxShadow: `0 0 6px ${statusColor}` }} />
            </div>

            {/* Info */}
            <div className={styles.info}>
                <div className={styles.phone}>{conv.name || conv.phone_number}</div>
                {conv.name && <div style={{ fontSize: '11px', color: 'rgba(148,163,184,0.7)', marginBottom: '2px', fontFamily: 'monospace' }}>{conv.phone_number}</div>}
                <div className={styles.preview}>{preview}</div>
            </div>

            {/* Meta */}
            <div className={styles.meta}>
                <div className={styles.time}>{conv.last_message_at ? formatTime(conv.last_message_at) : ''}</div>
                {conv.unread_count > 0 && <div className={styles.unreadCount}>{conv.unread_count}</div>}
            </div>
        </div>
    );
}
