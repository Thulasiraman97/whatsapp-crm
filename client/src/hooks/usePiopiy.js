import { useState, useEffect, useRef, useCallback } from 'react';
import PIOPIY from 'piopiyjs';

export function usePiopiy(userId, password) {
  const [callState, setCallState] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const [loginError, setLoginError] = useState(null);
  const piopiyRef = useRef(null);
  const mountedRef = useRef(false); // guard against Strict Mode double-mount

  useEffect(() => {
    if (!userId || !password) return;
    // React Strict Mode fires mount → unmount → mount in dev.
    // Skip the second init if one is already live.
    if (mountedRef.current) return;
    mountedRef.current = true;

    // Initialize PIOPIY WebRTC
    const piopiy = new PIOPIY({
      name: 'WeLe Agent',
      debug: true,   // enabled for troubleshooting — set false in production
      autoplay: true,
      ringTime: 60,
    });

    piopiyRef.current = piopiy;

    // Use India SBC — account is India-based (WeLe IntelliTech Private Ltd)
    piopiy.login(userId, password, 'sbcind.telecmi.com');

    piopiy.on('login', (obj) => {
      console.log('[PIOPIY] Login result:', obj);
      if (obj.code === 200) {
        setIsReady(true);
        setLoginError(null);
        console.log('[PIOPIY] ✅ Logged in successfully as:', userId);
      }
    });

    piopiy.on('loginFailed', (obj) => {
      console.error('[PIOPIY] ❌ Login failed:', obj);
      setLoginError(obj?.status || 'Login failed — check Agent ID & Password');
      setIsReady(false);
    });

    piopiy.on('inComingCall', (obj) => {
      console.log('[PIOPIY] Incoming call from:', obj.from);
      setCallState({
        status: 'ringing',
        number: obj.from,
        direction: 'inbound',
        callId: obj.call_id,
      });
    });

    piopiy.on('trying', (obj) => {
      console.log('[PIOPIY] Trying call...', obj);
      if (!callState) {
        setCallState({
          status: 'ringing',
          number: obj.to || 'Unknown',
          direction: 'outbound',
          callId: obj.call_id,
        });
      }
    });

    piopiy.on('ringing', (obj) => {
      console.log('[PIOPIY] Ringing...', obj);
      setCallState(prev => prev ? { ...prev, status: 'ringing' } : {
        status: 'ringing',
        number: obj.to || obj.from || 'Unknown',
        direction: obj.type === 'incoming' ? 'inbound' : 'outbound',
        callId: obj.call_id,
      });
    });

    piopiy.on('answered', () => {
      setCallState(prev => prev ? { ...prev, status: 'connected' } : null);
    });

    piopiy.on('callStream', () => {
      setCallState(prev => prev ? { ...prev, status: 'connected' } : null);
    });

    piopiy.on('ended', () => {
      setCallState(null);
    });

    piopiy.on('hangup', () => {
      setCallState(null);
    });

    piopiy.on('error', (obj) => {
      // Ignore the "Please login" error that fires on Strict Mode cleanup
      if (obj?.code === 1002) return;
      console.error('[PIOPIY] Error:', obj);
    });

    return () => {
      // Only logout if this cleanup belongs to the FINAL unmount,
      // not the Strict Mode intermediate one.
      mountedRef.current = false;
      try { piopiyRef.current?.logout?.(); } catch (_) {}
      piopiyRef.current = null;
      setIsReady(false);
    };
  }, [userId, password]);

  const makeCall = useCallback((number) => {
    if (!piopiyRef.current) {
      console.warn('[PIOPIY] makeCall: SDK not initialized');
      return;
    }
    // Normalize to E.164 without + (piopiyjs expects digits only)
    let normalized = String(number).replace(/[\s+()\-]/g, '');
    if (!normalized.startsWith('91') && normalized.length === 10) {
      normalized = '91' + normalized;
    }
    console.log('[PIOPIY] Calling:', normalized);
    
    // Let the SDK 'trying' event update the UI state instead of forcing it here.
    // If we force it, it masks silent crashes in the Piopiy SDK.
    try {
      piopiyRef.current.call(normalized);
    } catch (err) {
      console.error('[PIOPIY] Exception while calling:', err);
    }
  }, []);

  const answerCall  = useCallback(() => piopiyRef.current?.answer?.(), []);
  const rejectCall  = useCallback(() => { piopiyRef.current?.reject?.(); setCallState(null); }, []);
  const endCall     = useCallback(() => { piopiyRef.current?.terminate?.(); setCallState(null); }, []);
  const muteCall    = useCallback(() => piopiyRef.current?.mute?.(), []);
  const unMuteCall  = useCallback(() => piopiyRef.current?.unMute?.(), []);
  const holdCall    = useCallback(() => piopiyRef.current?.hold?.(), []);
  const unHoldCall  = useCallback(() => piopiyRef.current?.unHold?.(), []);
  const sendDtmf    = useCallback((tone) => piopiyRef.current?.sendDtmf?.(tone), []);

  return {
    callState, isReady, loginError,
    makeCall, answerCall, rejectCall, endCall,
    muteCall, unMuteCall, holdCall, unHoldCall, sendDtmf,
  };
}
