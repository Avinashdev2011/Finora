import { useState, useEffect, useRef } from 'react';
import { Link, go } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { FiArrowRight, FiMenu, FiX } from 'react-icons/fi';

export default function LandingHeader({ onScrollTo }) {
  const user = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // Close on Escape or click outside
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const handleClickOutside = (e) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(e.target) && !e.target.closest('.lp-mob-toggle')) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [menuOpen]);

  const handleNav = (anchor) => () => {
    setMenuOpen(false);
    if (onScrollTo) {
      onScrollTo(anchor)();
    } else {
      go('/#' + anchor);
    }
  };

  return (
    <header className="lp-header">
      <div className="lp-wrap lp-header-row">
        {/* Brand Logo */}
        <Link to="/" className="lp-logo" onClick={() => setMenuOpen(false)}>
          <span className="lp-logo-mark">F</span>
          <span className="lp-logo-name">FIONA</span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav className="lp-nav">
          <button className="lp-nav-btn" onClick={handleNav('trending')}>Trending</button>
          <button className="lp-nav-btn" onClick={handleNav('markets')}>Markets</button>
          <button className="lp-nav-btn" onClick={handleNav('features')}>Features</button>
          <button className="lp-nav-btn" onClick={handleNav('trading-suite')}>Platform</button>
          <button className="lp-nav-btn" onClick={handleNav('academy')}>Academy</button>
          <button className="lp-nav-btn" onClick={handleNav('pricing')}>Pricing</button>
          <button className="lp-nav-btn" onClick={handleNav('faq')}>FAQ</button>
        </nav>

        {/* Header Right Actions & Mobile Toggle */}
        <div className="lp-hdr-right">
          {user ? (
            <button className="lp-btn-primary" onClick={() => { setMenuOpen(false); go('/dashboard'); }}>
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

          {/* Mobile Hamburger Toggle */}
          <button
            className="lp-mob-toggle"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <FiX size={18} /> : <FiMenu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer Dropdown Menu */}
      {menuOpen && (
        <div className="lp-mob-menu" ref={menuRef}>
          <div className="lp-mob-links">
            <button className="lp-mob-link" onClick={handleNav('trending')}>
              <span>Trending Equities</span>
              <FiArrowRight size={14} />
            </button>
            <button className="lp-mob-link" onClick={handleNav('markets')}>
              <span>Markets &amp; Instruments</span>
              <FiArrowRight size={14} />
            </button>
            <button className="lp-mob-link" onClick={handleNav('features')}>
              <span>Features</span>
              <FiArrowRight size={14} />
            </button>
            <button className="lp-mob-link" onClick={handleNav('trading-suite')}>
              <span>Trading Suite</span>
              <FiArrowRight size={14} />
            </button>
            <button className="lp-mob-link" onClick={handleNav('academy')}>
              <span>Knowledge Academy</span>
              <FiArrowRight size={14} />
            </button>
            <button className="lp-mob-link" onClick={handleNav('pricing')}>
              <span>Simulator &amp; Pricing</span>
              <FiArrowRight size={14} />
            </button>
            <button className="lp-mob-link" onClick={handleNav('faq')}>
              <span>FAQs</span>
              <FiArrowRight size={14} />
            </button>
          </div>

          <div className="lp-mob-divider" />

          {/* Mobile Auth / Dashboard Actions */}
          <div className="lp-mob-actions">
            {user ? (
              <button
                className="lp-btn-primary"
                onClick={() => { setMenuOpen(false); go('/dashboard'); }}
              >
                Go to Live Terminal <FiArrowRight size={14} />
              </button>
            ) : (
              <>
                <Link
                  to="/signup"
                  className="lp-btn-primary"
                  onClick={() => setMenuOpen(false)}
                >
                  Open Free Account <FiArrowRight size={14} />
                </Link>
                <Link
                  to="/login"
                  className="lp-btn-ghost"
                  onClick={() => setMenuOpen(false)}
                >
                  Log In
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
