import { useState, useRef, useEffect } from 'react';
import MessageBubble from './MessageBubble';
import Spinner from './Spinner';
import CallPanel from './CallPanel';
import ChatBackground3D from './ChatBackground3D';
import { formatSize } from '../utils/helpers';
import styles from './ChatArea.module.css';
// Use global lamejs loaded from CDN to avoid ES Module strict-mode `MPEGMode is not defined` error
const lamejs = window.lamejs;

export default function ChatArea({ phone, lead, messages, loadingMessages, onRefresh, showToast, onWebRtcCall, webRtcReady, agentId }) {
    const [replyText, setReplyText] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [filePreview, setFilePreview] = useState(null);
    const [sending, setSending] = useState(false);
    const [attachOpen, setAttachOpen] = useState(false);
    const [focused, setFocused] = useState(false);
    const [showCallPanel, setShowCallPanel] = useState(false);
    const [callInProgress, setCallInProgress] = useState(false);

    // Audio recording state
    const [recording, setRecording] = useState(false);
    const [recordSeconds, setRecordSeconds] = useState(0);
    const [audioBlob, setAudioBlob] = useState(null);
    const [audioUrl, setAudioUrl] = useState(null);

    const messagesEndRef = useRef(null);
    const textareaRef = useRef(null);
    const imageInputRef = useRef(null);
    const documentInputRef = useRef(null);
    const audioInputRef = useRef(null);
    const messagesContainerRef = useRef(null); // for 3D OrbitControls target

    // Audio recording refs
    const streamRef = useRef(null);
    const audioContextRef = useRef(null);
    const processorRef = useRef(null);
    const sourceRef = useRef(null);
    const mp3EncoderRef = useRef(null);
    const mp3DataRef = useRef([]);
    const timerRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
    }, [messages]);

    // cleanup on unmount
    useEffect(() => {
        return () => {
            clearInterval(timerRef.current);
            if (audioContextRef.current) audioContextRef.current.close();
            if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
        };
    }, []);

    function autoResize(el) {
        el.style.height = 'auto';
        el.style.height = Math.min(el.scrollHeight, 140) + 'px';
    }

    function handleKeyDown(e) {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
    }

    async function handleSend() {
        if (audioBlob) { await sendAudioBlob(); }
        else if (selectedFile) { await sendMedia(); }
        else { await sendText(); }
    }

    async function sendText() {
        const msg = replyText.trim();
        if (!msg) return;
        setSending(true);
        try {
            const res = await fetch('/api/inbox/reply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone_number: phone, message: msg }),
            });
            const json = await res.json();
            if (json.success) {
                setReplyText('');
                if (textareaRef.current) textareaRef.current.style.height = 'auto';
                onRefresh();
            } else {
                showToast('❌ ' + (json.error || 'Send failed'), true);
            }
        } catch { showToast('❌ Network error', true); }
        finally { setSending(false); }
    }

    async function sendMedia() {
        if (!selectedFile) return;
        setSending(true);
        try {
            const fd = new FormData();
            fd.append('file', selectedFile);
            fd.append('phone_number', phone);
            if (replyText.trim()) fd.append('caption', replyText.trim());
            const res = await fetch('/api/inbox/send-media', { method: 'POST', body: fd });
            const json = await res.json();
            if (json.success) {
                clearFile();
                setReplyText('');
                onRefresh();
                showToast('✅ Media sent!');
            } else {
                showToast('❌ ' + (json.error || 'Upload failed'), true);
            }
        } catch { showToast('❌ Upload failed', true); }
        finally { setSending(false); }
    }

    async function sendAudioBlob() {
        if (!audioBlob) return;
        setSending(true);
        try {
            // Send as audio/mpeg (.mp3) — natively accepted by WhatsApp Cloud API
            const file = new File([audioBlob], `voice_${Date.now()}.mp3`, { type: 'audio/mpeg' });
            const fd = new FormData();
            fd.append('file', file);
            fd.append('phone_number', phone);
            const res = await fetch('/api/inbox/send-media', { method: 'POST', body: fd });
            const json = await res.json();
            if (json.success) {
                clearAudio();
                onRefresh();
                showToast('✅ Voice message sent!');
            } else {
                showToast('❌ ' + (json.error || 'Send failed'), true);
            }
        } catch { showToast('❌ Failed to send voice message', true); }
        finally { setSending(false); }
    }

    function handleFileSelected(e) {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 30 * 1024 * 1024) {
            showToast('❌ File too large (max 30MB)', true);
            e.target.value = '';
            return;
        }
        setSelectedFile(file);
        setAudioBlob(null);
        setAudioUrl(null);
        const isImage = file.type.startsWith('image/');
        setFilePreview({
            name: file.name,
            size: formatSize(file.size),
            isImage,
            icon: file.type.startsWith('video/') ? '🎥' : file.type.startsWith('audio/') ? '🎵' : '📄',
            previewUrl: isImage ? URL.createObjectURL(file) : null,
        });
        setAttachOpen(false);
        e.target.value = '';
    }

    function clearFile() {
        setSelectedFile(null);
        setFilePreview(null);
    }

    function clearAudio() {
        setAudioBlob(null);
        setAudioUrl(null);
        setRecordSeconds(0);
        mp3DataRef.current = [];
    }

    // ── MP3 Recording via AudioContext + lamejs ───────────
    async function startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            streamRef.current = stream;

            const audioCtx = new AudioContext({ sampleRate: 44100 });
            audioContextRef.current = audioCtx;

            const source = audioCtx.createMediaStreamSource(stream);
            sourceRef.current = source;

            // ScriptProcessorNode: captures PCM frames
            const bufferSize = 4096;
            const processor = audioCtx.createScriptProcessor(bufferSize, 1, 1);
            processorRef.current = processor;

            // Init MP3 encoder: mono, 44100Hz, 128kbps
            const encoder = new lamejs.Mp3Encoder(1, 44100, 128);
            mp3EncoderRef.current = encoder;
            mp3DataRef.current = [];

            processor.onaudioprocess = (e) => {
                const pcm = e.inputBuffer.getChannelData(0);
                // Convert Float32 PCM → Int16 for lamejs
                const samples = new Int16Array(pcm.length);
                for (let i = 0; i < pcm.length; i++) {
                    samples[i] = Math.max(-32768, Math.min(32767, pcm[i] * 32768));
                }
                const mp3buf = encoder.encodeBuffer(samples);
                if (mp3buf.length > 0) mp3DataRef.current.push(new Int8Array(mp3buf));
            };

            source.connect(processor);
            processor.connect(audioCtx.destination);

            setRecording(true);
            setRecordSeconds(0);
            clearAudio();
            timerRef.current = setInterval(() => setRecordSeconds(s => s + 1), 1000);
        } catch (err) {
            console.error('Audio capture error:', err);
            showToast('❌ Mic error: ' + (err.message || 'Access denied'), true);
        }
    }

    function stopRecording() {
        if (!recording) return;
        clearInterval(timerRef.current);

        // Disconnect audio graph
        if (processorRef.current) processorRef.current.disconnect();
        if (sourceRef.current) sourceRef.current.disconnect();
        if (audioContextRef.current) audioContextRef.current.close();
        if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());

        // Flush encoder
        const finalBuf = mp3EncoderRef.current?.flush() || [];
        if (finalBuf.length > 0) mp3DataRef.current.push(new Int8Array(finalBuf));

        const blob = new Blob(mp3DataRef.current, { type: 'audio/mpeg' });
        const url = URL.createObjectURL(blob);
        setAudioBlob(blob);
        setAudioUrl(url);
        setRecording(false);
    }

    function cancelRecording() {
        clearInterval(timerRef.current);
        if (processorRef.current) processorRef.current.disconnect();
        if (sourceRef.current) sourceRef.current.disconnect();
        if (audioContextRef.current) audioContextRef.current.close();
        if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
        mp3DataRef.current = [];
        setRecording(false);
        clearAudio();
    }

    function formatTime(s) {
        const m = Math.floor(s / 60);
        return `${m}:${String(s % 60).padStart(2, '0')}`;
    }

    const name = lead?.name || phone;
    const score = lead?.lead_score ?? 0;
    const scoreColor = score >= 70 ? '#ef4444' : score >= 40 ? '#f59e0b' : '#3b82f6';

    const canSend = !sending && (replyText.trim() || selectedFile || audioBlob);

    async function toggleAiReply() {
        const currentMode = lead?.ai_reply_enabled ?? true;
        const newStatus = !currentMode;
        try {
            const res = await fetch(`/api/leads/${phone}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ai_reply_enabled: newStatus }),
            });
            const json = await res.json();
            if (json.success) {
                showToast(`AI Reply is now ${newStatus ? 'ENABLED' : 'DISABLED'}`);
                onRefresh();
            } else {
                showToast('❌ Failed to update AI status', true);
            }
        } catch { showToast('❌ Network error', true); }
    }

    const [isEditingName, setIsEditingName] = useState(false);
    const [tempName, setTempName] = useState('');

    useEffect(() => {
        setIsEditingName(false);
        setTempName(lead?.name || phone);
    }, [lead, phone]);

    async function handleNameSave() {
        const newName = tempName.trim() || phone;
        if (newName === (lead?.name || phone)) {
            setIsEditingName(false);
            return;
        }
        try {
            const res = await fetch(`/api/leads/${phone}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: newName })
            });
            const json = await res.json();
            if (json.success) {
                showToast('✅ Name updated successfully');
                onRefresh(); // Updates sidebar list
            } else {
                showToast('❌ Failed to update name', true);
            }
        } catch { showToast('❌ Network error', true); }
        setIsEditingName(false);
    }

    function handleNameKeyDown(e) {
        if (e.key === 'Enter') handleNameSave();
        if (e.key === 'Escape') {
            setTempName(lead?.name || phone);
            setIsEditingName(false);
        }
    }

    async function handleClickToCall() {
        if (!webRtcReady) {
            showToast('⚠️ WebRTC not ready. Please check agent login.', true);
            return;
        }
        if (callInProgress) return;
        
        try {
            setCallInProgress(true);
            showToast('📞 Connecting call to ' + phone + '...');
            
            // Initiate browser-based WebRTC call
            await onWebRtcCall(phone);
            
            // Let the backend know we initiated a WebRTC call (for logs/tracking)
            fetch('/api/telecmi/calls/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    toNumber: phone,
                    agentUserId: agentId,
                    webrtcOnly: true 
                })
            }).catch(() => {});
            
        } catch {
            showToast('❌ Failed to start call', true);
        } finally {
            setTimeout(() => setCallInProgress(false), 3000);
        }
    }

    const aiEnabled = lead?.ai_reply_enabled ?? true;

    return (
        <div className={styles.area} style={{ display: 'flex' }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, height: '100%', overflow: 'hidden', position: 'relative' }}>
            {/* 3D background — fixed behind everything, does NOT scroll with messages */}
            <ChatBackground3D orbitRef={messagesContainerRef} />

            {/* Header */}
            <div className={styles.header}>
                <div className={styles.headerLeft}>
                    <div className={styles.contactAvatar}>
                        {phone.slice(-4)}
                        <div className={styles.onlineDot} />
                    </div>
                    <div className={styles.contactInfo}>
                        <div className={styles.contactName} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {isEditingName ? (
                                <input 
                                    autoFocus
                                    type="text"
                                    maxLength={50}
                                    value={tempName}
                                    onChange={(e) => setTempName(e.target.value)}
                                    onBlur={handleNameSave}
                                    onKeyDown={handleNameKeyDown}
                                    style={{
                                        background: '#ffffff',
                                        border: '1px solid #10b981', // green border to show active
                                        color: '#0f172a', /* Changed to dark/black text */
                                        padding: '2px 6px',
                                        borderRadius: '4px',
                                        fontSize: 'inherit',
                                        fontWeight: 'bold',
                                        outline: 'none',
                                        width: '200px'
                                    }}
                                />
                            ) : (
                                <>
                                    <span 
                                        onClick={() => setIsEditingName(true)}
                                        style={{ cursor: 'pointer', borderBottom: '1px dashed transparent', paddingBottom: '1px' }}
                                        title="Click to edit name"
                                        onMouseEnter={(e) => e.target.style.borderBottomColor = 'rgba(255,255,255,0.5)'}
                                        onMouseLeave={(e) => e.target.style.borderBottomColor = 'transparent'}
                                    >
                                        {name}
                                    </span>
                                    <svg onClick={() => setIsEditingName(true)} style={{ cursor: 'pointer', opacity: 0.6 }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                                </>
                            )}
                        </div>
                        <div className={styles.contactMeta}>
                            <span className={styles.metaMono}>{phone}</span>
                            <span className={styles.metaDot}>·</span>
                            <span>Score: <strong style={{ color: scoreColor }}>{score}</strong></span>
                            <span className={styles.metaDot}>·</span>
                            <span className={styles.statusTag}>{lead?.lead_tag || 'unknown'}</span>
                        </div>
                    </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button
                        className={`${styles.headerBtn} ${styles.callIconBtn}`}
                        onClick={handleClickToCall}
                        disabled={callInProgress}
                        title="Call this person"
                        style={{ color: callInProgress ? '#f59e0b' : '#10b981' }}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92Z" />
                        </svg>
                    </button>
                    <button
                        className={`${styles.headerBtn} ${showCallPanel ? styles.headerBtnActive : ''}`}
                        onClick={() => setShowCallPanel(!showCallPanel)}
                        title={showCallPanel ? 'Hide call logs' : 'Show call logs'}
                    >
                        📋
                    </button>
                    <div 
                        className={`${styles.aiToggle} ${aiEnabled ? styles.aiToggleOn : styles.aiToggleOff}`}
                        onClick={toggleAiReply}
                        title={`Click to ${aiEnabled ? 'disable' : 'enable'} AI auto-reply`}
                    >
                        {aiEnabled ? '🤖 AI: ON' : '⏸️ AI: OFF'}
                    </div>
                    <button className={styles.headerBtn} onClick={onRefresh} title="Refresh">↻</button>
                </div>
            </div>

            {/* Messages area — 3D canvas is a sibling above, not inside this div */}
            <div className={styles.messages} ref={messagesContainerRef}>
                {/* Messages layer — pointer-events:none so drag clicks reach the 3D canvas */}
                {/* Each bubble re-enables pointer-events so it stays selectable/clickable */}
                <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', gap: '4px', minHeight: '100%', pointerEvents: 'none' }}>
                {loadingMessages && messages.length === 0 ? (
                    <div style={{ pointerEvents: 'auto' }}><Spinner text="Loading messages..." /></div>
                ) : messages.length === 0 ? (
                    <div className={styles.noMsgs} style={{ pointerEvents: 'auto' }}>
                        <div className={styles.noMsgsIcon}>◉</div>
                        <div>No messages yet</div>
                    </div>
                ) : (
                    messages.map((msg, i) => (
                        <div key={msg._id || i} style={{ pointerEvents: 'auto' }}>
                            <MessageBubble msg={msg} prevMsg={i > 0 ? messages[i - 1] : null} />
                        </div>
                    ))
                )}
                <div ref={messagesEndRef} />
                </div>
            </div>

            {/* File preview */}
            {filePreview && (
                <div className={styles.filePreview}>
                    <div className={styles.fileIcon}>
                        {filePreview.isImage
                            ? <img src={filePreview.previewUrl} alt="preview" className={styles.previewImg} />
                            : <span>{filePreview.icon}</span>}
                    </div>
                    <div className={styles.fileInfo}>
                        <div className={styles.fileName}>{filePreview.name}</div>
                        <div className={styles.fileSize}>{filePreview.size}</div>
                    </div>
                    <button className={styles.fileRemove} onClick={clearFile}>✕</button>
                </div>
            )}

            {/* Audio blob preview */}
            {audioBlob && !recording && (
                <div className={styles.filePreview}>
                    <div className={styles.fileIcon}><span>🎤</span></div>
                    <div className={styles.fileInfo}>
                        <div className={styles.fileName}>Voice message</div>
                        <div className={styles.fileSize}>{formatTime(recordSeconds)}</div>
                    </div>
                    {audioUrl && (
                        <audio src={audioUrl} controls controlsList="nodownload" style={{ height: '28px', flex: 1, marginLeft: '8px' }} />
                    )}
                    <button className={styles.fileRemove} onClick={clearAudio} title="Discard voice message">✕</button>
                </div>
            )}

            {/* Reply box */}
            <div className={`${styles.replyBox} ${focused ? styles.replyFocused : ''}`}>

                {/* Attach button */}
                {!recording && !audioBlob && (
                    <div className={styles.attachWrap}>
                        <button className={styles.toolBtn} onClick={() => setAttachOpen(o => !o)} title="Attach">
                            <span className={styles.toolBtnIcon}>⊕</span>
                        </button>
                        {attachOpen && (
                            <div className={styles.attachMenu}>
                                <div className={styles.attachItem} onClick={() => { imageInputRef.current.click(); setAttachOpen(false); }}>
                                    <span>🖼️</span><span>Image / Video</span>
                                </div>
                                <div className={styles.attachItem} onClick={() => { documentInputRef.current.click(); setAttachOpen(false); }}>
                                    <span>📄</span><span>Document</span>
                                </div>
                                <div className={styles.attachItem} onClick={() => { audioInputRef.current.click(); setAttachOpen(false); }}>
                                    <span>🎵</span><span>Audio File</span>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Recording state UI */}
                {recording ? (
                    <div className={styles.recordingRow}>
                        <span className={styles.recordingDot} />
                        <span className={styles.recordingTime}>{formatTime(recordSeconds)}</span>
                        <span className={styles.recordingLabel}>Recording…</span>
                        <button className={styles.recordCancelBtn} onClick={cancelRecording} title="Cancel">✕</button>
                    </div>
                ) : audioBlob ? null : (
                    /* Text input */
                    <div className={styles.inputWrap}>
                        <textarea
                            ref={textareaRef}
                            rows={1}
                            placeholder="Write a message…"
                            value={replyText}
                            onChange={e => { setReplyText(e.target.value); autoResize(e.target); }}
                            onKeyDown={handleKeyDown}
                            onFocus={() => setFocused(true)}
                            onBlur={() => setFocused(false)}
                        />
                    </div>
                )}

                {/* Mic button (show when no file, no audio blob, no text) */}
                {!selectedFile && !audioBlob && !replyText.trim() && (
                    recording ? (
                        <button
                            className={`${styles.sendBtn} ${styles.sendReady}`}
                            onClick={stopRecording}
                            title="Stop recording"
                        >
                            <span style={{ fontSize: '16px' }}>⏹</span>
                        </button>
                    ) : (
                        <button
                            className={styles.micBtn}
                            onClick={startRecording}
                            title="Record voice message"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="9" y="2" width="6" height="12" rx="3" />
                                <path d="M5 10a7 7 0 0 0 14 0" />
                                <line x1="12" y1="19" x2="12" y2="22" />
                                <line x1="9" y1="22" x2="15" y2="22" />
                            </svg>
                        </button>
                    )
                )}

                {/* Send button */}
                {(selectedFile || audioBlob || replyText.trim()) && (
                    <button
                        className={`${styles.sendBtn} ${canSend ? styles.sendReady : ''}`}
                        onClick={handleSend}
                        disabled={!canSend}
                    >
                        {sending ? <span className={styles.sendSpinner} /> : <span className={styles.sendIcon}>↗</span>}
                    </button>
                )}
            </div>

            {/* Hidden file inputs — separate per type for correct accept filter */}
            <input ref={imageInputRef} type="file" hidden accept="image/*,video/*" onChange={e => handleFileSelected(e, 'image')} />
            <input ref={documentInputRef} type="file" hidden accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.csv" onChange={e => handleFileSelected(e, 'document')} />
            <input ref={audioInputRef} type="file" hidden accept="audio/*" onChange={e => handleFileSelected(e, 'audio')} />

            {attachOpen && <div className={styles.backdrop} onClick={() => setAttachOpen(false)} />}
          </div>

          {/* Call Panel — 20% side panel */}
          {showCallPanel && (
            <CallPanel phone={phone} onClose={() => setShowCallPanel(false)} />
          )}
        </div>
    );
}
