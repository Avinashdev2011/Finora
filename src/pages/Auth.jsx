import React, { useState, useEffect } from 'react';
import { Link, go } from '../lib/router.jsx';
import { login, signup, useAuth } from '../lib/auth.js';
import {
  FiUser,
  FiMail,
  FiPhone,
  FiLock,
  FiEye,
  FiEyeOff,
  FiArrowRight,
  FiZap,
  FiCheckCircle,
  FiShield,
  FiArrowLeft,
  FiActivity,
  FiAlertCircle,
} from 'react-icons/fi';

export default function AuthPage({ mode = 'login' }) {
  const user = useAuth();
  const [tab, setTab] = useState(mode === 'signup' ? 'signup' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [agree, setAgree] = useState(true);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync tab with route mode when prop changes
  useEffect(() => {
    setTab(mode === 'signup' ? 'signup' : 'login');
    setErr('');
  }, [mode]);

  // Read phone or email from query if passed from landing hero
  useEffect(() => {
    try {
      const q = location.hash.split('?')[1];
      if (q) {
        const params = new URLSearchParams(q);
        const p = params.get('phone');
        if (p) setPhone(p);
        const m = params.get('email');
        if (m) setEmail(m);
      }
    } catch (e) {}
  }, []);

  // If already logged in, redirect to dashboard
  useEffect(() => {
    if (user) {
      go('/dashboard');
    }
  }, [user]);

  const handleLogin = async (e) => {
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
        setErr(r.msg || 'Invalid login credentials. Please try again.');
      }
    } catch (ex) {
      setErr(ex.message || 'An error occurred during sign in.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!agree) {
      setErr('Please accept the simulated trading disclaimer to continue.');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const r = await signup({
        name,
        email,
        phone,
        password,
        emailVerified: true,
        phoneVerified: true,
      });
      if (r.ok) {
        go('/dashboard');
      } else {
        setErr(r.msg || 'Could not create account.');
      }
    } catch (ex) {
      setErr(ex.message || 'An error occurred during account creation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-fullscreen-page">
      {/* Background ambient lighting */}
      <div className="auth-ambient-glow" />

      {/* ── Full Website Navigation Bar ───────────── */}
      <header className="lp-header">
        <div className="lp-wrap lp-header-row">
          <Link to="/" className="lp-logo">
            <span className="lp-logo-mark">F</span>
            <span className="lp-logo-name">FIONA</span>
          </Link>

          <nav className="lp-nav">
            <Link to="/trending" className="lp-nav-btn">Trending</Link>
            <Link to="/markets" className="lp-nav-btn">Markets</Link>
            <Link to="/features" className="lp-nav-btn">Features</Link>
            <Link to="/platform" className="lp-nav-btn">Platform</Link>
            <Link to="/academy" className="lp-nav-btn">Academy</Link>
            <Link to="/pricing" className="lp-nav-btn">Pricing</Link>
            <Link to="/faq" className="lp-nav-btn">FAQ</Link>
          </nav>

          <div className="lp-hdr-right">
            {user ? (
              <button className="lp-btn-primary" onClick={() => go('/dashboard')}>
                Dashboard <FiArrowRight size={14} />
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="lp-btn-ghost"
                  onClick={() => { setTab('login'); setErr(''); }}
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  className="lp-btn-primary"
                  onClick={() => { setTab('signup'); setErr(''); }}
                >
                  Open Free Account <FiArrowRight size={14} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="auth-center-container">
        {/* Left Side Panel with Business Analyst Illustration */}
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
              <span>Advanced Option Chain with live Greeks</span>
            </div>
            <div className="auth-perk-item">
              <FiCheckCircle className="auth-perk-icon" />
              <span>Zero KYC, no Demat account required</span>
            </div>
          </div>
        </div>

        {/* Main Card */}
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
              onClick={() => { setTab('login'); setErr(''); }}
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className={'auth-pill-item ' + (tab === 'signup' ? 'active' : '')}
              onClick={() => { setTab('signup'); setErr(''); }}
            >
              Open Account
            </Link>
          </div>

          {/* Header Title */}
          <div style={{ textAlign: 'center', margin: '12px 0 10px' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, margin: '0 0 4px' }}>
              {tab === 'login' ? 'Welcome Back' : 'Create Free Account'}
            </h2>
            <p className="mut sm" style={{ margin: 0, fontSize: 12.5 }}>
              {tab === 'login'
                ? 'Sign in to access your virtual trading desk'
                : '₹10,00,000 virtual balance · Zero financial risk'}
            </p>
          </div>

          {/* Error Message Box */}
          {err && (
            <div className="auth-err-banner">
              <FiAlertCircle size={15} style={{ flexShrink: 0 }} /> <span>{err}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {tab === 'login' && (
            <form onSubmit={handleLogin} className="auth-form-body">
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
                  <a
                    href="#forgot"
                    className="sm mut"
                    style={{ fontSize: 12, color: '#6E52FA' }}
                    onClick={(e) => {
                      e.preventDefault();
                      setErr('Please sign up for an account or contact support.');
                    }}
                  >
                    Forgot Password?
                  </a>
                </div>
                <div className="auth-input-wrapper">
                  <FiLock className="input-icon" />
                  <input
                    type={showPw ? 'text' : 'password'}
                    required
                    placeholder="Enter your password"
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
                {loading ? (
                  <span className="auth-btn-loading-wrap">
                    <img src="/assets/loading-animation.svg" alt="Loading" className="auth-loading-spinner" />
                    <span>Signing in...</span>
                  </span>
                ) : (
                  <>Sign In to Fiona <FiArrowRight size={14} /></>
                )}
              </button>

              <div style={{ textAlign: 'center', marginTop: 10 }}>
                <span className="sm mut">New to Fiona? </span>
                <Link
                  to="/signup"
                  style={{ color: '#6E52FA', fontWeight: 600, fontSize: 13 }}
                  onClick={() => { setTab('signup'); setErr(''); }}
                >
                  Open Free Account
                </Link>
              </div>
            </form>
          )}

          {/* SIGNUP FORM */}
          {tab === 'signup' && (
            <form onSubmit={handleSignup} className="auth-form-body">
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

              <div className="field" style={{ marginBottom: 10 }}>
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
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    autoComplete="tel"
                  />
                </div>
              </div>

              <div className="field" style={{ marginBottom: 12 }}>
                <label className="sm" style={{ fontWeight: 600, display: 'block', marginBottom: 4, color: '#334155', fontSize: 13 }}>
                  Password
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
                style={{ width: '100%', marginTop: 6, marginBottom: 8 }}
                disabled={loading}
              >
                {loading ? (
                  <span className="auth-btn-loading-wrap">
                    <img src="/assets/loading-animation.svg" alt="Loading" className="auth-loading-spinner" />
                    <span>Creating Account...</span>
                  </span>
                ) : (
                  <>Create Free Account <FiArrowRight size={14} /></>
                )}
              </button>

              <div style={{ textAlign: 'center', marginTop: 8 }}>
                <span className="sm mut">Already have an account? </span>
                <Link
                  to="/login"
                  style={{ color: '#6E52FA', fontWeight: 600, fontSize: 13 }}
                  onClick={() => { setTab('login'); setErr(''); }}
                >
                  Sign In
                </Link>
              </div>
            </form>
          )}

          {/* Footer Security Badge */}
          <div className="auth-card-footer-badge" style={{ marginTop: 12, paddingTop: 10 }}>
            <FiShield className="up" />
            <span>100% Risk-Free Simulation · Real-Time Feeds</span>
          </div>
        </div>
      </div>
    </div>
  );
}
