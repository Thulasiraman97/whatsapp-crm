// ============================================
// WeLe EdTech - Call Panel Component
// Shows call logs + recordings in a side panel 
// (20% width) within the chat area
// ============================================
import { useState, useEffect, useCallback } from 'react';
import RecordingPlayer from './RecordingPlayer';
import styles from './CallPanel.module.css';

export default function CallPanel({ phone, onClose }) {
  const [callLogs, setCallLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState(null);

  const loadCallLogs = useCallback(async () => {
    if (!phone) return;
    try {
      const res = await fetch(`/api/telecmi/contacts/${phone}/calls?limit=50`);
      const json = await res.json();
      if (json.success) setCallLogs(json.data.logs || []);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [phone]);

  useEffect(() => {
    loadCallLogs();
  }, [loadCallLogs]);

  function formatDuration(sec) {
    if (!sec) return '0s';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    if (isToday) return time;
    return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} ${time}`;
  }

  function getStatusIcon(log) {
    if (log.direction === 'inbound') {
      if (log.status === 'answered') return '📥';
      if (log.status === 'missed' || log.status === 'no-answer') return '📵';
      return '📲';
    } else {
      if (log.status === 'answered') return '📤';
      return '📞';
    }
  }

  function getStatusColor(log) {
    if (log.status === 'missed' || log.status === 'no-answer') return '#ef4444';
    if (log.status === 'answered') return '#10b981';
    return '#f59e0b';
  }

  return (
    <div className={styles.panel}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerTitle}>
          <span className={styles.headerIcon}>📞</span>
          <span>Call Logs</span>
        </div>
        <button className={styles.closeBtn} onClick={onClose} title="Close">✕</button>
      </div>

      {/* Stats bar */}
      <div className={styles.statsBar}>
        <div className={styles.statItem}>
          <span className={styles.statVal}>{callLogs.length}</span>
          <span className={styles.statLabel}>Total</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statVal} style={{ color: '#10b981' }}>
            {callLogs.filter(l => l.status === 'answered').length}
          </span>
          <span className={styles.statLabel}>Answered</span>
        </div>
        <div className={styles.statItem}>
          <span className={styles.statVal} style={{ color: '#ef4444' }}>
            {callLogs.filter(l => l.status === 'missed' || l.status === 'no-answer').length}
          </span>
          <span className={styles.statLabel}>Missed</span>
        </div>
      </div>

      {/* Call list */}
      <div className={styles.list}>
        {loading ? (
          <div className={styles.loading}>
            <div className={styles.spinner} />
            <span>Loading calls...</span>
          </div>
        ) : callLogs.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>📞</span>
            <span>No call history</span>
          </div>
        ) : (
          callLogs.map(log => (
            <div key={log._id} className={styles.callItem}>
              <div className={styles.callRow}>
                <span className={styles.callIcon}>{getStatusIcon(log)}</span>
                <div className={styles.callInfo}>
                  <div className={styles.callDir}>
                    <span style={{ color: getStatusColor(log), fontWeight: 600, fontSize: '12px' }}>
                      {log.direction === 'inbound' ? 'Incoming' : 'Outgoing'}
                    </span>
                    <span className={styles.callStatus} style={{ color: getStatusColor(log) }}>
                      {log.status}
                    </span>
                  </div>
                  <div className={styles.callMeta}>
                    <span>{formatDate(log.createdAt)}</span>
                    {log.duration > 0 && (
                      <>
                        <span className={styles.dot}>·</span>
                        <span>{formatDuration(log.duration)}</span>
                      </>
                    )}
                  </div>
                  {log.team && <div className={styles.callTeam}>Team: {log.team}</div>}
                </div>
              </div>

              {/* Recording player */}
              {log.recorded && log.recording_file && (
                <div className={styles.recordingSection}>
                  {playingId === log._id ? (
                    <RecordingPlayer callId={log._id} onClose={() => setPlayingId(null)} />
                  ) : (
                    <div className={styles.recordingControls}>
                      <button
                        className={styles.playBtn}
                        onClick={() => setPlayingId(log._id)}
                      >
                        ▶ Play
                      </button>
                      <a 
                        href={`/api/telecmi/calls/${log._id}/recording-stream`} 
                        download={`call_recording_${log.cmiuuid}.mp3`}
                        className={styles.downloadLink}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        ⬇ Download
                      </a>
                    </div>
                  )}
                </div>
              )}
              {log.is_voicemail && (
                <div className={styles.voicemailTag}>📩 Voicemail</div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
