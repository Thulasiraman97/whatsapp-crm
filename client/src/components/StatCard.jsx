import { useState } from 'react';
import AnimatedCounter from './AnimatedCounter';
import styles from './StatCard.module.css';

const CONFIGS = [
    { grad: 'linear-gradient(135deg,#6366f1,#8b5cf6)', glow: 'rgba(99,102,241,0.35)', icon: '◎' },
    { grad: 'linear-gradient(135deg,#ef4444,#f59e0b)', glow: 'rgba(239,68,68,0.35)', icon: '⬡' },
    { grad: 'linear-gradient(135deg,#f59e0b,#10b981)', glow: 'rgba(245,158,11,0.35)', icon: '◈' },
    { grad: 'linear-gradient(135deg,#3b82f6,#06b6d4)', glow: 'rgba(59,130,246,0.35)', icon: '◉' },
    { grad: 'linear-gradient(135deg,#10b981,#22c55e)', glow: 'rgba(16,185,129,0.35)', icon: '◆' },
    { grad: 'linear-gradient(135deg,#ec4899,#8b5cf6)', glow: 'rgba(236,72,153,0.35)', icon: '◇' },
];

export default function StatCard({ label, value, sub, index = 0, animate = true }) {
    const [hovered, setHovered] = useState(false);
    const cfg = CONFIGS[index % CONFIGS.length];

    // Parse numeric value for % suffix
    const isPercent = typeof value === 'string' && value.includes('%');
    const numVal = isPercent ? parseFloat(value) : value;

    return (
        <div
            className={styles.card}
            style={{
                '--glow': cfg.glow,
                '--grad': cfg.grad,
                animationDelay: `${index * 0.08}s`,
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
        >
            {/* Glow overlay on hover */}
            <div className={`${styles.hoverGlow} ${hovered ? styles.glowVisible : ''}`} style={{ background: cfg.glow }} />

            {/* Animated top border */}
            <div className={styles.topBar} style={{ background: cfg.grad }} />

            {/* Corner decoration */}
            <div className={styles.corner} style={{ background: cfg.grad }} />

            {/* Icon orb */}
            <div className={styles.iconOrb} style={{ background: cfg.grad, boxShadow: `0 0 20px ${cfg.glow}` }}>
                {cfg.icon}
            </div>

            <div className={styles.label}>{label}</div>

            <div className={styles.valueRow}>
                <div className={styles.value} style={{ backgroundImage: cfg.grad }}>
                    {value === null || value === undefined
                        ? <span className={styles.skeleton} />
                        : animate
                            ? <AnimatedCounter value={numVal} suffix={isPercent ? '%' : ''} duration={1400} />
                            : value
                    }
                </div>
            </div>

            <div className={styles.sub}>{sub}</div>

            {/* Shimmer effect */}
            <div className={styles.shimmer} />
        </div>
    );
}
