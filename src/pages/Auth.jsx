import React, { useState, useEffect, useRef } from 'react';
import { Link, go } from '../lib/router.jsx';
import {
  useAuth,
  login,
  loginWithGoogle,
  sendPhoneOtp,
  verifyPhoneOtp,
  sendEmailOtp,
  verifyEmailOtp,
  loginWithPhoneOnly,
  completeVerifiedSignup,
  validateSignupFields,
  normPhone
} from '../lib/auth.js';
import LandingHeader from '../components/LandingHeader.jsx';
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

  // Signup OTP step management (step 1: input, step 2: dual verify)
  const [signupStep, setSignupStep] = useState(1);
  const [emailOtp, setEmailOtp] = useState('');
  const [phoneOtp, setPhoneOtp] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState(false);

  // Login Phone OTP state
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPhoneOtp, setLoginPhoneOtp] = useState('');
  const [loginOtpSent, setLoginOtpSent] = useState(false);

  // Timers & cooldowns
  const [emailResendTimer, setEmailResendTimer] = useState(0);
  const [phoneResendTimer, setPhoneResendTimer] = useState(0);

  // UI state
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync tab with prop
  useEffect(() => {
    setTab(mode === 'signup' ? 'signup' : 'login');
    setErr('');
    setInfo('');
  }, [mode]);

  // Read phone or email from query if passed from landing hero or CTA
  useEffect(() => {
    try {
      const q = location.hash.split('?')[1];
      if (q) {
        const params = new URLSearchParams(q);
        const p = params.get('phone');
        if (p) {
          const cleanP = p.replace(/\D/g, '').slice(-10);
          setPhone(cleanP);
          setLoginPhone(cleanP);
        }
        const m = params.get('email');
        if (m) setEmail(m);
      }
    } catch (e) {}
  }, []);

  // Cooldown countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setEmailResendTimer((t) => (t > 0 ? t - 1 : 0));
      setPhoneResendTimer((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Redirect to dashboard if already logged in
  useEffect(() => {
    if (user) {
      go('/dashboard');
    }
  }, [user]);

  // ── 1. Google One-Click Sign-In / Sign-Up ───────────────────────────
  const handleGoogleAuth = async () => {
    setLoading(true);
    setErr('');
    setInfo('');
    try {
      const res = await loginWithGoogle();
      if (res.ok) {
        go('/dashboard');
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
        setInfo(r.msg || `Verification code sent to +91 ${loginPhone}.`);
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
        go('/dashboard');
      } else {
        setErr(r.msg || 'Invalid email or password.');
      }
    } catch (ex) {
      setErr(ex.message || 'Error signing in.');
    } finally {
      setLoading(false);
    }
  };

  // ── 4. Sign-Up: Step 1 -> Send Dual OTPs (Email & Phone) ───────────
  const handleStartSignup = async (e) => {
    if (e) e.preventDefault();
    const val = validateSignupFields({ name, email, phone, password });
    if (!val.ok) {
      setErr(val.msg);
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
      // Dispatch both Email & Phone SMS OTPs in parallel
      const [emailRes, phoneRes] = await Promise.all([
        sendEmailOtp(email),
        sendPhoneOtp(phone, 'recaptcha-container')
      ]);

      if (!emailRes.ok && !phoneRes.ok) {
        setErr(emailRes.msg || phoneRes.msg || 'Failed to dispatch verification codes.');
        setLoading(false);
        return;
      }

      setSignupStep(2);
      setEmailResendTimer(30);
      setPhoneResendTimer(30);
      setInfo('Verification codes sent to both your email and phone number.');
    } catch (ex) {
      setErr(ex.message || 'Could not initiate OTP verification.');
    } finally {
      setLoading(false);
    }
  };

  // ── 5. Sign-Up: Step 2 -> Verify Email OTP ─────────────────────────
  const handleVerifyEmail = async () => {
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
        setInfo('Email address verified successfully.');
      } else {
        setErr(r.msg || 'Invalid email verification code.');
      }
    } catch (e) {
      setErr('Error verifying email code.');
    } finally {
      setLoading(false);
    }
  };

  // ── 6. Sign-Up: Step 2 -> Verify Phone OTP ─────────────────────────
  const handleVerifyPhone = async () => {
    if (!phoneOtp || phoneOtp.trim().length !== 6) {
      setErr('Enter the 6-digit SMS code received on your mobile.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const r = await verifyPhoneOtp(phoneOtp, phone);
      if (r.ok) {
        setPhoneVerified(true);
        setInfo('Mobile phone verified successfully.');
      } else {
        setErr(r.msg || 'Invalid phone SMS code.');
      }
    } catch (e) {
      setErr('Error verifying phone code.');
    } finally {
      setLoading(false);
    }
  };

  // ── 7. Sign-Up: Complete Verified Registration ─────────────────────
  const handleCompleteRegistration = async (e) => {
    if (e) e.preventDefault();
    if (!emailVerified || !phoneVerified) {
      setErr('Both email and phone number OTP verification are mandatory.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const r = await completeVerifiedSignup({ name, email, phone, password });
      if (r.ok) {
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

  return (
    <div className="auth-fullscreen-page">
      <div className="auth-ambient-glow" />

      {/* Full Website Navigation Bar */}
      <LandingHeader />

      {/* Hidden reCAPTCHA container for Firebase Phone Auth */}
      <div id="recaptcha-container" style={{ position: 'fixed', bottom: 0, right: 0, opacity: 0, pointerEvents: 'none', zIndex: -1 }} />

      <div className="auth-center-container">
        {/* Left Side Panel */}
        <div className="auth-side-panel">
          <div className="auth-side-badge">
            <FiShield size={14} /> Professional Market Simulator
          </div>
          <h2 className="auth-side-title">Analyze. Trade. Master the Markets.</h2>
          <p className="auth-side-desc">
            Experience real-time market action with ₹10,00,000 in virtual funds. Test your trading strategies without risking real capital.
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
              <span>Mandatory OTP security for email &amp; phone</span>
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
              onClick={() => { setTab('login'); setSignupStep(1); setErr(''); setInfo(''); }}
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className={'auth-pill-item ' + (tab === 'signup' ? 'active' : '')}
              onClick={() => { setTab('signup'); setSignupStep(1); setErr(''); setInfo(''); }}
            >
              Open Account
            </Link>
          </div>

          {/* Header Title */}
          <div style={{ textAlign: 'center', margin: '10px 0 12px' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>
              {tab === 'login' ? 'Welcome Back' : signupStep === 1 ? 'Create Free Account' : 'Verify Email & Mobile'}
            </h2>
            <p className="mut sm" style={{ margin: 0, fontSize: 12.5 }}>
              {tab === 'login'
                ? 'Sign in via Google, Mobile OTP, or Email'
                : signupStep === 1
                ? '₹10,00,000 virtual balance · Zero financial risk'
                : 'Mandatory 6-digit OTP verification for both channels'}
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
                  {!loginOtpSent ? (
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
                <span className="sm mut">New to Fiona? </span>
                <Link
                  to="/signup"
                  style={{ color: '#6E52FA', fontWeight: 600, fontSize: 13 }}
                  onClick={() => { setTab('signup'); setSignupStep(1); setErr(''); setInfo(''); }}
                >
                  Open Free Account
                </Link>
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════
              TAB 2: OPEN ACCOUNT (MANDATORY EMAIL & PHONE OTP)
              ═══════════════════════════════════════════════════════════ */}
          {tab === 'signup' && (
            <div className="auth-form-body">
              {/* STEP 1: Registration Details */}
              {signupStep === 1 && (
                <div>
                  {/* Google Quick Sign-Up */}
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
                    <span>OR REGISTER WITH EMAIL &amp; PHONE OTP</span>
                  </div>

                  <form onSubmit={handleStartSignup}>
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
                        Email Address <span style={{ color: '#dc2626' }}>*</span> (OTP required)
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

                    <div className="field" style={{ marginBottom: 10 }}>
                      <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                        Mobile Number <span style={{ color: '#dc2626' }}>*</span> (SMS OTP required)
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
                          <span>Dispatching Verification OTPs...</span>
                        </span>
                      ) : (
                        <>Send Verification OTPs <FiArrowRight size={14} /></>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* STEP 2: Dual OTP Verification Screen */}
              {signupStep === 2 && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <div className="auth-step-pill">
                      <span>Step 2: Mandatory OTP Verification</span>
                    </div>
                    <button
                      type="button"
                      style={{ background: 'none', border: 'none', color: '#64748b', fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
                      onClick={() => { setSignupStep(1); setErr(''); setInfo(''); }}
                    >
                      <FiArrowLeft size={13} /> Edit Details
                    </button>
                  </div>

                  <div className="auth-dual-otp-box">
                    {/* SECTION 1: EMAIL OTP */}
                    <div className="auth-otp-sec">
                      <div className="auth-otp-header">
                        <span className="auth-otp-title">
                          <FiMail size={14} color="#6E52FA" /> Email Verification
                        </span>
                        {emailVerified ? (
                          <span className="auth-status-badge verified">
                            <FiCheck size={12} /> Verified
                          </span>
                        ) : (
                          <span className="auth-status-badge pending">Pending OTP</span>
                        )}
                      </div>
                      <p className="mut sm" style={{ margin: '0 0 6px', fontSize: 11.5 }}>
                        Sent to <b>{email}</b>
                      </p>

                      {!emailVerified ? (
                        <div>
                          <div className="auth-otp-row">
                            <div className="auth-input-wrapper">
                              <input
                                type="text"
                                maxLength={6}
                                className="auth-otp-input"
                                placeholder="••••••"
                                value={emailOtp}
                                onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                              />
                            </div>
                            <button
                              type="button"
                              className="auth-otp-action-btn pri"
                              disabled={loading || emailOtp.length !== 6}
                              onClick={handleVerifyEmail}
                            >
                              Verify
                            </button>
                          </div>
                          <div className="auth-resend-row">
                            <button
                              type="button"
                              className="auth-resend-link"
                              disabled={emailResendTimer > 0 || loading}
                              onClick={async () => {
                                setLoading(true);
                                const res = await sendEmailOtp(email);
                                setLoading(false);
                                if (res.ok) {
                                  setEmailResendTimer(30);
                                  setInfo(res.msg);
                                } else setErr(res.msg);
                              }}
                            >
                              {emailResendTimer > 0 ? `Resend email code in ${emailResendTimer}s` : 'Resend Email Code'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ color: '#059669', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <FiCheckCircle size={14} /> Email confirmed
                        </div>
                      )}
                    </div>

                    {/* SECTION 2: PHONE SMS OTP */}
                    <div className="auth-otp-sec">
                      <div className="auth-otp-header">
                        <span className="auth-otp-title">
                          <FiPhone size={14} color="#6E52FA" /> Mobile SMS Verification
                        </span>
                        {phoneVerified ? (
                          <span className="auth-status-badge verified">
                            <FiCheck size={12} /> Verified
                          </span>
                        ) : (
                          <span className="auth-status-badge pending">Pending OTP</span>
                        )}
                      </div>
                      <p className="mut sm" style={{ margin: '0 0 6px', fontSize: 11.5 }}>
                        Sent to <b>+91 {phone}</b>
                      </p>

                      {!phoneVerified ? (
                        <div>
                          <div className="auth-otp-row">
                            <div className="auth-input-wrapper">
                              <input
                                type="text"
                                maxLength={6}
                                className="auth-otp-input"
                                placeholder="••••••"
                                value={phoneOtp}
                                onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ''))}
                              />
                            </div>
                            <button
                              type="button"
                              className="auth-otp-action-btn pri"
                              disabled={loading || phoneOtp.length !== 6}
                              onClick={handleVerifyPhone}
                            >
                              Verify
                            </button>
                          </div>
                          <div className="auth-resend-row">
                            <button
                              type="button"
                              className="auth-resend-link"
                              disabled={phoneResendTimer > 0 || loading}
                              onClick={async () => {
                                setLoading(true);
                                const res = await sendPhoneOtp(phone, 'recaptcha-container');
                                setLoading(false);
                                if (res.ok) {
                                  setPhoneResendTimer(30);
                                  setInfo(res.msg);
                                } else setErr(res.msg);
                              }}
                            >
                              {phoneResendTimer > 0 ? `Resend SMS in ${phoneResendTimer}s` : 'Resend SMS Code'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div style={{ color: '#059669', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <FiCheckCircle size={14} /> Mobile confirmed
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Complete Button */}
                  <button
                    type="button"
                    className="btn big pri auth-submit-btn"
                    style={{ width: '100%', marginBottom: 10 }}
                    disabled={loading || !emailVerified || !phoneVerified}
                    onClick={handleCompleteRegistration}
                  >
                    {loading ? (
                      'Finalizing Account...'
                    ) : emailVerified && phoneVerified ? (
                      <>Enter Fiona Trading Desk <FiArrowRight size={14} /></>
                    ) : (
                      'Verify Both OTPs to Continue'
                    )}
                  </button>
                </div>
              )}

              <div style={{ textAlign: 'center', marginTop: 8 }}>
                <span className="sm mut">Already have an account? </span>
                <Link
                  to="/login"
                  style={{ color: '#6E52FA', fontWeight: 600, fontSize: 13 }}
                  onClick={() => { setTab('login'); setSignupStep(1); setErr(''); setInfo(''); }}
                >
                  Sign In
                </Link>
              </div>
            </div>
          )}

          {/* Footer Security Badge */}
          <div className="auth-card-footer-badge">
            <FiShield className="up" />
            <span>100% Risk-Free Simulation · Firebase Secured</span>
          </div>
        </div>
      </div>
    </div>
  );
}
