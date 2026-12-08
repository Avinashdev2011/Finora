import React, { useState, useEffect } from 'react';
import { Link, go, getQuery } from '../lib/router.jsx';
import { PLANS } from '../lib/plans.js';
import { mutate } from '../lib/engine.js';
import {
  useAuth,
  login,
  loginWithGoogle,
  sendPhoneOtp,
  verifyPhoneOtp,
  sendEmailOtp,
  verifyEmailOtp,
  checkFirebaseEmailVerified,
  resendFirebaseEmailVerification,
  loginWithPhoneOnly,
  completePhoneEmailLogin,
  completeVerifiedSignup,
  validateSignupFields,
  normPhone
} from '../lib/auth.js';
import { getVerifyHealth } from '../lib/verify.js';
import LandingHeader from '../components/LandingHeader.jsx';
import FreeOtpCard from '../components/FreeOtpCard.jsx';
import PhoneEmailButton from '../components/PhoneEmailButton.jsx';
import { FcGoogle } from 'react-icons/fc';
import {
  FiUser,
  FiMail,
  FiPhone,
  FiLock,
  FiEye,
  FiEyeOff,
  FiArrowRight,
  FiCheckCircle,
  FiShield,
  FiArrowLeft,
  FiAlertCircle,
  FiCheck,
  FiRefreshCw
} from 'react-icons/fi';

export default function AuthPage({ mode = 'login' }) {
  const user = useAuth();
  const [tab, setTab] = useState(mode === 'signup' ? 'signup' : 'login'); // 'login' | 'signup'
  const [loginMethod, setLoginMethod] = useState('phone'); // 'phone' | 'email'

  // Signup fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [agree, setAgree] = useState(true);

  // Sequential Stage Management:
  // stage 1: Email & Name Registration Input (Front)
  // stage 2: Email OTP Verification
  // stage 3: Mandatory Mobile Number & SMS OTP Verification
  const [stage, setStage] = useState(1);
  const [emailVerifyMode, setEmailVerifyMode] = useState('otp'); // 'otp' | 'firebase-link'
  const [emailOtp, setEmailOtp] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailToken, setEmailToken] = useState('');
  const [firebaseEmailIdToken, setFirebaseEmailIdToken] = useState('');
  const [firebaseGoogleIdToken, setFirebaseGoogleIdToken] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('plan');
      return PLANS[p] ? p : 'pro';
    } catch {
      return 'pro';
    }
  });

  // Login Phone OTP state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPhoneOtp, setLoginPhoneOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);

  // Free Email OTP preview (when free/console email provider is active)
  const [emailOtpMeta, setEmailOtpMeta] = useState(null);
  const [phoneEmailClientId, setPhoneEmailClientId] = useState('');

  // Timers & cooldowns
  const [emailResendTimer, setEmailResendTimer] = useState(0);
  const [phoneResendTimer, setPhoneResendTimer] = useState(0);

  // UI state
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  // Detect optional free Phone.Email Client ID from verification backend /health
  useEffect(() => {
    getVerifyHealth().then((h) => {
      if (h && h.phoneEmailClientId) setPhoneEmailClientId(String(h.phoneEmailClientId));
    }).catch(() => { });
  }, []);

  // Sync tab with prop
  useEffect(() => {
    setTab(mode === 'signup' ? 'signup' : 'login');
    setStage(1);
    setErr('');
    setInfo('');
  }, [mode]);

  // Read phone or email from query if passed from landing hero or CTA
  useEffect(() => {
    try {
      const params = getQuery();
      const p = params.get('phone');
      if (p) {
        const cleanP = p.replace(/\D/g, '').slice(-10);
        setPhone(cleanP);
        setLoginPhone(cleanP);
      }
      const m = params.get('email');
      if (m) setEmail(m);
    } catch (e) { }
  }, []);

  // Cooldown countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setEmailResendTimer((t) => (t > 0 ? t - 1 : 0));
      setPhoneResendTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // If already logged in and mobile is verified, redirect to dashboard.
  // If logged in via Google/Email without mobile verification, redirect to stage 3!
  useEffect(() => {
    if (user) {
      if (user.phoneVerified) {
        go('/dashboard');
      } else if (user.emailVerified) {
        setTab('signup');
        setStage(3);
        if (user.name) setName(user.name);
        if (user.email) setEmail(user.email);
        setEmailVerified(true);
        setInfo('');
      }
    }
  }, [user]);

  // ── 1. Google One-Click Sign-In / Sign-Up ───────────────────────────
  const handleGoogleAuth = async () => {
    if (loading) return;
    setLoading(true);
    setErr('');
    setInfo('');
    try {
      const res = await loginWithGoogle();
      if (res.ok) {
        if (res.user.phoneVerified) {
          go('/dashboard');
        } else {
          // Redirect to mobile verification before creating account
          setTab('signup');
          setStage(3);
          setName(res.user.name || '');
          setEmail(res.user.email || '');
          setEmailVerified(true);
          if (res.firebaseGoogleIdToken) setFirebaseGoogleIdToken(res.firebaseGoogleIdToken);
          setInfo('');
        }
      } else {
        setErr(res.msg || 'Google sign-in could not be completed.');
      }
    } catch (e) {
      setErr('Google sign-in error: ' + (e.message || e));
    } finally {
      setLoading(false);
    }
  };

  // ── 2. Phone OTP Sign-In Flow ──────────────────────────────────────
  const handleSendLoginPhoneOtp = async (e) => {
    if (e) e.preventDefault();
    if (!loginPhone || loginPhone.length < 10) {
      setErr('Enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    setErr('');
    setInfo('');
    try {
      const r = await sendPhoneOtp(loginPhone, 'recaptcha-container');
      if (r.ok) {
        setLoginOtpSent(true);
        setPhoneResendTimer(30);
        setInfo(r.msg || `SMS verification code sent to +91 ${loginPhone}.`);
      } else {
        setErr(r.msg || 'Could not send SMS code.');
      }
    } catch (ex) {
      setErr('Error sending phone verification: ' + ex.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLoginPhoneOtp = async (e) => {
    e.preventDefault();
    if (!loginPhoneOtp || loginPhoneOtp.trim().length !== 6) {
      setErr('Enter the 6-digit SMS verification code.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const r = await loginWithPhoneOnly(loginPhone, loginPhoneOtp);
      if (r.ok) {
        go('/dashboard');
      } else {
        setErr(r.msg || 'Invalid phone verification code.');
      }
    } catch (ex) {
      setErr(ex.message || 'Error signing in.');
    } finally {
      setLoading(false);
    }
  };

  // ── 3. Email & Password Sign-In Flow ───────────────────────────────
  const handleEmailPasswordLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErr('Please enter both email and password.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const r = await login(email, password);
      if (r.ok) {
        if (r.user.phoneVerified) {
          go('/dashboard');
        } else {
          // Redirect to mobile verification stage
          setTab('signup');
          setStage(3);
          setEmailVerified(true);
          setInfo('');
        }
      } else {
        setErr(r.msg || 'Invalid email or password.');
      }
    } catch (ex) {
      setErr(ex.message || 'Error signing in.');
    } finally {
      setLoading(false);
    }
  };

  // ── 4. Sign-Up STAGE 1: Submit Name & Email -> Send Email OTP ──────
  const handleStartEmailVerification = async (e) => {
    if (e) e.preventDefault();
    if (!name || name.trim().length < 2) {
      setErr('Please enter your full name.');
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setErr('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 8) {
      setErr('Password must be at least 8 characters.');
      return;
    }
    if (!agree) {
      setErr('Please accept the simulated paper trading disclosures.');
      return;
    }

    setLoading(true);
    setErr('');
    setInfo('');

    try {
      const emailRes = await sendEmailOtp(email, password, name);
      if (emailRes.ok) {
        if (emailRes.mode === 'firebase-already-verified') {
          setEmailVerified(true);
          if (emailRes.firebaseEmailIdToken) setFirebaseEmailIdToken(emailRes.firebaseEmailIdToken);
          setStage(3);
          setInfo(emailRes.msg);
        } else {
          setEmailVerifyMode(emailRes.mode || 'otp');
          setStage(2); // Advance to Email OTP verification stage
          setEmailResendTimer(30);
          setEmailOtpMeta(
            emailRes.devCode
              ? { code: emailRes.devCode, previewUrl: emailRes.previewUrl || '', provider: emailRes.provider, target: email.trim().toLowerCase() }
              : null
          );
          setInfo(emailRes.msg || `Verification code dispatched to ${email}.`);
        }
      } else {
        setErr(emailRes.msg || 'Failed to dispatch email verification code.');
      }
    } catch (ex) {
      setErr(ex.message || 'Could not initiate email OTP.');
    } finally {
      setLoading(false);
    }
  };

  // ── 5. Sign-Up STAGE 2: Verify Email OTP -> Redirect to Mobile Stage ──
  const handleVerifyEmailOtp = async (e) => {
    if (e) e.preventDefault();
    if (!emailOtp || emailOtp.trim().length !== 6) {
      setErr('Enter the 6-digit code received on your email.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const r = await verifyEmailOtp(email, emailOtp);
      if (r.ok) {
        setEmailVerified(true);
        if (r.emailToken) setEmailToken(r.emailToken);
        // Advance directly to Mobile SMS verification after Email OTP is confirmed
        setStage(3);
        setEmailOtpMeta(null);
        setInfo('Email verified successfully. Enter your mobile number to receive a Firebase SMS OTP.');
      } else {
        setErr(r.msg || 'Invalid email verification code.');
      }
    } catch (e) {
      setErr('Error verifying email code.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckFirebaseEmail = async () => {
    setLoading(true);
    setErr('');
    try {
      const r = await checkFirebaseEmailVerified();
      if (r.ok) {
        setEmailVerified(true);
        if (r.firebaseEmailIdToken) setFirebaseEmailIdToken(r.firebaseEmailIdToken);
        setStage(3);
        setInfo('Email verified via Firebase.');
      } else {
        setErr(r.msg);
      }
    } catch (e) {
      setErr('Could not verify email status.');
    } finally {
      setLoading(false);
    }
  };

  // ── 6. Sign-Up STAGE 3: Send Mobile SMS OTP ─────────────────────────
  const handleSendMobileOtp = async (e) => {
    if (e) e.preventDefault();
    if (!phone || phone.length < 10) {
      setErr('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    setErr('');
    setInfo('');
    try {
      const r = await sendPhoneOtp(phone, 'recaptcha-container');
      if (r.ok) {
        setPhoneOtpSent(true);
        setPhoneResendTimer(30);
        setInfo(r.msg || `SMS verification code sent to +91 ${phone}.`);
      } else {
        setErr(r.msg || 'Could not send SMS code.');
      }
    } catch (ex) {
      setErr(ex.message || 'Error sending mobile verification code.');
    } finally {
      setLoading(false);
    }
  };

  // ── 7. Sign-Up STAGE 3: Save Mobile Number & Complete ───────────
  const handleCompleteSignupWithPhone = async (e) => {
    if (e) e.preventDefault();
    if (!phone || phone.replace(/\D/g, '').length !== 10) {
      setErr('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const r = await completeVerifiedSignup({
        name,
        email,
        phone,
        password,
        emailToken,
        firebaseEmailIdToken,
        firebaseGoogleIdToken
      });
      if (r.ok) {
        mutate((st) => {
          st.planId = selectedPlan;
          st.trialStartedAt = Date.now();
          if (PLANS[selectedPlan]?.baseCapital) {
            st.cash = PLANS[selectedPlan].baseCapital;
          }
        });
        go('/dashboard');
      } else {
        setErr(r.msg || 'Could not finalize account registration.');
      }
    } catch (ex) {
      setErr(ex.message || 'Error completing registration.');
    } finally {
      setLoading(false);
    }
  };

  // ── 7b. Legacy Mobile SMS OTP handler (kept for compatibility) ────
  const handleVerifyMobileAndComplete = async (e) => {
    if (e) e.preventDefault();
    if (!phoneOtp || phoneOtp.trim().length !== 6) {
      setErr('Enter the 6-digit SMS code received on your mobile.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const v = await verifyPhoneOtp(phoneOtp, phone);
      if (v.ok) {
        // Finalize account on backend ONLY after both Email and Mobile are verified!
        const r = await completeVerifiedSignup({
          name,
          email,
          phone,
          password,
          emailToken,
          firebaseEmailIdToken,
          phoneToken: v.phoneToken,
          firebasePhoneIdToken: v.firebasePhoneIdToken,
          firebaseGoogleIdToken
        });
        if (r.ok) {
          mutate((st) => {
            st.planId = selectedPlan;
            st.trialStartedAt = Date.now();
            if (PLANS[selectedPlan]?.baseCapital) {
              st.cash = PLANS[selectedPlan].baseCapital;
            }
          });
          go('/dashboard');
        } else {
          setErr(r.msg || 'Could not finalize account registration.');
        }
      } else {
        setErr(v.msg || 'Invalid phone verification code.');
      }
    } catch (ex) {
      setErr(ex.message || 'Error completing mobile verification.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-fullscreen-page">
      <div className="auth-ambient-glow" />

      {/* Full Website Navigation Bar */}
      <LandingHeader />

      {/* reCAPTCHA container for Firebase Phone Auth */}
      <div id="recaptcha-container" style={{ position: 'fixed', bottom: 8, right: 8, zIndex: 50 }} />

      <div className="auth-center-container">
        {/* Left Side Panel */}
        <div className="auth-side-panel">
          <div className="auth-side-badge">
            <FiShield size={14} /> Professional Market Simulator
          </div>
          <h2 className="auth-side-title">Analyze. Trade. Master the Markets.</h2>
          <p className="auth-side-desc">
            Experience real-time market action with ₹5,00,000 in virtual funds. Test your trading strategies without risking real capital.
          </p>
          <div className="auth-illustration-wrap">
            <img
              src="/assets/business-analyst.svg"
              alt="Business Analyst"
              className="auth-side-img"
            />
          </div>
          <div className="auth-perks-list">
            <div className="auth-perk-item">
              <FiCheckCircle className="auth-perk-icon" />
              <span>Real-time tick feeds from NSE, BSE &amp; MCX</span>
            </div>
            <div className="auth-perk-item">
              <FiCheckCircle className="auth-perk-icon" />
              <span>Firebase mobile &amp; email verification security</span>
            </div>
            <div className="auth-perk-item">
              <FiCheckCircle className="auth-perk-icon" />
              <span>One-click Google &amp; Phone OTP sign-in</span>
            </div>
          </div>
        </div>

        {/* Main Elevated Card */}
        <div className="auth-card-elevated">
          {/* Brand Header */}
          <div className="auth-brand-row">
            <Link to="/" className="lp-logo" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span className="lp-logo-mark" style={{ width: 28, height: 28, fontSize: 14 }}>F</span>
              <span className="lp-logo-name" style={{ fontSize: 16 }}>FIONA</span>
            </Link>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="auth-segmented-pill">
            <Link
              to="/login"
              className={'auth-pill-item ' + (tab === 'login' ? 'active' : '')}
              onClick={() => { setTab('login'); setStage(1); setErr(''); setInfo(''); }}
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className={'auth-pill-item ' + (tab === 'signup' ? 'active' : '')}
              onClick={() => { setTab('signup'); setStage(1); setErr(''); setInfo(''); }}
            >
              Open Account
            </Link>
          </div>

          {/* Header Title */}
          <div style={{ textAlign: 'center', margin: '10px 0 12px' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>
              {tab === 'login'
                ? 'Welcome Back'
                : stage === 1
                  ? 'Create Free Account'
                  : stage === 2
                    ? 'Sign Up'
                    : 'Verify Mobile Number'}
            </h2>
            <p className="mut sm" style={{ margin: 0, fontSize: 12.5 }}>
              {tab === 'login'
                ? 'Sign in via Google, Mobile OTP, or Email'
                : stage === 1
                  ? '₹5,00,000 virtual balance · Zero financial risk'
                  : stage === 2
                    ? 'Enter the 6-digit verification code sent to your email'
                    : 'Enter the verification code sent via SMS to your mobile'}
            </p>
          </div>

          {/* Error & Info Alerts */}
          {err && (
            <div className="auth-err-banner">
              <FiAlertCircle size={15} style={{ flexShrink: 0 }} /> <span>{err}</span>
            </div>
          )}
          {info && (
            <div className="auth-info-banner">
              <FiCheckCircle size={15} style={{ flexShrink: 0, color: '#2563eb' }} /> <span>{info}</span>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════
              TAB 1: SIGN IN (Google, Phone OTP, Email)
              ═══════════════════════════════════════════════════════════ */}
          {tab === 'login' && (
            <div className="auth-form-body">
              {/* One-Click Google / Gmail Provider */}
              <button
                type="button"
                className="auth-google-btn"
                onClick={handleGoogleAuth}
                disabled={loading}
              >
                <FcGoogle size={18} />
                <span>Continue with Google / Gmail</span>
              </button>

              <div className="auth-divider">
                <span>OR SIGN IN WITH</span>
              </div>

              {/* Sub-Tabs for Sign In Provider: Phone OTP vs Email */}
              <div className="auth-sub-nav">
                <button
                  type="button"
                  className={'auth-sub-tab ' + (loginMethod === 'phone' ? 'active' : '')}
                  onClick={() => { setLoginMethod('phone'); setErr(''); setInfo(''); }}
                >
                  <FiPhone size={13} /> Mobile OTP
                </button>
                <button
                  type="button"
                  className={'auth-sub-tab ' + (loginMethod === 'email' ? 'active' : '')}
                  onClick={() => { setLoginMethod('email'); setErr(''); setInfo(''); }}
                >
                  <FiMail size={13} /> Email &amp; Password
                </button>
              </div>

              {/* A. Phone OTP Login */}
              {loginMethod === 'phone' && (
                <div>
                  {phoneEmailClientId ? (
                    <div style={{ padding: '8px 0' }}>
                      <p className="mut sm" style={{ textAlign: 'center', margin: '0 0 8px', fontSize: 12.5 }}>
                        Verify your mobile number via Phone.Email (Free SMS OTP) to sign in:
                      </p>
                      <PhoneEmailButton
                        clientId={phoneEmailClientId}
                        onVerified={async ({ phone: verifiedPhone, phoneToken }) => {
                          setLoading(true);
                          setErr('');
                          const r = await completePhoneEmailLogin(verifiedPhone, phoneToken);
                          setLoading(false);
                          if (r.ok) go('/dashboard');
                          else setErr(r.msg || 'Could not sign in with this mobile number.');
                        }}
                        onError={(m) => setErr(m)}
                      />
                    </div>
                  ) : !loginOtpSent ? (
                    <form onSubmit={handleSendLoginPhoneOtp}>
                      <div className="field" style={{ marginBottom: 12 }}>
                        <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                          Mobile Number
                        </label>
                        <div className="auth-input-wrapper auth-phone-wrapper">
                          <span className="input-prefix-tag">+91</span>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            placeholder="9876543210"
                            value={loginPhone}
                            onChange={(e) => setLoginPhone(e.target.value.replace(/\D/g, ''))}
                            autoComplete="tel"
                          />
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="btn big pri auth-submit-btn"
                        style={{ width: '100%', marginBottom: 10 }}
                        disabled={loading || loginPhone.length < 10}
                      >
                        {loading ? 'Sending SMS OTP...' : <>Send SMS Code <FiArrowRight size={14} /></>}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyLoginPhoneOtp}>
                      <div className="field" style={{ marginBottom: 12 }}>
                        <div className="row between" style={{ marginBottom: 4 }}>
                          <label className="sm" style={{ fontWeight: 600, color: '#334155', fontSize: 13 }}>
                            Enter 6-Digit SMS Code
                          </label>
                          <span className="sm mut" style={{ fontSize: 11.5 }}>
                            Sent to +91 {loginPhone}
                          </span>
                        </div>
                        <div className="auth-input-wrapper">
                          <input
                            type="text"
                            required
                            maxLength={6}
                            className="auth-otp-input"
                            placeholder="••••••"
                            value={loginPhoneOtp}
                            onChange={(e) => setLoginPhoneOtp(e.target.value.replace(/\D/g, ''))}
                            autoFocus
                          />
                        </div>
                        <div className="auth-resend-row">
                          <button
                            type="button"
                            className="auth-resend-link"
                            disabled={phoneResendTimer > 0 || loading}
                            onClick={handleSendLoginPhoneOtp}
                          >
                            {phoneResendTimer > 0 ? `Resend code in ${phoneResendTimer}s` : 'Resend SMS Code'}
                          </button>
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 11.5, cursor: 'pointer' }}
                            onClick={() => { setLoginOtpSent(false); setLoginPhoneOtp(''); }}
                          >
                            Change Number
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="btn big pri auth-submit-btn"
                        style={{ width: '100%', marginBottom: 10 }}
                        disabled={loading || loginPhoneOtp.length !== 6}
                      >
                        {loading ? 'Verifying...' : <>Verify &amp; Sign In <FiArrowRight size={14} /></>}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* B. Email & Password Login */}
              {loginMethod === 'email' && (
                <form onSubmit={handleEmailPasswordLogin}>
                  <div className="field" style={{ marginBottom: 10 }}>
                    <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                      Email Address
                    </label>
                    <div className="auth-input-wrapper">
                      <FiMail className="input-icon" />
                      <input
                        type="email"
                        required
                        placeholder="trader@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  <div className="field" style={{ marginBottom: 12 }}>
                    <div className="row between" style={{ marginBottom: 4 }}>
                      <label className="sm" style={{ fontWeight: 600, color: '#334155', fontSize: 13 }}>Password</label>
                    </div>
                    <div className="auth-input-wrapper">
                      <FiLock className="input-icon" />
                      <input
                        type={showPw ? 'text' : 'password'}
                        required
                        placeholder="Enter password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                      />
                      <button
                        type="button"
                        className="pw-toggle-btn"
                        onClick={() => setShowPw(!showPw)}
                        tabIndex={-1}
                        aria-label={showPw ? 'Hide password' : 'Show password'}
                      >
                        {showPw ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn big pri auth-submit-btn"
                    style={{ width: '100%', marginBottom: 10 }}
                    disabled={loading}
                  >
                    {loading ? 'Signing in...' : <>Sign In to Fiona <FiArrowRight size={14} /></>}
                  </button>
                </form>
              )}

              <div style={{ textAlign: 'center', marginTop: 10 }}>
                <span className="sm" style={{ color: '#000000' }}>New to Fiona? </span>
                <Link
                  to="/signup"
                  style={{ color: '#6E52FA', fontWeight: 700, fontSize: 13, textDecoration: 'none' }}
                  onClick={() => { setTab('signup'); setStage(1); setErr(''); setInfo(''); }}
                >
                  Open Free Account
                </Link>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════
              TAB 2: OPEN ACCOUNT (SEQUENTIAL: EMAIL -> MOBILE OTP)
              ═══════════════════════════════════════════════════════════ */}
          {tab === 'signup' && (
            <div className="auth-form-body">
              {/* ──────────────────────────────────────────────────────
                  STAGE 1: SIGN UP DETAILS
                  ────────────────────────────────────────────────────── */}
              {stage === 1 && (
                <div>
                  {/* Google Quick Sign-Up (Google verifies email -> jumps to mobile) */}
                  <button
                    type="button"
                    className="auth-google-btn"
                    onClick={handleGoogleAuth}
                    disabled={loading}
                  >
                    <FcGoogle size={18} />
                    <span>Quick Sign Up with Google</span>
                  </button>

                  <div className="auth-divider">
                    <span>OR REGISTER WITH EMAIL ADDRESS</span>
                  </div>

                  <form onSubmit={handleStartEmailVerification}>
                    <div className="field" style={{ marginBottom: 10 }}>
                      <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                        Full Name
                      </label>
                      <div className="auth-input-wrapper">
                        <FiUser className="input-icon" />
                        <input
                          type="text"
                          required
                          placeholder="Rahul Sharma"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          autoComplete="name"
                        />
                      </div>
                    </div>

                    <div className="field" style={{ marginBottom: 10 }}>
                      <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                        Email Address <span style={{ color: '#dc2626' }}>*</span> (OTP verification)
                      </label>
                      <div className="auth-input-wrapper">
                        <FiMail className="input-icon" />
                        <input
                          type="email"
                          required
                          placeholder="trader@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          autoComplete="email"
                        />
                      </div>
                    </div>

                    <div className="field" style={{ marginBottom: 12 }}>
                      <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                        Create Password
                      </label>
                      <div className="auth-input-wrapper">
                        <FiLock className="input-icon" />
                        <input
                          type={showPw ? 'text' : 'password'}
                          required
                          minLength={8}
                          placeholder="At least 8 characters"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          className="pw-toggle-btn"
                          onClick={() => setShowPw(!showPw)}
                          tabIndex={-1}
                          aria-label={showPw ? 'Hide password' : 'Show password'}
                        >
                          {showPw ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                        </button>
                      </div>
                    </div>

                    <div className="field" style={{ marginBottom: 12 }}>
                      <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 6, color: '#334155', fontSize: 13 }}>
                        Select Your Plan <span style={{ color: '#6E52FA', fontWeight: 700 }}>(2-Week Free Trial Included)</span>
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                        {[
                          ['free', 'Starter Free', '₹0'],
                          ['pro', 'Pro Trader', '₹299/mo'],
                          ['quant', 'Quant Desk', '₹499/mo'],
                        ].map(([pid, pname, pprice]) => (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => setSelectedPlan(pid)}
                            style={{
                              padding: '8px 6px',
                              borderRadius: 10,
                              border: selectedPlan === pid ? '1.5px solid #6E52FA' : '1px solid #E2E8F0',
                              background: selectedPlan === pid ? '#F5F3FF' : '#FFFFFF',
                              color: '#0F172A',
                              cursor: 'pointer',
                              textAlign: 'center',
                              fontFamily: 'inherit',
                            }}
                          >
                            <div style={{ fontSize: 11.5, fontWeight: 700, color: selectedPlan === pid ? '#6E52FA' : '#0F172A' }}>{pname}</div>
                            <div style={{ fontSize: 10.5, color: '#64748B', marginTop: 2 }}>{pprice}</div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="auth-checkbox-label" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '6px 0 10px', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={agree}
                        onChange={(e) => setAgree(e.target.checked)}
                        style={{ width: 15, height: 15, accentColor: '#6E52FA', cursor: 'pointer' }}
                      />
                      <span className="sm mut" style={{ fontSize: 12.5, color: '#64748B' }}>
                        I agree to the <a href="#disclaimer" style={{ color: '#6E52FA', fontWeight: 600 }}>Paper Trading Disclosures</a>
                      </span>
                    </label>

                    <button
                      type="submit"
                      className="btn big pri auth-submit-btn"
                      style={{ width: '100%', marginTop: 4, marginBottom: 8 }}
                      disabled={loading}
                    >
                      {loading ? (
                        <span className="auth-btn-loading-wrap">
                          <FiRefreshCw className="spin" size={14} style={{ marginRight: 6 }} />
                          <span>Signing Up...</span>
                        </span>
                      ) : (
                        <>Sign Up <FiArrowRight size={14} /></>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* ──────────────────────────────────────────────────────
                  STAGE 2: EMAIL OTP VERIFICATION
                  ────────────────────────────────────────────────────── */}
              {stage === 2 && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginBottom: 8 }}>
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                      onClick={() => { setStage(1); setErr(''); setInfo(''); }}
                    >
                      <FiArrowLeft size={13} /> Change Email
                    </button>
                  </div>

                  {emailVerifyMode === 'firebase-link' ? (
                    <div className="auth-dual-otp-box" style={{ padding: '16px' }}>
                      <div className="auth-otp-header">
                        <span className="auth-otp-title">
                          <FiMail size={14} color="#6E52FA" /> Click Verification Link in Email
                        </span>
                      </div>
                      <p className="mut sm" style={{ margin: '0 0 12px', fontSize: 12.5, lineHeight: 1.5 }}>
                        Firebase sent a verification email to <b>{email}</b>. Click the link inside that email (check Spam/Promotions too), then press the button below.
                      </p>

                      <button
                        type="button"
                        className="btn big pri auth-submit-btn"
                        style={{ width: '100%', marginBottom: 10 }}
                        disabled={loading}
                        onClick={handleCheckFirebaseEmail}
                      >
                        {loading ? 'Checking Verification...' : <>I&apos;ve Verified Email &rarr; Proceed to Mobile</>}
                      </button>

                      <div className="auth-resend-row">
                        <button
                          type="button"
                          className="auth-resend-link"
                          disabled={emailResendTimer > 0 || loading}
                          onClick={async () => {
                            setLoading(true);
                            const res = await resendFirebaseEmailVerification();
                            setLoading(false);
                            if (res.ok) {
                              setEmailResendTimer(30);
                              setInfo(res.msg);
                            } else setErr(res.msg);
                          }}
                        >
                          {emailResendTimer > 0 ? `Resend link in ${emailResendTimer}s` : 'Resend Verification Link'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleVerifyEmailOtp} className="auth-dual-otp-box" style={{ padding: '16px' }}>
                      <div className="auth-otp-header">
                        <span className="auth-otp-title">
                          <FiMail size={14} color="#6E52FA" /> Enter Email Verification Code
                        </span>
                      </div>
                      <p className="mut sm" style={{ margin: '0 0 10px', fontSize: 12 }}>
                        We sent a 6-digit verification code to <b>{email}</b>.
                      </p>



                      <div className="field" style={{ marginBottom: 12 }}>
                        <div className="auth-input-wrapper">
                          <input
                            type="text"
                            required
                            maxLength={6}
                            className="auth-otp-input email-otp-input"
                            placeholder="••••••"
                            value={emailOtp}
                            onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                            autoFocus
                          />
                        </div>
                        <div className="auth-resend-row">
                          <button
                            type="button"
                            className="auth-resend-link"
                            disabled={emailResendTimer > 0 || loading}
                            onClick={async () => {
                              setLoading(true);
                              setErr('');
                              const res = await sendEmailOtp(email, password, name);
                              setLoading(false);
                              if (res.ok) {
                                setEmailResendTimer(30);
                                setEmailOtpMeta(
                                  res.devCode
                                    ? { code: res.devCode, previewUrl: res.previewUrl || '', provider: res.provider, target: email.trim().toLowerCase() }
                                    : null
                                );
                                setInfo(res.msg);
                              } else setErr(res.msg);
                            }}
                          >
                            {emailResendTimer > 0 ? `Resend code in ${emailResendTimer}s` : 'Resend Email Code'}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="btn big pri auth-submit-btn"
                        style={{ width: '100%' }}
                        disabled={loading || emailOtp.length !== 6}
                      >
                        {loading ? 'Verifying Email...' : <>Verify Email &amp; Proceed to Mobile <FiArrowRight size={14} /></>}
                      </button>
                    </form>
                  )}
                </div>
              )}

              {/* ──────────────────────────────────────────────────────
                  STAGE 3: MANDATORY MOBILE NUMBER VERIFICATION
                  ────────────────────────────────────────────────────── */}
              {stage === 3 && (
                <div>
                  {/* Verified Email Banner */}
                  <div className="auth-verified-chip">
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <FiCheckCircle size={14} color="#059669" />
                      <span>Email Verified: <b>{email}</b></span>
                    </span>
                    <span className="auth-status-badge verified">Verified</span>
                  </div>

                  {phoneEmailClientId ? (
                    <div style={{ padding: '6px 0' }}>
                      <p className="mut sm" style={{ textAlign: 'center', margin: '0 0 8px', fontSize: 12.5 }}>
                        Verify your Indian mobile number using Phone.Email (Free SMS OTP):
                      </p>
                      <PhoneEmailButton
                        clientId={phoneEmailClientId}
                        onVerified={async ({ phone: verifiedPhone, phoneToken }) => {
                          setLoading(true);
                          setErr('');
                          const r = await completeVerifiedSignup({
                            name,
                            email,
                            phone: verifiedPhone,
                            password,
                            emailToken,
                            firebaseEmailIdToken,
                            phoneToken,
                            firebaseGoogleIdToken
                          });
                          setLoading(false);
                          if (r.ok) go('/dashboard');
                          else setErr(r.msg || 'Could not finalize account registration.');
                        }}
                        onError={(m) => setErr(m)}
                      />
                    </div>
                  ) : !phoneOtpSent ? (
                  <form onSubmit={handleCompleteSignupWithPhone}>
                      <div className="field" style={{ marginBottom: 12 }}>
                        <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                          Mobile Number <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div className="auth-input-wrapper auth-phone-wrapper">
                          <span className="input-prefix-tag">+91</span>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            placeholder="9876543210"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                            autoComplete="tel"
                            autoFocus
                          />
                        </div>
                        <span className="mut sm" style={{ display: 'block', marginTop: 4, fontSize: 11.5 }}>
                          Add your 10-digit mobile number to complete your account setup.
                        </span>
                      </div>

                      <button
                        type="submit"
                        className="btn big pri auth-submit-btn"
                        style={{ width: '100%', marginBottom: 10 }}
                        disabled={loading || phone.length < 10}
                      >
                        {loading ? 'Finalizing Account...' : <>Complete Sign Up &amp; Access Trading Desk <FiArrowRight size={14} /></>}
                      </button>
                  </form>
                      <div className="field" style={{ marginBottom: 12 }}>
                        <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                          Mobile Number <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div className="auth-input-wrapper auth-phone-wrapper">
                          <span className="input-prefix-tag">+91</span>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            placeholder="9876543210"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                            autoComplete="tel"
                            autoFocus
                          />
                        </div>
                        <span className="mut sm" style={{ display: 'block', marginTop: 4, fontSize: 11.5 }}>
                          A 6-digit SMS verification code will be sent to your mobile via Firebase.
                        </span>
                      </div>

                      <button
                        type="submit"
                        className="btn big pri auth-submit-btn"
                        style={{ width: '100%', marginBottom: 10 }}
                        disabled={loading || phone.length < 10}
                      >
                        {loading ? 'Sending SMS Code...' : <>Send Mobile SMS OTP <FiArrowRight size={14} /></>}
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyMobileAndComplete}>
                      <div className="field" style={{ marginBottom: 12 }}>
                        <div className="row between" style={{ marginBottom: 4 }}>
                          <label className="sm" style={{ fontWeight: 600, color: '#334155', fontSize: 13 }}>
                            Enter 6-Digit Mobile SMS Code
                          </label>
                          <span className="sm mut" style={{ fontSize: 11.5 }}>
                            Sent to +91 {phone}
                          </span>
                        </div>
                        <div className="auth-input-wrapper">
                          <input
                            type="text"
                            required
                            maxLength={6}
                            className="auth-otp-input phone-otp-input"
                            placeholder="••••••"
                            value={phoneOtp}
                            onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ''))}
                            autoFocus
                          />
                        </div>
                        <div className="auth-resend-row">
                          <button
                            type="button"
                            className="auth-resend-link"
                            disabled={phoneResendTimer > 0 || loading}
                            onClick={handleSendMobileOtp}
                          >
                            {phoneResendTimer > 0 ? `Resend SMS in ${phoneResendTimer}s` : 'Resend Mobile SMS'}
                          </button>
                          <button
                            type="button"
                            style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 11.5, cursor: 'pointer' }}
                            onClick={() => { setPhoneOtpSent(false); setPhoneOtp(''); }}
                          >
                            Change Number
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="btn big pri auth-submit-btn"
                        style={{ width: '100%', marginBottom: 10 }}
                        disabled={loading || phoneOtp.length !== 6}
                      >
                        {loading ? 'Finalizing Account...' : <>Verify Mobile &amp; Access Trading Desk <FiArrowRight size={14} /></>}
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div style={{ textAlign: 'center', marginTop: 8 }}>
                <span className="sm" style={{ color: '#000000' }}>Already have an account? </span>
                <Link
                  to="/login"
                  style={{ color: '#6E52FA', fontWeight: 700, fontSize: 13, textDecoration: 'none' }}
                  onClick={() => { setTab('login'); setStage(1); setErr(''); setInfo(''); }}
                >
                  Sign In
                </Link>
              </div>
            </div>
          )}

          {/* Footer Security Badge */}
          <div className="auth-card-footer-badge">
            <FiShield className="up" />
            <span>100% Risk-Free Simulation · Firebase Phone Auth</span>
          </div>
        </div>
      </div>
    </div>
  );
}
