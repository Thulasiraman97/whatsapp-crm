import { useState } from 'react';
import styles from './NewChatModal.module.css'; // Reuse new chat modal styles

export default function TelecmiLoginModal({ onClose, onLogin }) {
  const [agentId, setAgentId] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (agentId && password) {
      onLogin(agentId, password);
    }
  };

  return (
    <div className={styles.overlay}>
      <div className={styles.modal} style={{ maxWidth: '400px' }}>
        <div className={styles.modalHeader}>
          <h3>🎙️ TeleCMI Agent Login</h3>
          <button className={styles.closeBtn} onClick={onClose}>✕</button>
        </div>
        
        <div className={styles.modalBody}>
          <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '20px' }}>
            Please log in with your TeleCMI Agent ID and Password to enable browser calling (WebRTC). You can find these in the TeleCMI Users Dashboard.
          </p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-dim)', marginBottom: '8px' }}>
                Agent ID (e.g., 103_33337587)
              </label>
              <input 
                type="text" 
                className={styles.input} 
                value={agentId} 
                onChange={(e) => setAgentId(e.target.value)}
                placeholder="Agent ID"
                required
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', color: 'var(--text-dim)', marginBottom: '8px' }}>
                Password
              </label>
              <input 
                type="password" 
                className={styles.input} 
                value={password} 
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Agent Password"
                required
              />
            </div>

            <button type="submit" className={styles.submitBtn} style={{ marginTop: '10px' }}>
              Connect Phone
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
