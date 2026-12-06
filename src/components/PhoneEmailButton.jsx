import React, { useEffect, useRef, useState } from 'react';
import { verifyPhoneEmailUrl } from '../lib/verify.js';

export default function PhoneEmailButton({ clientId, onVerified, onError }) {
  const hostRef = useRef(null);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (!clientId) return undefined;

    window.phoneEmailListener = async (userObj) => {
      const userJsonUrl = userObj && userObj.user_json_url;
      if (!userJsonUrl) {
        onError?.('Phone verification did not return a verification URL.');
        return;
      }
      setVerifying(true);
      try {
        const res = await verifyPhoneEmailUrl(userJsonUrl);
        if (res.ok && res.token && res.phone) {
          onVerified?.({ phone: res.phone, phoneToken: res.token });
        } else {
          onError?.(res.error || 'Could not verify Phone.Email token.');
        }
      } catch (e) {
        onError?.(e.message || 'Network error verifying mobile number.');
      } finally {
        setVerifying(false);
      }
    };

    const el = hostRef.current;
    if (el) {
      el.innerHTML = '';
      const btnDiv = document.createElement('div');
      btnDiv.className = 'pe_signin_button';
      btnDiv.setAttribute('data-client-id', clientId);
      const s = document.createElement('script');
      s.src = 'https://www.phone.email/sign_in_button_v1.js';
      s.async = true;
      btnDiv.appendChild(s);
      el.appendChild(btnDiv);
    }

    return () => {
      try { delete window.phoneEmailListener; } catch (e) { window.phoneEmailListener = undefined; }
    };
  }, [clientId, onVerified, onError]);

  if (!clientId) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, margin: '8px 0' }}>
      <div ref={hostRef} />
      {verifying && <span className="mut sm">Verifying mobile number...</span>}
    </div>
  );
}
