import React, { useEffect } from 'react';
import { Link, go } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { FiHome, FiArrowRight, FiZap, FiCheckCircle } from 'react-icons/fi';

export default function Terms() {
  const user = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'Terms of Service · Fiona Paper Trading';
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
            <span className="lp-doc-current">Terms of Service</span>
          </div>

          <h1 className="lp-doc-h1">Terms of Service</h1>
          <p className="lp-doc-sub">
            Clear, transparent rules governing your use of Fiona's 100% free educational paper trading simulation platform.
          </p>

          <div className="lp-doc-meta">
            <span className="lp-doc-pill">Last Updated: November 2026</span>
            <span className="lp-doc-pill">Version: 2.4.0</span>
            <span className="lp-doc-pill highlight">Zero Financial Risk</span>
          </div>
        </div>
      </div>

      {/* ── Dedicated Document Body ───────────────────── */}
      <main className="lp-wrap lp-doc-wrap">
        <article className="lp-doc-card">
          <div className="lp-legal-alert note">
            <FiZap size={20} className="lp-alert-icon" />
            <div>
              <strong>Key Understanding:</strong> Fiona is exclusively an educational trading simulation platform.
              No real money is invested, no real orders are routed to stock exchanges, and all capital (₹10,00,000) is purely virtual.
            </div>
          </div>

          <section className="lp-doc-sec">
            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing, browsing, or creating an account on the Fiona paper trading platform (the "Platform" or "Service"),
              you acknowledge that you have read, understood, and agree to be bound by these Terms of Service ("Terms").
              If you do not agree to these Terms, please do not use the Platform.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>2. Nature of the Platform &amp; Virtual Funds</h2>
            <p>
              Fiona provides a simulated trading environment ("Paper Trading") intended strictly for financial education,
              market mechanics exploration, and strategy validation.
            </p>
            <ul>
              <li><strong>Virtual Balance:</strong> Every user is granted a non-monetary virtual balance of ₹10,00,000 upon account creation.</li>
              <li><strong>No Monetary Value:</strong> Virtual funds cannot be withdrawn, redeemed, cashed out, or transferred to any bank account, crypto wallet, or third party.</li>
              <li><strong>No Real Orders:</strong> All buy, sell, limit, stop-loss, and option orders placed on the platform are simulated internally within our order matching engine and are never transmitted to the National Stock Exchange (NSE), Bombay Stock Exchange (BSE), or Multi Commodity Exchange (MCX).</li>
              <li><strong>One-Click Reset:</strong> Users may reset their virtual balance back to ₹10,00,000 at any time via the trading console.</li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>3. User Accounts and Eligibility</h2>
            <p>
              Anyone aged 18 years or older may register a free Fiona account. We do not require KYC documents, PAN cards,
              Aadhaar cards, or bank account verification because no financial transactions occur.
            </p>
            <p>
              You are responsible for maintaining the confidentiality of your login credentials and for all activities that occur
              under your simulator account.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>4. Zero Fees &amp; Commercial Policy</h2>
            <p>
              Fiona is 100% free. We do not charge subscription fees, account maintenance charges (AMC), order execution fees,
              or brokerage. We do not sell premium signals, tips, or proprietary black-box algorithmic trading models.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>5. Acceptable Use &amp; Platform Integrity</h2>
            <p>
              You agree to use Fiona in good faith for learning purposes. Prohibited activities include:
            </p>
            <ul>
              <li>Deploying distributed denial-of-service (DDoS) attacks, scraping bots, or spamming WebSocket data feeds.</li>
              <li>Attempting to reverse-engineer, decompile, or compromise server APIs and simulator database structures.</li>
              <li>Misrepresenting paper trading simulator gains as verified real-money trading returns to mislead third parties.</li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>6. Limitation of Liability</h2>
            <p>
              In no event shall Fiona Technologies, its developers, or affiliates be liable for any direct, indirect, incidental,
              or consequential damages, including loss of real funds incurred while trading on live brokerage platforms based on
              experience gained on Fiona. Paper trading eliminates psychological pressures and slippages inherent in live markets.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>7. Contact &amp; Governance</h2>
            <p>
              These Terms shall be governed by and construed in accordance with the laws of India. For any inquiries regarding these
              Terms, contact our compliance desk at <code>support@fiona.local</code>.
            </p>
          </section>
        </article>

        {/* Clean Call-to-Action Box */}
        <div className="lp-doc-cta-card">
          <div className="lp-doc-cta-text">
            <h3>Start Practicing Risk-Free Today</h3>
            <p>Get ₹10,00,000 in virtual funds and test your strategies on real-time charts.</p>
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
            <Link to="/privacy" className="lp-doc-footer-link">Privacy Policy</Link>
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
