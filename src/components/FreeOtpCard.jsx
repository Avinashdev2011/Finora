import React, { useState } from 'react';
import { FiMail, FiSmartphone, FiZap, FiCopy, FiCheck, FiExternalLink } from 'react-icons/fi';

export default function FreeOtpCard({ channel = 'phone', target = '', code = '', previewUrl = '', onAutoFill }) {
  const [copied, setCopied] = useState(false);

  if (!code) return null;

  const isEmail = channel === 'email';
  const spacedCode = String(code).replace(/(\d{3})(\d{3})/, '$1 $2');

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(String(code));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) { /* clipboard blocked */ }
  };

  return (
    <div className="free-otp-inbox" data-testid={`free-otp-${channel}`}>
      <div className="free-otp-inbox-top">
        <span className="free-otp-inbox-badge">
          {isEmail ? <FiMail size={12} /> : <FiSmartphone size={12} />}
          <span>{isEmail ? 'Free Virtual Email Inbox' : 'Free Virtual SMS Inbox'}</span>
        </span>
        <span className="free-otp-cost-pill">FREE · ₹0</span>
      </div>

      <div className="free-otp-inbox-sub">
        <span>{isEmail ? 'Inbox:' : 'SMS to:'}</span> <b>{target}</b>
      </div>

      <div className="free-otp-inbox-main">
        <div className="free-otp-code mono" aria-label="Free OTP verification code">
          {spacedCode}
        </div>
        <div className="free-otp-actions">
          {typeof onAutoFill === 'function' && (
            <button
              type="button"
              className="free-otp-btn pri"
              onClick={() => onAutoFill(String(code))}
            >
              <FiZap size={12} /> Auto-Fill
            </button>
          )}
          <button
            type="button"
            className="free-otp-btn"
            onClick={handleCopy}
          >
            {copied ? <FiCheck size={12} /> : <FiCopy size={12} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>

      {previewUrl && (
        <div className="free-otp-preview-row">
          <a
            href={previewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="free-otp-preview-link"
          >
            <FiExternalLink size={12} /> Open Full Email Preview (Ethereal SMTP)
          </a>
        </div>
      )}
    </div>
  );
}
