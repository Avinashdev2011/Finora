import React, { useEffect } from 'react';
import { Link, go } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { FiHome, FiArrowRight, FiAward, FiCheckCircle, FiHeart, FiZap, FiShield, FiBookOpen, FiGlobe } from 'react-icons/fi';

export default function About() {
  const user = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'About Us · Fiona Paper Trading';
  }, []);

  return (
    <div className="lp">
      {/* ── Proper Website Navbar ─────────────────────── */}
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
                <Link to="/login" className="lp-btn-ghost">Log In</Link>
                <Link to="/signup" className="lp-btn-primary">
                  Open Free Account <FiArrowRight size={14} />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Page Header ───────────────────────────────── */}
      <div className="lp-doc-hero">
        <div className="lp-wrap">
          <div className="lp-doc-breadcrumb">
            <Link to="/" className="lp-doc-crumb"><FiHome size={13} /> Home</Link>
            <span className="lp-doc-sep">/</span>
            <span className="lp-doc-current">About Fiona</span>
          </div>

          <h1 className="lp-doc-h1">About Fiona Technologies</h1>
          <p className="lp-doc-sub">
            Building India's most accessible, intuitive, and lightning-fast free educational paper trading platform.
          </p>

          <div className="lp-doc-meta">
            <span className="lp-doc-pill">Founded: 2026</span>
            <span className="lp-doc-pill">Made with <FiHeart size={12} style={{ color: '#EF4444', verticalAlign: 'middle' }} /> in Bengaluru, India</span>
            <span className="lp-doc-pill highlight">100% Free Forever</span>
          </div>
        </div>
      </div>

      {/* ── Dedicated Document Body ───────────────────── */}
      <main className="lp-wrap lp-doc-wrap">
        <article className="lp-doc-card">
          <div className="lp-legal-alert note">
            <FiAward size={20} className="lp-alert-icon" />
            <div>
              <strong>Our Mission:</strong> Democratizing financial market education in India by providing retail traders with a realistic,
              risk-free testing ground before they ever risk a single rupee of real capital.
            </div>
          </div>

          <section className="lp-doc-sec">
            <h2>Why We Built Fiona</h2>
            <p>
              In India, millions of aspiring traders open Demat accounts each year, only to lose hard-earned savings within their first few months.
              Studies indicate over 90% of active retail intraday and derivatives traders lose money because they practice with real money on live brokers.
            </p>
            <p>
              We engineered Fiona to eliminate that costly learning curve. With ₹10,00,000 in virtual capital, real-time market quotes from NSE, BSE, and MCX,
              and professional-grade charting tools, users can build genuine market competence with zero fear of financial ruin.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>Core Architectural Values</h2>
            <div className="lp-about-grid">
              <div className="lp-about-card">
                <h3><FiZap size={16} style={{ color: '#6E52FA', verticalAlign: 'middle', marginRight: 6 }} />Sub-Second Responsiveness</h3>
                <p>Built with lightweight modern web standards for instant order fills, depth quotes, and fluid TradingView charting.</p>
              </div>
              <div className="lp-about-card">
                <h3><FiShield size={16} style={{ color: '#00B386', verticalAlign: 'middle', marginRight: 6 }} />Strict Zero-Fee Promise</h3>
                <p>100% free forever. No credit cards, no subscriptions, and zero upselling of paid tip groups.</p>
              </div>
              <div className="lp-about-card">
                <h3><FiBookOpen size={16} style={{ color: '#6E52FA', verticalAlign: 'middle', marginRight: 6 }} />Education-First Philosophy</h3>
                <p>Built-in Option Chain with Greeks, position sizing simulators, and automatic risk-to-reward journaling.</p>
              </div>
              <div className="lp-about-card">
                <h3><FiGlobe size={16} style={{ color: '#3B82F6', verticalAlign: 'middle', marginRight: 6 }} />Built for Indian Markets</h3>
                <p>Comprehensive coverage for NIFTY 50, BANKNIFTY, FINNIFTY, SENSEX, NSE equities, and MCX commodity contracts.</p>
              </div>
            </div>
          </section>
        </article>

        {/* Clean Call-to-Action Box */}
        <div className="lp-doc-cta-card">
          <div className="lp-doc-cta-text">
            <h3>Master the Markets with Fiona</h3>
            <p>Join thousands of traders improving their strategy every single day.</p>
          </div>
          <Link to="/signup" className="lp-btn-primary">
            Open Free Account <FiArrowRight size={14} />
          </Link>
        </div>
      </main>

      {/* ── Clean Document Footer ─────────────────────── */}
      <footer className="lp-doc-footer">
        <div className="lp-wrap lp-doc-footer-row">
          <span>© 2026 Fiona Technologies. All rights reserved. 100% Free Educational Simulator.</span>
          <div className="lp-doc-footer-links">
            <Link to="/" className="lp-doc-footer-link">Home</Link>
            <span>·</span>
            <Link to="/terms" className="lp-doc-footer-link">Terms</Link>
            <span>·</span>
            <Link to="/privacy" className="lp-doc-footer-link">Privacy</Link>
            <span>·</span>
            <Link to="/disclaimer" className="lp-doc-footer-link">Disclosures</Link>
            <span>·</span>
            <Link to="/compliance" className="lp-doc-footer-link">Compliance</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
