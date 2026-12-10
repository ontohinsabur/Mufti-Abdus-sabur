'use client';
import { useEffect, useState } from 'react';
import { sendTest } from '@/app/notifications/actions';
import { ting } from '@/components/NotifyLive';
import { enablePush } from '@/lib/pushClient';

// ওয়েবসাইটে (কম্পিউটার ও মোবাইল) নোটিফিকেশন বার, পপ-আপ আর "টুং" শব্দ ঠিক আছে কিনা — যাচাই ও ধাপ
export default function SoundGuide() {
  const [env, setEnv] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    (async () => {
      if (window.MasAndroid) return setEnv({ app: true });
      const ua = navigator.userAgent;
      const os = /Android/i.test(ua) ? 'android' : /iPhone|iPad/i.test(ua) ? 'ios' : /Windows/i.test(ua) ? 'windows' : /Mac OS/i.test(ua) ? 'mac' : 'other';
      let perm = 'Notification' in window ? Notification.permission : 'unsupported', sub = false;
      try { const reg = await navigator.serviceWorker.register('/sw.js'); await reg.update(); sub = !!(await reg.pushManager.getSubscription()); } catch {}
      setEnv({ os, perm, sub, pwa: matchMedia('(display-mode: standalone)').matches });
    })();
  }, []);
  if (!env || env.app) return null;
  const ok = env.perm === 'granted' && env.sub;
  async function test(delay) {
    setBusy(true); setMsg(delay ? `${delay} সেকেন্ডের মধ্যে ফোন লক করুন বা অন্য অ্যাপে যান — পপ-আপ আর শব্দ আসে কিনা দেখুন।` : '');
    const r = await sendTest(delay); setBusy(false);
    if (!delay) setMsg(r.err || r.ok);
  }
  async function on() { const r = await enablePush(); if (r.ok) setEnv({ ...env, perm: 'granted', sub: true }); else setMsg(r.err || 'ব্রাউজারে নোটিফিকেশন Allow করুন।'); }
  return (
    <div className="card sg">
      <h2>🔔 নোটিফিকেশন ও টুং শব্দ</h2>
      <div className="sg-st">
        <span className={env.perm === 'granted' ? 'ok' : 'bad'}>{env.perm === 'granted' ? '✓' : '✕'} ব্রাউজারের অনুমতি</span>
        <span className={env.sub ? 'ok' : 'bad'}>{env.sub ? '✓' : '✕'} এই ডিভাইসে পুশ চালু</span>
      </div>
      {!ok && env.perm !== 'denied' && <button className="btn" onClick={on}>নোটিফিকেশন চালু করুন</button>}
      {env.perm === 'denied' && <div className="alert warn">ব্রাউজারে এই সাইটের নোটিফিকেশন বন্ধ (Block) করা। ঠিকানার পাশের 🔒 আইকনে চাপ দিয়ে Notifications → Allow করুন, তারপর পাতাটা আবার খুলুন।</div>}

      <div className="sg-btns">
        <button type="button" className="btn ghost" onClick={() => ting()}>🔊 টুং শুনুন</button>
        <button type="button" className="btn ghost" disabled={busy || !ok} onClick={() => test(0)}>📨 টেস্ট নোটিফিকেশন</button>
        <button type="button" className="btn ghost" disabled={busy || !ok} onClick={() => test(8)}>⏱ ৮ সেকেন্ড পরে টেস্ট</button>
      </div>
      {msg && <div className="alert ok">{msg}</div>}

      <details className="sg-how" open={env.os === 'android'}>
        <summary>📱 Android মোবাইলে (Chrome) — পপ-আপ ও টুং শব্দ</summary>
        <ol>
          <li>নিচের বোতাম চেপে <b>টুং শব্দের ফাইল</b> ফোনে নামিয়ে নিন। <a href="/mas-ting.mp3" download="MAS-Ting.mp3" className="sg-dl">⬇ টুং শব্দ ডাউনলোড</a></li>
          <li>ফোনের <b>Settings → Apps → Chrome → Notifications</b>{env.pwa ? ' (অথবা হোম স্ক্রিনের MAS CRM অ্যাপ → Notifications)' : ''}-এ যান।</li>
          <li>তালিকায় <b>crm.muftiabdussabur.com</b> খুঁজে চাপ দিন।</li>
          <li><b>Pop on screen / Show as pop-up</b> চালু করুন — এতে স্ক্রিনের উপরে পপ-আপ আসবে।</li>
          <li><b>Sound</b>-এ চাপ দিয়ে নামানো <b>MAS-Ting</b> বেছে নিন (না দেখালে “+” বা “Add” থেকে Downloads-এর ফাইলটি দিন)।</li>
          <li><b>Lock screen</b>-এ দেখানো চালু রাখুন, আর ফোন <b>Silent/DND</b>-এ থাকলে শব্দ হবে না।</li>
          <li>Settings → Apps → Chrome → Battery → <b>Unrestricted</b> করুন, যাতে Chrome বন্ধ থাকলেও নোটিফিকেশন আসে।</li>
        </ol>
      </details>
      <details className="sg-how" open={env.os === 'windows' || env.os === 'mac'}>
        <summary>💻 কম্পিউটারে — নোটিফিকেশন বার, পপ-আপ ও শব্দ</summary>
        <ol>
          <li><b>Windows:</b> Settings → System → Notifications → চালু করুন; নিচে <b>Google Chrome</b> (বা Edge) চালু, <b>Show notification banners</b> আর <b>Play a sound</b> টিক দিন।</li>
          <li><b>Do not disturb / Focus</b> বন্ধ রাখুন।</li>
          <li><b>Mac:</b> System Settings → Notifications → Google Chrome → Allow, Style: <b>Alerts</b>, Play sound চালু।</li>
          <li>CRM-এর একটা ট্যাব খোলা রাখলে (ছোট করে রাখলেও) প্রতিটা নোটিফিকেশনে আমাদের নিজস্ব <b>টুং</b> বাজবে। পুরো ব্রাউজার বন্ধ থাকলে কম্পিউটারের সাধারণ নোটিফিকেশন শব্দ হবে।</li>
          <li>প্রথমবার পাতায় যেকোনো জায়গায় একবার ক্লিক করুন — ব্রাউজার এর পরেই শব্দ বাজাতে দেয়।</li>
        </ol>
      </details>
      {env.os === 'ios' && <div className="alert warn">iPhone-এ Safari → Share → “Add to Home Screen” দিয়ে ইনস্টল করে সেখান থেকে নোটিফিকেশন চালু করুন। শব্দ iPhone-এর নিজস্ব নোটিফিকেশন টোন হবে।</div>}
    </div>
  );
}
