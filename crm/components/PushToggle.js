'use client';
import { useEffect, useState } from 'react';
import { removeSubscription, sendTest } from '@/app/notifications/actions';
import { enablePush } from '@/lib/pushClient';


export default function PushToggle() {
  const [state, setState] = useState('loading'); // loading | unsupported | denied | off | on
  const [msg, setMsg] = useState('');
  useEffect(() => {
    (async () => {
      if (window.MasAndroid) return setState('app'); // অ্যাপে নিজস্ব নোটিফিকেশন
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setState(/iPhone|iPad/.test(navigator.userAgent) ? 'ios' : 'unsupported');
      const reg = await navigator.serviceWorker.register('/sw.js');
      const sub = await reg.pushManager.getSubscription();
      setState(Notification.permission === 'denied' ? 'denied' : sub ? 'on' : 'off');
    })().catch(() => setState('unsupported'));
  }, []);
  async function enable() {
    setMsg('');
    const r = await enablePush();
    if (r.ok) setState('on'); else if (r.state === 'denied') setState('denied'); else setMsg(r.err);
  }
  async function disable() {
    const reg = await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription();
    if (sub) { await removeSubscription(sub.endpoint); await sub.unsubscribe(); }
    setState('off');
  }
  async function test() { const r = await sendTest(); setMsg(r.err || r.ok); }
  // চালু থাকলে (বা অ্যাপে) এই কার্ড দেখানোর দরকার নেই
  if (state === 'on' || state === 'app' || state === 'loading') return null;
  return (
    <div className="card">
      <h2>🔔 মোবাইলে নোটিফিকেশন</h2>
      {state === 'off' && <><p className="muted">অর্ডার, পেমেন্ট আর উত্তর এলে সাথে সাথে ফোনে জানতে চালু করুন।</p><button className="btn" onClick={enable}>নোটিফিকেশন চালু করুন</button></>}
      {state === 'denied' && <p className="muted">ব্রাউজারে নোটিফিকেশন বন্ধ করা আছে। ব্রাউজারের সাইট সেটিং থেকে Notifications "Allow" করে পেজটা আবার খুলুন।</p>}
      {state === 'ios' && <p className="muted">iPhone-এ নোটিফিকেশন পেতে Safari-তে Share → "Add to Home Screen" দিয়ে অ্যাপটি ইনস্টল করুন, তারপর অ্যাপ থেকে এখানে চালু করুন।</p>}
      {state === 'unsupported' && <p className="muted">এই ব্রাউজারে পুশ নোটিফিকেশন চলে না। Chrome ব্যবহার করুন।</p>}
      {msg && <div className="alert warn" style={{ marginTop: 10 }}>{msg}</div>}
    </div>
  );
}
