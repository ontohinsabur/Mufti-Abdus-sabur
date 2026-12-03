'use client';
import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { pairDevice, deleteAllSms } from './actions';
import { APP_APK_URL } from '@/lib/config';

// Android অ্যাপের ভেতরে থাকলে window.MasAndroid পাওয়া যায়
function useApp() {
  const [app, setApp] = useState(null);
  useEffect(() => {
    const read = () => {
      const a = window.MasAndroid;
      if (!a) { setApp(false); return; }
      try { setApp(JSON.parse(a.status())); } catch { setApp({}); }
    };
    read();
    window.addEventListener('focus', read);
    const t = setInterval(read, 5000);
    return () => { window.removeEventListener('focus', read); clearInterval(t); };
  }, []);
  return app;
}

const n = (x) => Number(x || 0).toLocaleString('bn-BD');

export function PhonePanel() {
  const router = useRouter();
  const app = useApp();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  if (app === null) return null;
  if (app === false) {
    return (
      <div className="card">
        <h2>📱 SMS অ্যাপ</h2>
        <p className="muted">যে ফোনে বিকাশ/নগদ/রকেট/উপায়-এর SMS আসে, সেখানে <b>MAS CRM</b> অ্যাপ ইনস্টল করুন। অ্যাপের ভেতরে এই CRM-ই চলে, সঙ্গে নতুন SMS নিজে থেকেই এখানে চলে আসে।</p>
        <ol className="muted" style={{ paddingLeft: 18, lineHeight: 1.9 }}>
          <li>নিচের বোতাম থেকে APK ডাউনলোড করে ইনস্টল করুন (প্রয়োজনে “Install unknown apps” অনুমতি দিন)।</li>
          <li>অ্যাপে অ্যাডমিন হিসেবে লগইন করে এই পাতায় আসুন।</li>
          <li>“এই ফোন যুক্ত করুন” চাপুন আর SMS অনুমতি দিন।</li>
        </ol>
        <a className="btn" href={APP_APK_URL}>⬇ অ্যাপ ডাউনলোড (APK)</a>
      </div>
    );
  }

  async function pair() {
    setErr(''); setOk(''); setBusy(true);
    try {
      const r = await pairDevice(app.device || 'Android');
      if (r?.err || !r?.key) throw new Error(r?.err || 'যুক্ত করা যায়নি।');
      window.MasAndroid.pair(r.key);
      setOk('ফোন যুক্ত হয়েছে। এখন SMS অনুমতি দিন।');
      router.refresh();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <div className="card">
      <h2>📱 এই ফোন</h2>
      {err && <div className="alert err">{err}</div>}
      {ok && <div className="alert ok">{ok}</div>}
      <div className="sms-phone">
        <div><small>CRM-এ যুক্ত</small><b className={app.paired ? 't-ok' : 't-bad'}>{app.paired ? '✓ হ্যাঁ' : '✗ না'}</b></div>
        <div><small>SMS অনুমতি</small><b className={app.permission ? 't-ok' : 't-bad'}>{app.permission ? '✓ দেওয়া আছে' : '✗ দেওয়া নেই'}</b></div>
        <div><small>পাঠানো বাকি</small><b>{n(app.pending)}</b></div>
        <div><small>শেষ সিঙ্ক</small><b style={{ fontSize: '.95rem' }}>{app.lastSync || '—'}</b></div>
      </div>
      <div className="copy" style={{ marginTop: 12, flexWrap: 'wrap' }}>
        {!app.paired && <button className="btn" disabled={busy} onClick={pair}>{busy ? 'অপেক্ষা করুন…' : '🔗 এই ফোন যুক্ত করুন'}</button>}
        {app.paired && !app.permission && <button className="btn" onClick={() => window.MasAndroid.requestSmsPermission()}>SMS অনুমতি দিন</button>}
        {app.paired && <button className="btn ghost" onClick={() => { window.MasAndroid.syncNow(); setOk('সিঙ্ক শুরু হয়েছে।'); setTimeout(() => router.refresh(), 4000); }}>⟳ এখনই সিঙ্ক</button>}
        <button className="btn ghost" onClick={() => window.MasAndroid.openSmsSettings()}>⚙ ফোনের SMS সেটিংস</button>
        {app.paired && <button className="btn ghost" disabled={busy} onClick={pair}>আবার যুক্ত করুন</button>}
      </div>
    </div>
  );
}

export function DeleteAll() {
  const [s, act, busy] = useActionState(deleteAllSms, null);
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className="btn sm bad" onClick={() => setOpen(true)}>সব SMS লেনদেন মুছুন</button>;
  return (
    <form action={act}>
      {s?.err && <div className="alert err">{s.err}</div>}
      {s?.ok && <div className="alert ok">{s.ok}</div>}
      <p className="muted">এটি ফেরত আনা যাবে না। শুধু SMS থেকে আসা তালিকা মুছবে, পেমেন্ট বা অর্ডারে কোনো পরিবর্তন হবে না।</p>
      <div className="copy"><input name="confirm" placeholder='নিশ্চিত করতে লিখুন: মুছুন' /><button className="btn sm bad" disabled={busy}>মুছে ফেলুন</button></div>
    </form>
  );
}
