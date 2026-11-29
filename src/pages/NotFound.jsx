import React from 'react';
import { Link, go } from '../lib/router.jsx';
import { useAuth } from '../lib/auth.js';
import { FiHome, FiArrowLeft, FiCompass } from 'react-icons/fi';

export default function NotFound() {
  const user = useAuth();

  return (
    <div className="nf-page">
      <div className="nf-wrap">
        <div className="nf-illustration-card">
          <img
            src="/assets/404-blue.svg"
            alt="404 Page Not Found"
            className="nf-img"
          />
        </div>
        <div className="nf-content">
          <span className="nf-eyebrow">ERROR 404</span>
          <h1 className="nf-title">Lost in the Markets?</h1>
          <p className="nf-desc">
            The page you are looking for doesn't exist, was relocated, or the URL might be mistyped.
          </p>
          <div className="nf-actions">
            <button className="lp-btn-primary lp-btn-lg" onClick={() => go(user ? '/dashboard' : '/')}>
              <FiHome size={16} /> {user ? 'Go to Dashboard' : 'Back to Home'}
            </button>
            <button className="lp-btn-ghost lp-btn-lg" onClick={() => history.length > 1 ? history.back() : go('/')}>
              <FiArrowLeft size={16} /> Go Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
