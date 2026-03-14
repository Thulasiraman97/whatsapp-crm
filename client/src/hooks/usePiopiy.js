import { useState, useEffect, useRef, useCallback } from 'react';
import PIOPIY from 'piopiyjs';

export function usePiopiy(userId, password) {
  const [callState, setCallState] = useState(null);
  const [isReady, setIsReady] = useState(false);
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
      debug: false,   // turn off verbose SIP logs in console
      autoplay: true,
      ringTime: 60,
    });

    piopiyRef.current = piopiy;

    piopiy.login(userId, password, 'sbcind.telecmi.com');

    piopiy.on('login', (obj) => {
      console.log('[PIOPIY] Login result:', obj);
      if (obj.code === 200) setIsReady(true);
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

    piopiy.on('ringing', () => {
      setCallState(prev => prev ? { ...prev, status: 'ringing' } : null);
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
    setCallState({ status: 'ringing', number: normalized, direction: 'outbound' });
    piopiyRef.current.call(normalized, {});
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
    callState, isReady,
    makeCall, answerCall, rejectCall, endCall,
    muteCall, unMuteCall, holdCall, unHoldCall, sendDtmf,
  };
}
