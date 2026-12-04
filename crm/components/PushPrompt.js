'use client';
import { useEffect, useState } from 'react';
import { pushState, enablePush } from '@/lib/pushClient';

const KEY = 'mas_push_prompt';
const SNOOZE = { off: 2 * 86400000, denied: 7 * 86400000 }; // "পরে" চাপলে আবার কখন দেখাবে

// নোটিফিকেশন চালু না থাকলে পাতা খুললেই সুন্দর একটা পপআপ — এক চাপে চালু
export default function PushPrompt({ admin }) {
  const [state, setState] = useState(null); // null | off | denied | done
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      try {
        if (window.MasAndroid) return; // অ্যাপে নিজস্ব নোটিফিকেশন আছে
        const s = await pushState();
        if (!alive || (s !== 'off' && s !== 'denied')) return;
        let last = 0; try { last = Number(localStorage.getItem(KEY + '_' + s) || 0); } catch {}
        if (Date.now() - last < SNOOZE[s]) return;
        setState(s);
      } catch {}
    }, 2500);
    return () => { alive = false; clearTimeout(t); };
  }, []);

  if (!state) return null;
  const later = () => { try { localStorage.setItem(KEY + '_' + state, String(Date.now())); } catch {} setState(null); };

  async function on() {
    setBusy(true); setErr('');
    const r = await enablePush();
    setBusy(false);
    if (r.ok) { setState('done'); setTimeout(() => setState(null), 1800); }
    else if (r.state === 'denied') setState('denied');
    else setErr(r.err);
  }

  return (
    <div className="pp-scrim" onClick={later}>
      <div className="pp-card" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="pp-bell">{state === 'done' ? '✓' : '🔔'}</div>
        {state === 'done' && <><h3>নোটিফিকেশন চালু হয়েছে</h3><p>এখন থেকে নতুন বার্তা ও আপডেট সাথে সাথে ফোনে পাবেন।</p></>}
        {state === 'off' && (<>
          <h3>নোটিফিকেশন চালু করুন</h3>
          <p>{admin ? 'নতুন অর্ডার, পেমেন্ট আর কাস্টমারের মেসেজ এলে সাথে সাথে ফোনে জানুন — একটাও মিস হবে না।'
            : 'অর্ডারের অগ্রগতি, পেমেন্ট যাচাই আর সাপোর্টের উত্তর এলে সাথে সাথে ফোনে জানুন।'}</p>
          <ul className="pp-points">
            <li>💬 নতুন মেসেজ</li><li>{admin ? '🛒 নতুন অর্ডার' : '📦 অর্ডারের আপডেট'}</li><li>💳 পেমেন্ট</li>
          </ul>
          {err && <div className="alert err">{err}</div>}
          <button className="btn block" onClick={on} disabled={busy}>{busy ? 'অপেক্ষা করুন…' : 'চালু করুন'}</button>
          <button className="pp-later" onClick={later}>পরে</button>
        </>)}
        {state === 'denied' && (<>
          <h3>নোটিফিকেশন বন্ধ করা আছে</h3>
          <p>ব্রাউজারে এই সাইটের নোটিফিকেশন আটকানো আছে। চালু করতে:</p>
          <ol className="pp-steps">
            <li>ঠিকানার পাশের 🔒 (বা ⋮ → Site settings) চাপুন</li>
            <li><b>Notifications</b> → <b>Allow</b> করুন</li>
            <li>পাতাটা আবার খুলুন</li>
          </ol>
          <button className="btn block" onClick={later}>ঠিক আছে</button>
        </>)}
      </div>
    </div>
  );
}
