import { useState } from 'react';
import styles from './NavBar.module.css';

const TABS = [
    { id: 'dashboard', icon: '◈', label: 'Dashboard' },
    { id: 'inbox', icon: '◉', label: 'Inbox' },
    { id: 'calls', icon: '☏', label: 'Calls' },
    { id: 'templates', icon: '◧', label: 'Templates' },
];

export default function NavBar({ activePage, onNavigate, onLogout }) {
    const [hovered, setHovered] = useState(null);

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
