// ============================================
// WeLe EdTech - Active Call Bar
// Floating call overlay with controls:
// Mute, Pause, Record, Transfer, Dialpad, End
// ============================================
import { useState, useEffect, useRef } from 'react';
import styles from './ActiveCallBar.module.css';

export default function ActiveCallBar({ callState, onEndCall, onAnswer, onReject, onTransfer, onMute, onHold: onHoldSdk, showToast }) {
  const [muted, setMuted] = useState(false);
  const [onHold, setOnHold] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showDialpad, setShowDialpad] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transferNumber, setTransferNumber] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (callState?.status === 'initiated' || callState?.status === 'connected') {
      timerRef.current = setInterval(() => {
        setElapsed(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callState?.status]);

  function formatTime(secs) {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function handleMute() {
    const newMuted = !muted;
    setMuted(newMuted);
    onMute?.();
    showToast?.(newMuted ? '🔇 Muted' : '🔊 Unmuted');
  }

  function handleHold() {
    const newHold = !onHold;
    setOnHold(newHold);
    onHoldSdk?.();
    showToast?.(newHold ? '⏸ On Hold' : '▶ Resumed');
  }

  function handleRecord() {
    setIsRecording(!isRecording);
    showToast?.(isRecording ? '⏹ Recording stopped' : '🔴 Recording...');
  }

  function handleTransferSubmit() {
    if (!transferNumber.trim()) return;
    onTransfer?.(transferNumber.trim());
    setShowTransfer(false);
    setTransferNumber('');
    showToast?.('📞 Transferring to ' + transferNumber);
  }

  function handleDtmf(digit) {
    showToast?.('🔢 DTMF: ' + digit);
  }

  function handleEnd() {
    if (timerRef.current) clearInterval(timerRef.current);
    onEndCall?.();
  }

  if (!callState) return null;

  const DTMF_KEYS = ['1','2','3','4','5','6','7','8','9','*','0','#'];

  return (
    <div className={styles.overlay}>
      <div className={styles.bar}>
        {/* Call info */}
        <div className={styles.callInfo}>
          <div className={styles.callAvatar}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z" />
            </svg>
          </div>
          <div className={styles.callDetails}>
            <span className={styles.callNumber}>{callState.number || 'Unknown'}</span>
            <div className={styles.callStatusRow}>
              <span className={`${styles.statusDot} ${
                callState.status === 'connected' ? styles.statusConnected :
                callState.status === 'ringing' ? styles.statusRinging :
                styles.statusInitiated
              }`} />
              <span className={styles.callStatusText}>
                {callState.status === 'initiated' ? 'Calling...' :
                 callState.status === 'ringing' ? 'Ringing...' :
                 callState.status === 'connected' ? 'Connected' :
                 callState.status}
              </span>
              <span className={styles.callTimer}>{formatTime(elapsed)}</span>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className={styles.controls}>
          {callState.status === 'ringing' && callState.direction === 'inbound' ? (
            <>
              {/* Answer Call */}
              <button className={styles.answerBtn} onClick={() => onAnswer?.()} title="Answer">
                <span className={styles.ctrlIcon}>📞</span>
                <span className={styles.ctrlLabel}>Answer</span>
              </button>
              {/* Reject */}
              <button className={styles.endBtn} onClick={() => onReject?.()} title="Reject">
                <span className={styles.ctrlIcon}>✕</span>
                <span className={styles.ctrlLabel}>Reject</span>
              </button>
            </>
          ) : (
            <>
              {/* Mute */}
              <button
                className={`${styles.ctrlBtn} ${muted ? styles.ctrlActive : ''}`}
                onClick={handleMute}
                title={muted ? 'Unmute' : 'Mute'}
              >
                <span className={styles.ctrlIcon}>{muted ? '🔇' : '🔊'}</span>
                <span className={styles.ctrlLabel}>{muted ? 'Unmute' : 'Mute'}</span>
              </button>

              {/* Hold */}
              <button
                className={`${styles.ctrlBtn} ${onHold ? styles.ctrlActive : ''}`}
                onClick={handleHold}
                title={onHold ? 'Resume' : 'Hold'}
              >
                <span className={styles.ctrlIcon}>{onHold ? '▶' : '⏸'}</span>
                <span className={styles.ctrlLabel}>{onHold ? 'Resume' : 'Hold'}</span>
              </button>

              {/* Record */}
              <button
                className={`${styles.ctrlBtn} ${isRecording ? styles.ctrlRecording : ''}`}
                onClick={handleRecord}
                title={isRecording ? 'Stop Recording' : 'Record'}
              >
                <span className={styles.ctrlIcon}>{isRecording ? '⏹' : '🔴'}</span>
                <span className={styles.ctrlLabel}>{isRecording ? 'Stop' : 'Record'}</span>
              </button>

              {/* Transfer */}
              <button
                className={`${styles.ctrlBtn} ${showTransfer ? styles.ctrlActive : ''}`}
                onClick={() => { setShowTransfer(!showTransfer); setShowDialpad(false); }}
                title="Transfer"
              >
                <span className={styles.ctrlIcon}>↗</span>
                <span className={styles.ctrlLabel}>Transfer</span>
              </button>

              {/* Dialpad */}
              <button
                className={`${styles.ctrlBtn} ${showDialpad ? styles.ctrlActive : ''}`}
                onClick={() => { setShowDialpad(!showDialpad); setShowTransfer(false); }}
                title="Dialpad"
              >
                <span className={styles.ctrlIcon}>⊞</span>
                <span className={styles.ctrlLabel}>Keypad</span>
              </button>

              {/* End Call */}
              <button className={styles.endBtn} onClick={handleEnd} title="End Call">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
                <span className={styles.ctrlLabel}>End</span>
              </button>
            </>
          )}
        </div>

        {/* Expandable: Dialpad */}
        {showDialpad && (
          <div className={styles.expandPanel}>
            <div className={styles.dtmfGrid}>
              {DTMF_KEYS.map(k => (
                <button key={k} className={styles.dtmfKey} onClick={() => handleDtmf(k)}>
                  {k}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Expandable: Transfer */}
        {showTransfer && (
          <div className={styles.expandPanel}>
            <div className={styles.transferRow}>
              <input
                type="text"
                className={styles.transferInput}
                placeholder="Enter number or agent ID..."
                value={transferNumber}
                onChange={e => setTransferNumber(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleTransferSubmit()}
              />
              <button className={styles.transferSubmit} onClick={handleTransferSubmit}>
                Transfer →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
