// ============================================
// WeLe EdTech - Call Panel Component (Redesigned)
// Premium call history side panel
// ============================================
import { useState, useEffect, useCallback } from 'react';
import styles from './CallPanel.module.css';

export default function CallPanel({ phone, onClose }) {
  const [callLogs, setCallLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState(null);
  const [audioError, setAudioError] = useState({});

  const loadCallLogs = useCallback(async () => {
    if (!phone) return;
    try {
      const res = await fetch(`/api/telecmi/contacts/${phone}/calls?limit=50`);
      const json = await res.json();
      if (json.success) setCallLogs(json.data.logs || []);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [phone]);

  useEffect(() => { loadCallLogs(); }, [loadCallLogs]);

  function formatDuration(sec) {
    if (!sec || sec === 0) return null;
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
    const diff = Math.floor((now - d) / 86400000);
    if (diff === 1) return `Yesterday ${time}`;
    return `${d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })} · ${time}`;
  }

  function getCallMeta(log) {
    const isInbound = log.direction === 'inbound';
    const isMissed = log.status === 'missed' || log.status === 'no-answer';
    const isAnswered = log.status === 'answered';

    if (isMissed) return { label: isInbound ? 'Missed' : 'Not Answered', color: '#ef4444', bg: 'rgba(239,68,68,0.08)', icon: isInbound ? '↙' : '↗', iconColor: '#ef4444' };
    if (isAnswered) return { label: isInbound ? 'Incoming' : 'Outgoing', color: '#10b981', bg: 'rgba(16,185,129,0.08)', icon: isInbound ? '↙' : '↗', iconColor: '#10b981' };
    return { label: 'Unknown', color: '#94a3b8', bg: 'rgba(148,163,184,0.08)', icon: '↔', iconColor: '#94a3b8' };
  }

  const answered = callLogs.filter(l => l.status === 'answered').length;
  const missed = callLogs.filter(l => l.status === 'missed' || l.status === 'no-answer').length;
  const totalDur = callLogs.reduce((acc, l) => acc + (l.duration || 0), 0);

  function formatTotalDur(sec) {
    if (!sec) return '0s';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  }

  return (
    <div className={styles.panel}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.headerIconWrap}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.45 19.79 19.79 0 01.04 6a2 2 0 012-2.18h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 11.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
            </svg>
          </div>
          <div>
            <div className={styles.headerTitle}>Call History</div>
            <div className={styles.headerSub}>{phone}</div>
          </div>
        </div>
        <button className={styles.closeBtn} onClick={onClose} title="Close">✕</button>
      </div>

      {/* Stats */}
      <div className={styles.statsRow}>
        <div className={styles.statCard}>
          <div className={styles.statNum}>{callLogs.length}</div>
          <div className={styles.statLbl}>Total</div>
        </div>
        <div className={styles.statDivider} />
        <div className={styles.statCard}>
          <div className={styles.statNum} style={{ color: '#10b981' }}>{answered}</div>
          <div className={styles.statLbl}>Answered</div>
        </div>
        <div className={styles.statDivider} />
        <div className={styles.statCard}>
          <div className={styles.statNum} style={{ color: '#ef4444' }}>{missed}</div>
          <div className={styles.statLbl}>Missed</div>
        </div>
        <div className={styles.statDivider} />
        <div className={styles.statCard}>
          <div className={styles.statNum} style={{ color: '#8b5cf6', fontSize: '13px' }}>{formatTotalDur(totalDur)}</div>
          <div className={styles.statLbl}>Talk Time</div>
        </div>
      </div>

      {/* Call list */}
      <div className={styles.list}>
        {loading ? (
          <div className={styles.loadingState}>
            <div className={styles.spinnerRing} />
            <span>Loading calls...</span>
          </div>
        ) : callLogs.length === 0 ? (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.3">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.45 19.79 19.79 0 01.04 6a2 2 0 012-2.18h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 11.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
              </svg>
            </div>
            <p className={styles.emptyTitle}>No call history</p>
            <p className={styles.emptySub}>Calls will appear here after the first call.</p>
          </div>
        ) : (
          callLogs.map(log => {
            const meta = getCallMeta(log);
            const dur = formatDuration(log.duration);
            const hasRecording = log.recorded && log.recording_file;
            const isPlaying = playingId === log._id;

            return (
              <div key={log._id} className={styles.callCard}>
                {/* Direction Icon */}
                <div className={styles.callIconBadge} style={{ background: meta.bg, color: meta.iconColor }}>
                  <span className={styles.dirArrow}>{meta.icon}</span>
                </div>

                <div className={styles.callBody}>
                  {/* Top row: label + status badge */}
                  <div className={styles.callTopRow}>
                    <span className={styles.callLabel}>{meta.label}</span>
                    <span className={styles.statusBadge} style={{ background: meta.bg, color: meta.color }}>
                      {log.status}
                    </span>
                  </div>

                  {/* Time + duration */}
                  <div className={styles.callMeta}>
                    <span className={styles.callTime}>{formatDate(log.createdAt)}</span>
                    {dur && (
                      <>
                        <span className={styles.metaDot}>·</span>
                        <span className={styles.callDur}>
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '2px' }}>
                            <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                          </svg>
                          {dur}
                        </span>
                      </>
                    )}
                    {log.team && (
                      <>
                        <span className={styles.metaDot}>·</span>
                        <span className={styles.callTeam}>{log.team}</span>
                      </>
                    )}
                  </div>

                  {/* Hangup reason */}
                  {log.hangup_reason && (
                    <div className={styles.hangupReason}>{log.hangup_reason.replace('_', ' ')}</div>
                  )}

                  {/* Voicemail tag */}
                  {log.is_voicemail && (
                    <div className={styles.voicemailTag}>
                      <span>📩</span> Voicemail
                    </div>
                  )}

                  {/* Recording section */}
                  {hasRecording && (
                    <div className={styles.recordingSection}>
                      {isPlaying ? (
                        <div className={styles.audioPlayerWrap}>
                          <audio
                            src={`/api/telecmi/calls/${log._id}/recording-stream`}
                            controls
                            autoPlay
                            className={styles.audioEl}
                            onError={() => setAudioError(prev => ({ ...prev, [log._id]: true }))}
                          />
                          <button className={styles.stopBtn} onClick={() => setPlayingId(null)} title="Close player">✕</button>
                        </div>
                      ) : (
                        <div className={styles.recordingActions}>
                          <div className={styles.recLabel}>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="6"/></svg>
                            Recording
                          </div>
                          <div className={styles.recBtns}>
                            <button
                              className={styles.playBtn}
                              onClick={() => { setAudioError(prev => ({ ...prev, [log._id]: false })); setPlayingId(log._id); }}
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                              Play
                            </button>
                            <a
                              href={`/api/telecmi/calls/${log._id}/recording-stream`}
                              download={`call_${log.cmiuuid || log._id}.mp3`}
                              className={styles.downloadBtn}
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                              Save
                            </a>
                          </div>
                        </div>
                      )}
                      {audioError[log._id] && (
                        <div className={styles.audioErrorMsg}>
                          ⚠️ Couldn't load audio.
                          <a href={`/api/telecmi/calls/${log._id}/recording-stream`} target="_blank" rel="noopener noreferrer" className={styles.openDirectLink}> Open direct ↗</a>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className={styles.footer}>
        <button className={styles.refreshBtn} onClick={loadCallLogs}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/>
            <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
          </svg>
          Refresh
        </button>
        <span className={styles.footerCount}>{callLogs.length} call{callLogs.length !== 1 ? 's' : ''}</span>
      </div>
    </div>
  );
}
