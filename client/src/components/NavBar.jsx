import { useState, useEffect } from 'react';
import styles from './NavBar.module.css';

const TABS = [
    { id: 'dashboard', icon: '◈', label: 'Dashboard' },
    { id: 'inbox', icon: '◉', label: 'Inbox' },
    { id: 'calls', icon: '☏', label: 'Calls' },
    { id: 'templates', icon: '◧', label: 'Templates' },
    { id: 'fb_comments', icon: '💬', label: 'IG Comments' },
];

export default function NavBar({ activePage, onNavigate, onLogout }) {
    const [hovered, setHovered] = useState(null);
    const [globalAiEnabled, setGlobalAiEnabled] = useState(true);

    useEffect(() => {
        fetch('/api/settings/ai')
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    setGlobalAiEnabled(data.ai_enabled);
                }
            })
            .catch(console.error);
    }, []);

    const toggleGlobalAi = () => {
        const newValue = !globalAiEnabled;
        setGlobalAiEnabled(newValue);
        fetch('/api/settings/ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ai_enabled: newValue })
        }).catch(err => {
            console.error('Failed to toggle AI', err);
            setGlobalAiEnabled(!newValue); // revert on error
        });
    };

    return (
        <nav className={styles.nav}>
            {/* Animated border bottom */}
            <div className={styles.borderGlow} />

            {/* Brand */}
            <div className={styles.brand}>
                <div className={styles.logoWrap}>
                    <div className={styles.logoRing} />
                    <div className={styles.logo}>W</div>
                </div>
                <div className={styles.brandText}>
                    <span className={styles.brandName}>WeLe CRM</span>
                    <span className={styles.brandSub}>WhatsApp Automation</span>
                </div>
                <div className={styles.versionTag}>v1.0</div>
            </div>

            {/* Navigation tabs */}
            <div className={styles.tabs}>
                {TABS.map(tab => (
                    <button
                        key={tab.id}
                        className={`${styles.tab} ${activePage === tab.id ? styles.tabActive : ''}`}
                        onClick={() => onNavigate(tab.id)}
                        onMouseEnter={() => setHovered(tab.id)}
                        onMouseLeave={() => setHovered(null)}
                    >
                        <span className={styles.tabIcon}>{tab.icon}</span>
                        <span>{tab.label}</span>
                        {activePage === tab.id && <div className={styles.activeBar} />}
                    </button>
                ))}
            </div>

            {/* Right side */}
            <div className={styles.right}>
                <div className={styles.statusChip}>
                    <div className={styles.statusDot} />
                    <div className={styles.statusRing} />
                    <span>System Online</span>
                </div>
                
                <button 
                    onClick={toggleGlobalAi} 
                    className={styles.globalAiToggle}
                    style={{
                        background: globalAiEnabled ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                        color: globalAiEnabled ? '#10b981' : '#ef4444',
                        border: `1px solid ${globalAiEnabled ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)'}`,
                        padding: '6px 12px',
                        borderRadius: '16px',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                        fontWeight: '600',
                        transition: 'all 0.2s ease',
                    }}
                    title="Toggle Global AI"
                >
                    {globalAiEnabled ? '🤖 Global AI: ON' : '⏸️ Global AI: OFF'}
                </button>

                {onLogout && (
                    <button className={styles.logoutBtn} onClick={onLogout} title="Logout">
                        ⏻
                    </button>
                )}
                <div className={styles.avatar}>AI</div>
            </div>
        </nav>
    );
}
