// ============================================
// WeLe EdTech - Recording Player Component
// Fetches and plays call recordings inline
// ============================================
import { useState, useEffect } from 'react';
import styles from './RecordingPlayer.module.css';

export default function RecordingPlayer({ callId, onClose }) {
  const [audioSrc, setAudioSrc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function loadUrl() {
      try {
        // Use proxied stream endpoint so credentials aren't exposed
        setAudioSrc(`/api/telecmi/calls/${callId}/recording-stream`);
        setLoading(false);
      } catch (err) {
        setError('Failed to load recording');
        setLoading(false);
      }
    }
    loadUrl();
  }, [callId]);

  if (loading) {
    return (
      <div className={styles.player}>
        <div className={styles.loadingDot} />
        <span className={styles.loadingText}>Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.player}>
        <span className={styles.error}>{error}</span>
        <a href={audioSrc} target="_blank" rel="noreferrer" className={styles.retryLink}>Open direct</a>
        {onClose && <button className={styles.closeBtn} onClick={onClose}>✕</button>}
      </div>
    );
  }

  return (
    <div className={styles.player}>
      <audio
        src={audioSrc}
        controls
        controlsList="nodownload"
        className={styles.audio}
        preload="metadata"
      />
      {onClose && (
        <button className={styles.closeBtn} onClick={onClose} title="Close player">✕</button>
      )}
    </div>
  );
}
