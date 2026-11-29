import React, { useEffect } from 'react';
import { Link, go } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { FiHome, FiArrowRight, FiShield } from 'react-icons/fi';

export default function Compliance() {
  const user = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'Regulatory Compliance · Fiona';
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
            <span className="lp-doc-current">Regulatory Compliance</span>
          </div>

          <h1 className="lp-doc-h1">Regulatory Compliance</h1>
          <p className="lp-doc-sub">
            Our adherence to Indian regulatory frameworks and legal disclosures regarding EdTech simulation platforms.
          </p>

          <div className="lp-doc-meta">
            <span className="lp-doc-pill">Last Updated: November 2026</span>
            <span className="lp-doc-pill">SEBI Compliance Advisory</span>
            <span className="lp-doc-pill highlight">Independent EdTech Entity</span>
          </div>
        </div>
      </div>

      {/* ── Dedicated Document Body ───────────────────── */}
      <main className="lp-wrap lp-doc-wrap">
        <article className="lp-doc-card">
          <div className="lp-legal-alert note">
            <FiShield size={20} className="lp-alert-icon" />
            <div>
              <strong>Regulatory Notice:</strong> Fiona Technologies is strictly an educational software simulator.
              Fiona is NOT a SEBI-registered stock broker, investment adviser (IA), or research analyst (RA).
            </div>
          </div>

          <section className="lp-doc-sec">
            <h2>1. SEBI Regulatory Status &amp; Scope</h2>
            <p>
              Fiona Technologies operates strictly as a financial education software platform. Under the Securities and Exchange Board of India (SEBI) regulations:
            </p>
            <ul>
              <li>Fiona is NOT a SEBI-registered stock broker, sub-broker, or depository participant.</li>
              <li>Fiona does NOT hold a Research Analyst (RA) or Investment Adviser (IA) license.</li>
              <li>Fiona does NOT pool, accept, hold, manage, or solicit funds or securities from the public.</li>
              <li>Fiona does NOT offer Portfolio Management Services (PMS) or collective investment schemes.</li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>2. Exchange Disclosures (NSE, BSE, MCX)</h2>
            <p>
              Fiona is not officially affiliated with, endorsed by, or operated by the National Stock Exchange of India (NSE),
              Bombay Stock Exchange (BSE), Multi Commodity Exchange (MCX), or Metropolitan Stock Exchange (MSEI).
              All trade marks, symbols, and company logos belong to their respective registered holders.
            </p>
          </section>

          <section className="lp-doc-sec">
            <h2>3. Compliance with Anti-Fraud Principles</h2>
            <p>
              We actively comply with ethical EdTech standards to protect consumers:
            </p>
            <ul>
              <li>We strictly prohibit misleading claims such as "Guaranteed 100% Monthly Profits" or "Get Rich Quick".</li>
              <li>We do not operate unregulated binary options, unregulated forex contracts, or illegal dabba trading operations.</li>
              <li>All our code is deterministic and open for inspection, emphasizing sound risk-to-reward ratios and capital preservation.</li>
            </ul>
          </section>

          <section className="lp-doc-sec">
            <h2>4. Grievance Officer &amp; Compliance Inquiries</h2>
            <p>
              In compliance with applicable Indian information technology and consumer protection frameworks, any queries or grievances
              can be directed to our designated compliance desk:
            </p>
            <div className="lp-compliance-card">
              <p><strong>Grievance Officer:</strong> Legal &amp; Compliance Team</p>
              <p><strong>Entity:</strong> Fiona Technologies Paper Simulator</p>
              <p><strong>Email:</strong> compliance@fiona.local</p>
              <p><strong>Location:</strong> Bengaluru, Karnataka, India</p>
              <p><strong>Response Time:</strong> Within 48 business hours</p>
            </div>
          </section>
        </article>

        {/* Clean Call-to-Action Box */}
        <div className="lp-doc-cta-card">
          <div className="lp-doc-cta-text">
            <h3>Ready for Transparent Learning?</h3>
            <p>Practice trading on India's most compliant, risk-free educational platform.</p>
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
            <Link to="/about" className="lp-doc-footer-link">About Us</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
