import { useState, useEffect, useRef } from 'react';
import styles from './LoginPage.module.css';
import loginVideo from '../assets/loginPage.mp4';

const DEFAULT_EMAIL = 'thulasiraman.s@wele.in';
const DEFAULT_PASSWORD = '12345678';

// ── SVG Icon Components (glassmorphism style) ──────────────────────────────
function MailIcon() {
  return (
    <span className={styles.iconWrap}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    </span>
  );
}

function LockIcon() {
  return (
    <span className={styles.iconWrap}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    </span>
  );
}

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

export default function LoginPage({ onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Particles removed — keeping for future use if needed
  const [particles] = useState(() => [])

  // Two video refs with same source for seamless looping via crossfade
  const video1Ref = useRef(null);
  const video2Ref = useRef(null);
  const activeRef = useRef(1); // 1 or 2 — which video is currently visible
  const crossfadeRef = useRef(false);

  useEffect(() => {
    const v1 = video1Ref.current;
    const v2 = video2Ref.current;
    if (!v1 || !v2) return;

    v1.muted = true;
    v2.muted = true;

    // ── Start v1 playing ─────────────────────────────────────────────
    v1.play().catch(() => {});

    // ── Crossfade from active to inactive when active video ends ───────
    const handleActiveEnd = () => {
      if (crossfadeRef.current) return;
      crossfadeRef.current = true;

      const next = activeRef.current === 1 ? v2 : v1;
      const prev = activeRef.current === 1 ? v1 : v2;

      next.currentTime = 0;
      next.play().catch(() => {});

      const handleNextPlaying = () => {
        next.removeEventListener('playing', handleNextPlaying);
        prev.style.transition = 'opacity 0.6s ease';
        next.style.transition = 'opacity 0.6s ease';
        next.style.opacity = '1';
        prev.style.opacity = '0';
        activeRef.current = activeRef.current === 1 ? 2 : 1;
        setTimeout(() => {
          prev.style.transition = '';
          prev.style.opacity = '';
          crossfadeRef.current = false;
        }, 650);
      };

      next.addEventListener('playing', handleNextPlaying);
      // Fallback in case playing doesn't fire
      setTimeout(() => {
        next.removeEventListener('playing', handleNextPlaying);
        if (crossfadeRef.current) {
          prev.style.transition = 'opacity 0.6s ease';
          next.style.transition = 'opacity 0.6s ease';
          next.style.opacity = '1';
          prev.style.opacity = '0';
          activeRef.current = activeRef.current === 1 ? 2 : 1;
          setTimeout(() => {
            prev.style.transition = '';
            prev.style.opacity = '';
            crossfadeRef.current = false;
          }, 650);
        }
      }, 600);
    };

    v1.addEventListener('ended', handleActiveEnd);
    v2.addEventListener('ended', handleActiveEnd);

    return () => {
      v1.removeEventListener('ended', handleActiveEnd);
      v2.removeEventListener('ended', handleActiveEnd);
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setLoading(true);
    await new Promise(r => setTimeout(r, 800));

    if (email === DEFAULT_EMAIL && password === DEFAULT_PASSWORD) {
      localStorage.setItem('wele_auth', JSON.stringify({ email, token: 'wele-token-2025' }));
      onSuccess();
    } else {
      setError('Invalid credentials. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className={styles.root}>
      {/* ── BACKGROUND VIDEOS (stacked, crossfading) ─────────── */}
      <div className={styles.bgWrap}>
        {/* Video 1 — starts visible */}
        <video
          ref={video1Ref}
          className={styles.bgVideo}
          src={loginVideo}
          muted
          playsInline
        />
        {/* Video 2 — starts hidden, crossfades in on loop */}
        <video
          ref={video2Ref}
          className={styles.bgVideo}
          src={loginVideo}
          style={{ opacity: 0 }}
          muted
          playsInline
        />
        <div className={styles.bgOverlay} />
      </div>

      {/* ── LOGIN CARD ──────────────────────── */}
      <div className={styles.cardWrap}>
        <div className={styles.card}>
          {/* Logo / Brand */}
          <div className={styles.brand}>
            <div className={styles.logoRing}>
              <div className={styles.logoInner}>W</div>
            </div>
            <div>
              <h1 className={styles.brandName}>WeLe Connect</h1>
              <p className={styles.brandSub}>WhatsApp CRM Platform</p>
            </div>
          </div>

          <div className={styles.divider} />

          <h2 className={styles.title}>Welcome Back</h2>
          <p className={styles.subtitle}>Sign in to your workspace</p>

          {/* Error Banner */}
          {error && (
            <div className={styles.errorBanner}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              {error}
            </div>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {/* Email Field */}
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Email Address</label>
              <div className={styles.inputWrap}>
                <MailIcon />
                <input
                  type="email"
                  className={styles.input}
                  placeholder={DEFAULT_EMAIL}
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  autoComplete="email"
                  autoFocus
                />
              </div>
            </div>

            {/* Password Field */}
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Password</label>
              <div className={styles.inputWrap}>
                <LockIcon />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className={styles.input}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className={styles.eyeBtn}
                  onClick={() => setShowPassword(p => !p)}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? (
                <span className={styles.spinner} />
              ) : (
                <>
                  Sign In
                  <span className={styles.arrow}>→</span>
                </>
              )}
            </button>
          </form>

          <p className={styles.footer}>
            Secured by WeLe Technologies · v2.0
          </p>
        </div>
      </div>
    </div>
  );
}
