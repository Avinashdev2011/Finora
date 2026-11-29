import React, { useEffect } from 'react';
import { Link, go } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { FiHome, FiArrowRight, FiAlertTriangle } from 'react-icons/fi';

export default function Disclaimer() {
  const user = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'Paper Trading Disclosures · Fiona';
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
            <span className="lp-doc-current">Paper Trading Disclosures</span>
          </div>

          <h1 className="lp-doc-h1">Paper Trading Disclosures</h1>
          <p className="lp-doc-sub">
            Essential operational insights into the differences between simulated paper trading and live capital execution.
          </p>

          <div className="lp-doc-meta">
            <span className="lp-doc-pill">Last Updated: November 2026</span>
            <span className="lp-doc-pill">Educational Advisory</span>
            <span className="lp-doc-pill highlight">Purely Virtual Funds</span>
          </div>
        </div>
      </div>

      {/* ── Dedicated Document Body ───────────────────── */}
      <main className="lp-wrap lp-doc-wrap">
        <article className="lp-doc-card">
          <div className="lp-legal-alert warn">
            <FiAlertTriangle size={20} className="lp-alert-icon" />
            <div>
              <strong>Risk Warning:</strong> Trading in securities markets and F&amp;O derivatives carries significant risk of capital loss.
              According to SEBI data, 9 out of 10 retail traders incur losses in intraday and derivatives trading.
            </div>
          </div>

          <section className="lp-doc-sec">
            <h2>1. Educational Purpose Only</h2>
            <p>
              Fiona is an independent simulation environment. The content, charts, calculators, indicators, and market quotes
              provided on this site are solely for educational, pedagogical, and skill-building purposes. Nothing on this website
              constitutes financial advice, an investment recommendation, an offer to buy or sell securities, or an endorsement of any particular trading style.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>2. Disparities Between Simulation and Live Markets</h2>
            <p>
              Users must acknowledge the intrinsic operational and psychological disparities between simulated paper trading
              and real-money financial execution:
            </p>
            <ul>
              <li>
                <strong>Absence of Emotional Pressure:</strong> When trading virtual capital, traders feel neither real fear of financial loss
                nor genuine greed. Live market trading tests psychological discipline under severe emotional duress.
              </li>
              <li>
                <strong>Order Execution &amp; Slippage:</strong> In simulation, limit and market orders fill instantly at the displayed price.
                In live markets, large orders suffer bid-ask slippage, partial fills, latency queues, and liquidity dry-ups.
              </li>
              <li>
                <strong>Market Impact:</strong> In real markets, placing a large buy or sell order shifts market quotes. Simulator orders do not impact exchange order books.
              </li>
              <li>
                <strong>Statutory Charges:</strong> Live trading incurs Securities Transaction Tax (STT), Exchange Turnover Fees, Stamp Duty, GST, and SEBI charges which reduce gross profits.
              </li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>3. Simulated Market Data</h2>
            <p>
              Index quotes (NIFTY 50, BANKNIFTY) and equity price streams on Fiona are streamed via simulated or delayed market feeds
              for training purposes. Fiona makes no warranty as to the absolute precision, continuity, or uninterrupted reliability of real-time feeds.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>4. No Performance Guarantee</h2>
            <p>
              Hypothetical, paper, or backtested performance results achieved on Fiona carry NO GUARANTEE of comparable success in actual trading.
              Past simulated returns do not reflect future live market outcomes.
            </p>
          </section>
        </article>

        {/* Clean Call-to-Action Box */}
        <div className="lp-doc-cta-card">
          <div className="lp-doc-cta-text">
            <h3>Test Strategies Before Risking Real Money</h3>
            <p>Build discipline, master risk-to-reward ratios, and journal your trades on Fiona.</p>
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
            <Link to="/compliance" className="lp-doc-footer-link">Compliance</Link>
            <span>·</span>
            <Link to="/about" className="lp-doc-footer-link">About Us</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
