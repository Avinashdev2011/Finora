import React, { useEffect } from 'react';
import { Link, go } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { FiHome, FiArrowRight, FiLock, FiCheckCircle } from 'react-icons/fi';

export default function Privacy() {
  const user = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'Privacy Policy · Fiona Paper Trading';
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
            <span className="lp-doc-current">Privacy Policy</span>
          </div>

          <h1 className="lp-doc-h1">Privacy Policy</h1>
          <p className="lp-doc-sub">
            How we protect your identity: zero financial data collection, no PAN or bank details, and absolute privacy.
          </p>

          <div className="lp-doc-meta">
            <span className="lp-doc-pill">Last Updated: November 2026</span>
            <span className="lp-doc-pill">Version: 2.4.0</span>
            <span className="lp-doc-pill highlight">Zero Financial Data Collected</span>
          </div>
        </div>
      </div>

      {/* ── Dedicated Document Body ───────────────────── */}
      <main className="lp-wrap lp-doc-wrap">
        <article className="lp-doc-card">
          <div className="lp-legal-alert safe">
            <FiLock size={20} className="lp-alert-icon" />
            <div>
              <strong>Strict Data Minimization:</strong> We never collect PAN cards, Aadhaar, bank accounts, or credit card numbers.
              Only your email or phone is stored to authenticate your paper trading account.
            </div>
          </div>

          <section className="lp-doc-sec">
            <h2>1. Information We Collect</h2>
            <p>
              Because Fiona is an educational paper simulator, we collect only the minimal data necessary to maintain your simulation session:
            </p>
            <ul>
              <li><strong>Account Credentials:</strong> Email address and encrypted password, or mobile number for OTP verification.</li>
              <li><strong>Paper Trading History:</strong> Your virtual order book, simulated positions, watchlist symbols, and performance metrics.</li>
              <li><strong>Technical Diagnostics:</strong> Browser type, screen dimensions, and anonymous operational logs to resolve UI rendering bugs.</li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>2. What We Explicitly Do NOT Collect</h2>
            <p>
              Unlike commercial brokerage firms, we have zero regulatory requirement or desire to collect sensitive personal identity information:
            </p>
            <ul>
              <li>NO Permanent Account Number (PAN) or Aadhaar numbers</li>
              <li>NO Bank account or UPI credentials</li>
              <li>NO Credit/debit card numbers or payment gateway data</li>
              <li>NO Live broker API secrets or trading tokens</li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>3. How We Use Your Information</h2>
            <p>Your information is used solely to:</p>
            <ul>
              <li>Authenticate your login and preserve your virtual portfolio balances across browser sessions.</li>
              <li>Compute your personal win rate, profit factor, and maximum drawdown in the trade journal.</li>
              <li>Transmit one-time passwords (OTP) when verifying account access or password resets.</li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>4. Data Storage and Protection</h2>
            <p>
              All user passwords are encrypted using modern cryptographic hashing algorithms (Argon2 / bcrypt with salt).
              Network communication between your browser and our simulated pricing endpoints is strictly encrypted via HTTPS / TLS 1.3.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>5. Zero Selling of Personal Data</h2>
            <p>
              We do not monetize our users. We NEVER sell, lease, or share your contact info, email, or simulator activity
              with marketing agencies, retail brokers, insurance companies, or third-party lead aggregators.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>6. Account Deletion &amp; Data Rights</h2>
            <p>
              You retain full ownership of your data. You may request complete deletion of your account and all associated
              paper trading journals at any time by contacting our privacy desk at <code>privacy@fiona.local</code>.
            </p>
          </section>
        </article>

        {/* Clean Call-to-Action Box */}
        <div className="lp-doc-cta-card">
          <div className="lp-doc-cta-text">
            <h3>Trade with Peace of Mind</h3>
            <p>Join thousands of traders practicing risk-free with zero personal identity exposure.</p>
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
            <Link to="/terms" className="lp-doc-footer-link">Terms of Service</Link>
            <span>·</span>
            <Link to="/disclaimer" className="lp-doc-footer-link">Disclosures</Link>
            <span>·</span>
            <Link to="/compliance" className="lp-doc-footer-link">Compliance</Link>
            <span>·</span>
            <Link to="/about" className="lp-doc-footer-link">About Us</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
