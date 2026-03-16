// ============================================
// WeLe EdTech - Calls Page
// Full calling section: Dialer + Call Logs + 
// Recordings + Live Dashboard
// ============================================
import { useState, useEffect, useCallback } from 'react';
import { useSocket } from '../hooks/useSocket';
import RecordingPlayer from '../components/RecordingPlayer';
import styles from './CallsPage.module.css';

export default function CallsPage({ showToast, onBack, onWebRtcCall, webRtcReady }) {
  const [tab, setTab] = useState('dialer'); // dialer | history | live
  const { on, connected } = useSocket();

  // Dialer
  const [dialNumber, setDialNumber] = useState('');
  const [calling, setCalling] = useState(false);
  const [callStatus, setCallStatus] = useState(null);

  // History
  const [callLogs, setCallLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [playingId, setPlayingId] = useState(null);

  // Live
  const [activeCalls, setActiveCalls] = useState([]);
  const [queuedCalls, setQueuedCalls] = useState([]);
  const [stats, setStats] = useState(null);

  // ─── Load call logs ────────────────────────
  const loadCallLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const params = new URLSearchParams({ limit: '100' });
      if (historyFilter !== 'all') params.set('direction', historyFilter);
      if (historySearch) params.set('search', historySearch);
      const res = await fetch(`/api/telecmi/calls?${params}`);
      const json = await res.json();
      if (json.success) setCallLogs(json.data.logs || []);
    } catch { /* silent */ }
    finally { setLoadingLogs(false); }
  }, [historyFilter, historySearch]);

  const loadLiveData = useCallback(async () => {
    try {
      const [activeRes, queueRes, statsRes] = await Promise.all([
        fetch('/api/telecmi/active'),
        fetch('/api/telecmi/queue'),
        fetch('/api/telecmi/calls/stats'),
      ]);
      const [activeJson, queueJson, statsJson] = await Promise.all([
        activeRes.json(), queueRes.json(), statsRes.json(),
      ]);
      if (activeJson.success) setActiveCalls(activeJson.data || []);
      if (queueJson.success) setQueuedCalls(queueJson.data || []);
      if (statsJson.success) setStats(statsJson.data || null);
    } catch { /* silent */ }
  }, []);

  useEffect(() => {
    if (tab === 'history') loadCallLogs();
    if (tab === 'live') loadLiveData();
  }, [tab, loadCallLogs, loadLiveData]);

  // Socket events
  useEffect(() => {
    const unsub1 = on('telecmi:cdr', (data) => {
      setCallLogs(prev => [data, ...prev].slice(0, 100));
      if (tab === 'live') loadLiveData();
    });
    const unsub2 = on('telecmi:live', () => {
      if (tab === 'live') loadLiveData();
    });
    return () => { unsub1(); unsub2(); };
  }, [on, tab, loadLiveData]);

  // ─── Dialer functions ────────────────────────
  function appendDigit(d) {
    setDialNumber(prev => prev + d);
  }

  function backspace() {
    setDialNumber(prev => prev.slice(0, -1));
  }

  async function makeCall() {
    if (!dialNumber.trim()) return;
    if (!webRtcReady) {
      showToast('⚠️ TeleCMI WebRTC not connected. Please wait...', true);
      return;
    }
    if (!onWebRtcCall) {
      showToast('❌ Call function not available', true);
      return;
    }
    setCalling(true);
    setCallStatus('calling');
    try {
      showToast('📞 Calling ' + dialNumber.trim() + '...');
      await onWebRtcCall(dialNumber.trim());
      setCallStatus('initiated');
    } catch (err) {
      setCallStatus('failed');
      showToast('❌ Call failed: ' + (err?.message || 'Unknown error'), true);
    } finally {
      setCalling(false);
      setTimeout(() => setCallStatus(null), 5000);
    }
  }

  function hangup() {
    setCallStatus(null);
    setCalling(false);
  }

  // ─── Helpers ────────────────────────
  function formatDuration(sec) {
    if (!sec) return '0s';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' }) +
      ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  function getWaitTime(startedAt) {
    const ms = Date.now() - new Date(startedAt).getTime();
    const secs = Math.floor(ms / 1000);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  const DIAL_KEYS = ['1','2','3','4','5','6','7','8','9','*','0','#'];

  return (
    <div className={styles.page}>
      {/* Top bar */}
      <div className={styles.topBar}>
        <button className={styles.backBtn} onClick={onBack}>← Dashboard</button>
        <span className={styles.pageTitle}>📞 Calls</span>
        <div className={styles.connStatus}>
          <div className={`${styles.connDot} ${connected ? styles.connOnline : styles.connOffline}`} />
          <span>{connected ? 'Live' : 'Offline'}</span>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        {[
          { id: 'dialer', icon: '📱', label: 'Dialer' },
          { id: 'history', icon: '📋', label: 'Call Logs' },
          { id: 'live', icon: '🔴', label: 'Live Dashboard' },
        ].map(t => (
          <button
            key={t.id}
            className={`${styles.tab} ${tab === t.id ? styles.tabActive : ''}`}
            onClick={() => setTab(t.id)}
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className={styles.content}>
        {/* ═══ DIALER ═══ */}
        {tab === 'dialer' && (
          <div className={styles.dialerWrap}>
            <div className={styles.dialerCard}>
              {/* WebRTC Status */}
              <div className={styles.webrtcStatus}>
                <div className={`${styles.webrtcDot} ${webRtcReady ? styles.webrtcOnline : styles.webrtcOffline}`} />
                <span className={styles.webrtcLabel}>
                  {webRtcReady ? 'Softphone Ready' : 'Softphone Connecting...'}
                </span>
              </div>

              {/* Number display */}
              <div className={styles.dialDisplay}>
                <input
                  type="text"
                  className={styles.dialInput}
                  value={dialNumber}
                  onChange={e => setDialNumber(e.target.value.replace(/[^0-9+*#]/g, ''))}
                  placeholder="Enter number..."
                />
                {dialNumber && (
                  <button className={styles.dialBackspace} onClick={backspace}>⌫</button>
                )}
              </div>

              {/* Status */}
              {callStatus && (
                <div className={`${styles.callStatusBadge} ${styles['status_' + callStatus]}`}>
                  {callStatus === 'calling' && '📞 Calling...'}
                  {callStatus === 'initiated' && '✅ Call Initiated'}
                  {callStatus === 'failed' && '❌ Failed'}
                </div>
              )}

              {/* Keypad */}
              <div className={styles.keypad}>
                {DIAL_KEYS.map(k => (
                  <button key={k} className={styles.key} onClick={() => appendDigit(k)}>
                    <span className={styles.keyDigit}>{k}</span>
                    <span className={styles.keySub}>
                      {k === '1' ? '' : k === '2' ? 'ABC' : k === '3' ? 'DEF' :
                       k === '4' ? 'GHI' : k === '5' ? 'JKL' : k === '6' ? 'MNO' :
                       k === '7' ? 'PQRS' : k === '8' ? 'TUV' : k === '9' ? 'WXYZ' :
                       k === '0' ? '+' : ''}
                    </span>
                  </button>
                ))}
              </div>

              {/* Call/Hangup */}
              <div className={styles.dialActions}>
                {callStatus === 'calling' || callStatus === 'initiated' ? (
                  <button className={styles.hangupBtn} onClick={hangup}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M23 16.92c0-.6-.29-1.15-.77-1.49l-2.34-1.68a2 2 0 0 0-2.18-.09l-2.1 1.2A16.35 16.35 0 0 1 8.1 7.39l1.2-2.1a2 2 0 0 0-.1-2.18L7.57 1.77A1.82 1.82 0 0 0 6.08 1H3.9A2 2 0 0 0 2 3.08c.29 5.48 2.74 10.64 6.8 14.56a21.45 21.45 0 0 0 14.56 6.8A2 2 0 0 0 23 22.35v-5.43Z" />
                    </svg>
                  </button>
                ) : (
                  <button
                    className={styles.callBtn}
                    onClick={makeCall}
                    disabled={!dialNumber.trim() || calling}
                  >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ═══ CALL HISTORY ═══ */}
        {tab === 'history' && (
          <div className={styles.historyWrap}>
            {/* Filters */}
            <div className={styles.historyFilters}>
              <div className={styles.filterGroup}>
                {['all', 'inbound', 'outbound'].map(f => (
                  <button
                    key={f}
                    className={`${styles.filterBtn} ${historyFilter === f ? styles.filterActive : ''}`}
                    onClick={() => setHistoryFilter(f)}
                  >
                    {f === 'all' ? 'All' : f === 'inbound' ? '📥 Incoming' : '📤 Outgoing'}
                  </button>
                ))}
              </div>
              <input
                type="text"
                className={styles.searchInput}
                placeholder="Search number..."
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && loadCallLogs()}
              />
              <button className={styles.refreshBtn} onClick={loadCallLogs}>↻</button>
            </div>

            {/* List */}
            <div className={styles.historyList}>
              {loadingLogs ? (
                <div className={styles.centerMsg}><div className={styles.spinner} /> Loading...</div>
              ) : callLogs.length === 0 ? (
                <div className={styles.centerMsg}>📞 No call logs yet</div>
              ) : (
                callLogs.map(log => {
                  const isInbound = log.direction === 'inbound';
                  const isMissed = log.status === 'missed' || log.status === 'no-answer';
                  const isAnswered = log.status === 'answered';
                  const contactNum = isInbound ? log.from : log.to;
                  const statusColor = isAnswered ? '#10b981' : isMissed ? '#ef4444' : '#f59e0b';
                  const statusBg = isAnswered ? 'rgba(16,185,129,0.08)' : isMissed ? 'rgba(239,68,68,0.08)' : 'rgba(245,158,11,0.08)';
                  const hasRecording = log.recorded && log.recording_file;
                  const isPlaying = playingId === log._id;

                  return (
                    <div key={log._id || log.cmiuuid} className={styles.historyCard}>
                      {/* Left icon badge */}
                      <div className={styles.historyDirBadge} style={{ background: statusBg, color: statusColor }}>
                        <span>{isInbound ? '↙' : '↗'}</span>
                      </div>

                      <div className={styles.historyBody}>
                        {/* Top row */}
                        <div className={styles.historyTop}>
                          <span className={styles.historyPhone}>{contactNum}</span>
                          <span className={styles.historyStatusBadge} style={{ background: statusBg, color: statusColor }}>
                            {log.status}
                          </span>
                        </div>

                        {/* Meta row */}
                        <div className={styles.historyMeta}>
                          <span className={styles.historyDir}>{isInbound ? 'Incoming' : 'Outgoing'}</span>
                          <span className={styles.dot}>·</span>
                          <span>{formatDate(log.createdAt)}</span>
                          {log.duration > 0 && (
                            <><span className={styles.dot}>·</span>
                            <span className={styles.historyDur}>⏱ {formatDuration(log.duration)}</span></>
                          )}
                          {log.team && (
                            <><span className={styles.dot}>·</span>
                            <span className={styles.historyTeam}>{log.team}</span></>
                          )}
                        </div>

                        {/* Extra badges */}
                        <div className={styles.historyBadges}>
                          {log.is_voicemail && <span className={styles.vmBadge}>📩 Voicemail</span>}
                          {log.ivr_name && <span className={styles.ivrBadge}>IVR: {log.ivr_name}</span>}
                          {log.hangup_reason && <span className={styles.hangupBadge}>{log.hangup_reason.replace('_', ' ')}</span>}
                        </div>

                        {/* Recording section */}
                        {hasRecording && (
                          <div className={styles.historyRecording}>
                            {isPlaying ? (
                              <div className={styles.historyAudioWrap}>
                                <audio
                                  src={`/api/telecmi/calls/${log._id}/recording-stream`}
                                  controls
                                  autoPlay
                                  className={styles.historyAudio}
                                  onError={() => setPlayingId(null)}
                                />
                                <button className={styles.audioCloseBtn} onClick={() => setPlayingId(null)}>✕</button>
                              </div>
                            ) : (
                              <div className={styles.historyRecActions}>
                                <div className={styles.recIndicator}>
                                  <svg width="8" height="8" viewBox="0 0 24 24" fill="#ef4444"><circle cx="12" cy="12" r="12"/></svg>
                                  Recording
                                </div>
                                <div className={styles.recButtonGroup}>
                                  <button className={styles.histPlayBtn} onClick={() => setPlayingId(log._id)}>
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                                    Play
                                  </button>
                                  <a
                                    href={`/api/telecmi/calls/${log._id}/recording-stream`}
                                    download={`call_${log.cmiuuid || log._id}.mp3`}
                                    className={styles.histDlBtn}
                                  >
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                                    Download
                                  </a>
                                </div>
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
          </div>
        )}

        {/* ═══ LIVE DASHBOARD ═══ */}
        {tab === 'live' && (
          <div className={styles.liveWrap}>
            {/* Stats cards */}
            {stats && (
              <div className={styles.liveStats}>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>📞</span>
                  <span className={styles.liveStatVal}>{stats.today?.total || 0}</span>
                  <span className={styles.liveStatLabel}>Today's Calls</span>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>📥</span>
                  <span className={styles.liveStatVal}>{stats.today?.inbound || 0}</span>
                  <span className={styles.liveStatLabel}>Inbound</span>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>📤</span>
                  <span className={styles.liveStatVal}>{stats.today?.outbound || 0}</span>
                  <span className={styles.liveStatLabel}>Outbound</span>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>📵</span>
                  <span className={styles.liveStatVal} style={{ color: '#ef4444' }}>{stats.today?.missed || 0}</span>
                  <span className={styles.liveStatLabel}>Missed</span>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>⏱️</span>
                  <span className={styles.liveStatVal}>{formatDuration(Math.round(stats.avgDuration || 0))}</span>
                  <span className={styles.liveStatLabel}>Avg Duration</span>
                </div>
                <div className={styles.liveStat}>
                  <span className={styles.liveStatIcon}>🟢</span>
                  <span className={styles.liveStatVal} style={{ color: '#10b981' }}>{stats.live?.active || 0}</span>
                  <span className={styles.liveStatLabel}>Active Now</span>
                </div>
              </div>
            )}

            <div className={styles.livePanels}>
              {/* Queue */}
              <div className={styles.livePanel}>
                <div className={styles.livePanelTitle}>
                  <span>⏳ Call Queue</span>
                  <span className={styles.liveBadge}>{queuedCalls.length}</span>
                </div>
                <div className={styles.livePanelContent}>
                  {queuedCalls.length === 0 ? (
                    <div className={styles.panelEmpty}>No callers in queue</div>
                  ) : (
                    queuedCalls.map(c => (
                      <div key={c.cmiuuid} className={styles.liveCallItem}>
                        <span className={styles.liveCallPhone}>{c.from}</span>
                        <span className={styles.liveCallStatus}>{c.status}</span>
                        <span className={styles.liveCallWait}>{getWaitTime(c.started_at)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Active calls */}
              <div className={styles.livePanel}>
                <div className={styles.livePanelTitle}>
                  <span>🔴 Active Calls</span>
                  <span className={styles.liveBadge}>{activeCalls.length}</span>
                </div>
                <div className={styles.livePanelContent}>
                  {activeCalls.length === 0 ? (
                    <div className={styles.panelEmpty}>No active calls</div>
                  ) : (
                    activeCalls.map(c => (
                      <div key={c.cmiuuid} className={styles.liveCallItem}>
                        <span className={styles.liveCallPhone}>{c.direction === 'inbound' ? c.from : c.to}</span>
                        <span className={styles.liveCallDir}>
                          {c.direction === 'inbound' ? '📥' : '📤'}
                        </span>
                        <span className={styles.liveCallStatus} style={{ color: '#10b981' }}>
                          {c.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <button className={styles.refreshLive} onClick={loadLiveData}>↻ Refresh</button>
          </div>
        )}
      </div>
    </div>
  );
}
