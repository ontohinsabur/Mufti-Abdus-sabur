'use client';
// Google's own "Sign in with Google" button (Google Identity Services).
// The account chooser opens from our own domain, so it shows crm.muftiabdussabur.com
// instead of the Supabase project address. The ID token is then handed to Supabase.
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export const GOOGLE_CLIENT_ID = '347639893803-lcjof3c0555a1t5d1084i5qd3ji7i472.apps.googleusercontent.com';
const GSI_SRC = 'https://accounts.google.com/gsi/client';

function loadGsi() {
  if (window.google?.accounts?.id) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let s = document.querySelector(`script[src="${GSI_SRC}"]`);
    if (!s) { s = document.createElement('script'); s.src = GSI_SRC; s.async = true; document.head.appendChild(s); }
    s.addEventListener('load', () => resolve());
    s.addEventListener('error', () => reject(new Error('gsi')));
    setTimeout(() => (window.google?.accounts?.id ? resolve() : reject(new Error('gsi-timeout'))), 8000);
  });
}

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function GoogleButton({ register, onError, fallback }) {
  const router = useRouter();
  const box = useRef(null);
  const [failed, setFailed] = useState(false);
  const [inApp, setInApp] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    // MAS CRM Android অ্যাপের ভেতরে Google-এর ওয়েব বোতাম কাজ করে না — ফোনের নিজস্ব Google লগইন ব্যবহার হয়
    if (window.MasAndroid?.googleSignIn) { setInApp(true); return () => { alive = false; }; }
    (async () => {
      try {
        await loadGsi();
        if (!alive || !box.current) return;
        const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
        const hashed = await sha256Hex(raw);
        const supabase = createClient();
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: hashed,
          ux_mode: 'popup',
          use_fedcm_for_prompt: true,
          callback: async ({ credential }) => {
            const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: credential, nonce: raw });
            if (error) { onError?.('Google দিয়ে লগইন হয়নি। আবার চেষ্টা করুন বা ইমেইল দিয়ে লগইন করুন।'); return; }
            router.replace('/'); router.refresh();
          },
        });
        const width = Math.min(400, Math.max(200, box.current.offsetWidth || 320));
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard', theme: 'outline', size: 'large', shape: 'rectangular',
          text: register ? 'signup_with' : 'signin_with', logo_alignment: 'center', width, locale: 'bn',
        });
      } catch {
        if (alive) setFailed(true);
      }
    })();
    return () => { alive = false; };
  }, [register]);

  async function nativeGoogle() {
    setBusy(true); onError?.('');
    const raw = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))));
    const hashed = await sha256Hex(raw);
    window.__masGoogle = async (token, err) => {
      if (!token) {
        setBusy(false);
        if (err !== 'cancelled') onError?.('ফোন থেকে Google লগইন হয়নি। ইমেইল-পাসওয়ার্ড দিয়ে লগইন করুন।');
        return;
      }
      const { error } = await createClient().auth.signInWithIdToken({ provider: 'google', token, nonce: raw });
      setBusy(false);
      if (error) { onError?.('Google দিয়ে লগইন হয়নি। আবার চেষ্টা করুন বা ইমেইল দিয়ে লগইন করুন।'); return; }
      router.replace('/'); router.refresh();
    };
    window.MasAndroid.googleSignIn(hashed, GOOGLE_CLIENT_ID);
  }

  if (inApp) {
    return (
      <button type="button" className="btn block ghost au-gbtn" onClick={nativeGoogle} disabled={busy}>
        {busy ? 'অপেক্ষা করুন…' : `Google দিয়ে ${register ? 'রেজিস্ট্রেশন' : 'লগইন'}`}
      </button>
    );
  }

  // If Google's script can't load (blocked network / some in-app browsers), keep the old redirect button.
  if (failed) return fallback;
  return <div ref={box} className="gsi-box" />;
}
