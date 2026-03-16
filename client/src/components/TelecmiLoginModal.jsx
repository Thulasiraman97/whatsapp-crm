import { useState } from 'react';
import styles from './NewChatModal.module.css';

export default function TelecmiLoginModal({ onClose, onLogin, errorMessage }) {
  const [agentId, setAgentId] = useState('502_33337587'); // Full TeleCMI user ID format
  const [password, setPassword] = useState('Welcome@123');  // pre-fill for convenience
  const [showHelp, setShowHelp] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (agentId && password) {
      onLogin(agentId.trim(), password.trim());
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal} style={{ maxWidth: '440px' }}>
        <div className={styles.modalHeader}>
          <h3>🎙️ TeleCMI WebRTC Login</h3>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>

        <div className={styles.modalBody}>
          {/* Error banner */}
          {errorMessage && (
            <div style={{
              background: 'rgba(239,68,68,0.12)',
              border: '1px solid rgba(239,68,68,0.4)',
              borderRadius: '8px',
              padding: '10px 14px',
              marginBottom: '16px',
              fontSize: '13px',
              color: '#f87171',
            }}>
              ❌ {errorMessage}
            </div>
          )}

          <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '16px', lineHeight: '1.5' }}>
            Enter your TeleCMI <strong>SIP Extension</strong> and <strong>SIP Password</strong>.<br/>
            <span style={{ color: '#f59e0b' }}>⚠️ This is NOT your portal login password.</span>
          </p>

          {/* Help accordion */}
          <div
            onClick={() => setShowHelp(!showHelp)}
            style={{ cursor: 'pointer', fontSize: '13px', color: 'var(--accent)', marginBottom: '14px' }}
          >
            {showHelp ? '▼' : '▶'} Where do I find these credentials?
          </div>
          {showHelp && (
            <div style={{
              background: 'rgba(99,102,241,0.08)',
              borderRadius: '8px',
              padding: '10px 14px',
              fontSize: '12px',
              color: 'var(--text-muted)',
              marginBottom: '16px',
              lineHeight: '1.6',
            }}>
              1. Log in to <strong>app.telecmi.com</strong><br/>
              2. Go to <strong>Users → Agents</strong><br/>
              3. Click <strong>Edit</strong> on your agent (extension 5002)<br/>
              4. Find the <strong>"SIP Password"</strong> or <strong>"WebRTC Password"</strong> field<br/>
              5. Copy it and paste below<br/>
              <br/>
              <strong>Agent ID</strong> = your extension number (e.g. <code>5002</code>)
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-dim)', marginBottom: '6px' }}>
                TeleCMI User ID <span style={{color:'#f59e0b'}}>(extension_appId format)</span>
              </label>
              <input
                type="text"
                className={styles.input}
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                placeholder="e.g. 502_33337587"
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-dim)', marginBottom: '6px' }}>
                SIP Password (from TeleCMI Users page)
              </label>
              <input
                type="password"
                className={styles.input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your SIP/WebRTC password"
                required
              />
            </div>

            <button type="submit" className={styles.submitBtn} style={{ marginTop: '6px' }}>
              🔗 Connect WebRTC
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
