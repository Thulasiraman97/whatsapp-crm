import { useState, useEffect, useCallback, useRef } from 'react';
import NavBar from './components/NavBar';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';
import NewChatModal from './components/NewChatModal';
import BulkSendModal from './components/BulkSendModal';
import Toast from './components/Toast';
import ParticleBackground from './components/ParticleBackground';
import Dashboard from './pages/Dashboard';
import Reports from './pages/Reports';
import CallsPage from './pages/CallsPage';
import ActiveCallBar from './components/ActiveCallBar';
import TelecmiLoginModal from './components/TelecmiLoginModal';
import { usePiopiy } from './hooks/usePiopiy';
import { useToast } from './hooks/useToast';
import { useSocket } from './hooks/useSocket';
import styles from './App.module.css';

export default function App() {
  const [page, setPage] = useState('dashboard'); // 'dashboard' | 'inbox' | 'reports' | 'calls'

  // Inbox state
  const [conversations, setConversations] = useState([]);
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [activePhone, setActivePhone] = useState(null);
  const [messages, setMessages] = useState([]);
  const [lead, setLead] = useState(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);
  const [showBulkSend, setShowBulkSend] = useState(false);
  const { toast, showToast } = useToast();
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevUnreadRef = useRef(0);

  // TeleCMI / PIOPIY WebRTC State
  const [agentCreds, setAgentCreds] = useState({
    agentId: '5002_33337587',
    password: 'Welcome@123'
  });
  const [showAgentLogin, setShowAgentLogin] = useState(false);

  const {
    callState, isReady, loginError, makeCall, answerCall, rejectCall, endCall, 
    muteCall, unMuteCall, holdCall, unHoldCall, sendDtmf
  } = usePiopiy(agentCreds?.agentId, agentCreds?.password);

  // Still show a toast if login fails, but don't show the modal anymore
  useEffect(() => {
    if (loginError) {
      showToast('❌ TeleCMI login failed: ' + loginError, true);
    }
  }, [loginError]);

  const pollConvsTimer = useRef(null);
  const pollMsgTimer = useRef(null);
  const activePhoneRef = useRef(activePhone);

  // Keep ref in sync so socket callbacks always see latest activePhone
  useEffect(() => { activePhoneRef.current = activePhone; }, [activePhone]);

  // Socket.IO — drives real-time updates so polling is just a fallback
  const { on } = useSocket();
  useEffect(() => {
    const unsub1 = on('whatsapp:message', () => {
      loadConversations();
      if (activePhoneRef.current) loadMessages(activePhoneRef.current);
    });
    const unsub2 = on('whatsapp:sent', () => {
      loadConversations();
      if (activePhoneRef.current) loadMessages(activePhoneRef.current);
    });
    return () => { unsub1(); unsub2(); };
  }, [on, loadConversations, loadMessages]);

  // ─── Play Sound Logic ─────────────────────────────
  const playNotificationSound = useCallback(() => {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();
      
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(500, audioCtx.currentTime); 
      oscillator.frequency.exponentialRampToValueAtTime(1000, audioCtx.currentTime + 0.1); 
      
      gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3); 
      
      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      
      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 0.3);
    } catch { /* silent */ }
  }, []);

  // ─── Load conversations ────────────────────────────
  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch('/api/inbox');
      const json = await res.json();
      if (json.success) setConversations(json.data || []);
    } catch { /* silent */ } finally {
      setLoadingConvs(false);
    }
  }, []);

  // ─── Load messages for active phone ───────────────
  const loadMessages = useCallback(async (phone) => {
    if (!phone) return;
    try {
      const res = await fetch(`/api/inbox/${phone}`);
      const json = await res.json();
      if (json.success) {
        setMessages(json.data.messages || []);
        setLead(json.data.lead || null);
      }
    } catch { /* silent */ }
  }, []);

  // ─── Initial conversations + 30s poll (socket handles real-time) ─────────
  useEffect(() => {
    loadConversations();
    // Poll every 30s as fallback — socket.io handles instant updates
    pollConvsTimer.current = setInterval(loadConversations, 30000);
    return () => clearInterval(pollConvsTimer.current);
  }, [loadConversations]);

  useEffect(() => {
    const totalUnread = conversations.reduce((acc, c) => acc + (c.unread_count || 0), 0);
    if (totalUnread > prevUnreadRef.current) {
        if (soundEnabled) {
            playNotificationSound();
        }
    }
    prevUnreadRef.current = totalUnread;
  }, [conversations, soundEnabled, playNotificationSound]);

  // ─── Active phone → load messages once, socket updates in real-time ──────
  useEffect(() => {
    clearInterval(pollMsgTimer.current);
    if (!activePhone) return;
    setLoadingMessages(true);
    loadMessages(activePhone).finally(() => setLoadingMessages(false));
    // Poll every 60s as fallback only — avoid hammering the API
    pollMsgTimer.current = setInterval(() => loadMessages(activePhone), 60000);
    return () => clearInterval(pollMsgTimer.current);
  }, [activePhone, loadMessages]);

  function openChat(phone) {
    setPage('inbox');
    setActivePhone(phone);
    setMessages([]);
    setLead(null);
  }

  const EmptyState = () => (
    <div className={styles.emptyState}>
      <div className={styles.emptyOrb}>
        <div className={styles.emptyOrbRing} />
        <div className={styles.emptyOrbInner}>💬</div>
      </div>
      <div className={styles.emptyTitle}>WeLe Inbox</div>
      <p className={styles.emptyDesc}>Select a conversation or start a new one to begin.</p>
      <button className={styles.emptyBtn} onClick={() => setShowNewChat(true)}>
        ✏️ New Message
      </button>
    </div>
  );

  return (
    <div className={styles.app}>
      <ParticleBackground />
      {/* Navbar shown on dashboard and calls */}
      {(page === 'dashboard' || page === 'calls') && (
        <NavBar activePage={page} onNavigate={setPage} />
      )}

      {page === 'dashboard' ? (
        <Dashboard showToast={showToast} onOpenReports={() => setPage('reports')} />
      ) : page === 'calls' ? (
        <CallsPage showToast={showToast} onBack={() => setPage('dashboard')} onWebRtcCall={makeCall} webRtcReady={isReady} />
      ) : page === 'reports' ? (
        <>
          <div className={styles.inboxNav} style={{ maxWidth: '1500px', margin: '0 auto', padding: '16px 32px 0 32px', background: 'transparent', border: 'none' }}>
            <button className={styles.backBtn} onClick={() => setPage('dashboard')}>
              ← Dashboard
            </button>
          </div>
          <Reports showToast={showToast} />
        </>
      ) : (
        /* Inbox Layout */
        <div className={styles.inboxWrap}>
          {/* Mini nav strip for inbox */}
          <div className={styles.inboxNav}>
            <button className={styles.backBtn} onClick={() => setPage('dashboard')}>
              ← Dashboard
            </button>
            <span className={styles.inboxTitle}>💬 Inbox</span>
            <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto' }}>
              <button className={styles.composeTopBtn} onClick={() => setSoundEnabled(!soundEnabled)} style={{ background: 'transparent', color: soundEnabled ? '#10b981' : '#94a3b8', border: '1px solid currentColor', fontSize: '13px' }}>
                {soundEnabled ? '🔊 Sound: On' : '🔇 Muted'}
              </button>
              <button className={styles.composeTopBtn} onClick={() => setPage('reports')} style={{ background: 'transparent', color: '#8b5cf6', border: '1px solid currentColor' }}>
                📊 Reports
              </button>
              <button className={styles.composeTopBtn} onClick={() => setShowBulkSend(true)} style={{ background: 'transparent', color: '#10b981', border: '1px solid currentColor' }}>
                🚀 Bulk Send
              </button>
              <button className={styles.composeTopBtn} onClick={() => setShowNewChat(true)}>
                ✏️ New
              </button>
            </div>
          </div>
          <div className={styles.inboxContent}>
            <Sidebar
              conversations={conversations}
              loading={loadingConvs}
              activePhone={activePhone}
              onSelect={openChat}
              onRefresh={loadConversations}
              onNewChat={() => setShowNewChat(true)}
              searchQuery={searchQuery}
              onSearch={setSearchQuery}
            />
            {activePhone ? (
              <ChatArea
                phone={activePhone}
                lead={lead}
                messages={messages}
                loadingMessages={loadingMessages}
                onRefresh={() => loadMessages(activePhone)}
                showToast={showToast}
                onWebRtcCall={makeCall}
                webRtcReady={isReady}
                agentId={agentCreds?.agentId}
              />
            ) : (
              <div className={styles.chatAreaEmpty}><EmptyState /></div>
            )}
          </div>
        </div>
      )}

      {/* New Chat Modal */}
      {showNewChat && (
        <NewChatModal
          onClose={() => setShowNewChat(false)}
          onSuccess={async (phone) => {
            await loadConversations();
            openChat(phone);
          }}
          showToast={showToast}
        />
      )}

      {/* Bulk Send Modal */}
      {showBulkSend && (
        <BulkSendModal
          onClose={() => setShowBulkSend(false)}
          showToast={showToast}
        />
      )}

      {/* TeleCMI Agent Login Modal */}
      {showAgentLogin && (
        <TelecmiLoginModal 
          onClose={() => setShowAgentLogin(false)} 
          errorMessage={loginError}
          onLogin={(id, pass) => {
            const creds = { agentId: id, password: pass };
            localStorage.setItem('telecmi_agent_creds', JSON.stringify(creds));
            setAgentCreds(creds);
            setShowAgentLogin(false);
            showToast('⏳ Connecting TeleCMI WebRTC...');
          }} 
        />
      )}

      {/* Active Call UI (Overlay) */}
      <ActiveCallBar 
        callState={callState}
        onAnswer={answerCall}
        onReject={rejectCall}
        onEndCall={endCall}
        onMute={muteCall}
        onHold={holdCall}
        showToast={showToast}
        onTransfer={(num) => showToast('Transfer feature: ' + num)}
      />
      <Toast message={toast.message} isError={toast.isError} visible={toast.visible} />
    </div>
  );
}
