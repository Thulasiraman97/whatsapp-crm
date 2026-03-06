import { useEffect, useRef } from 'react';
import styles from './ParticleBackground.module.css';

export default function ParticleBackground() {
    return (
        <div className={styles.bg} aria-hidden="true">
            {/* Animated gradient blobs */}
            <div className={`${styles.blob} ${styles.blob1}`} />
            <div className={`${styles.blob} ${styles.blob2}`} />
            <div className={`${styles.blob} ${styles.blob3}`} />


            {/* Floating particles */}
            {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className={styles.particle} style={{
                    left: `${(i * 8.3 + 5) % 100}%`,
                    top: `${(i * 13.7 + 10) % 80}%`,
                    animationDelay: `${i * 0.7}s`,
                    animationDuration: `${6 + (i % 4) * 2}s`,
                    width: `${3 + (i % 3) * 2}px`,
                    height: `${3 + (i % 3) * 2}px`,
                    opacity: 0.15 + (i % 5) * 0.08,
                }} />
            ))}

        </div>
    );
}
