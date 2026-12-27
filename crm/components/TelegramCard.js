'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { telegramLink, telegramUnlink } from '@/app/profile/actions';

// কাস্টমারের Telegram নোটিফিকেশন যুক্ত/বন্ধ করা
export default function TelegramCard({ status }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  // Telegram থেকে ফিরে এলে অবস্থা নিজে থেকে হালনাগাদ
  useEffect(() => {
    if (!url) return;
    const back = () => { if (!document.hidden) router.refresh(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [url, router]);
  async function connect() {
    setBusy(true); setErr('');
    const r = await telegramLink();
    setBusy(false);
    if (r?.err) return setErr(r.err);
    setUrl(r.url);
    window.location.href = r.url;
  }
  async function stop() {
    setBusy(true); setErr(''); setUrl('');
    const r = await telegramUnlink();
    setBusy(false);
    if (r?.err) return setErr(r.err);
    router.refresh();
  }
  if (!status?.ready && !status?.linked) return null;
  return (
    <section className="card" id="telegram">
      <h2>✈️ Telegram নোটিফিকেশন</h2>
      {err && <div className="alert err">{err}</div>}
      {status.linked ? <>
        <p>✓ যুক্ত আছে{status.name ? `: ${status.name}` : ''}। আপনার অর্ডার ও পেমেন্টের খবর Telegram-এ যাচ্ছে।</p>
        <button type="button" className="btn sm ghost" onClick={stop} disabled={busy}>বন্ধ করুন</button>
      </> : <>
        <p className="muted">নতুন অর্ডার, অর্ডারের অবস্থা আর পেমেন্ট যাচাইয়ের খবর সরাসরি Telegram-এ পান। Telegram খুললে <b>Start</b> চাপুন।</p>
        <button type="button" className="btn" onClick={connect} disabled={busy}>{busy ? 'অপেক্ষা করুন…' : 'Telegram-এ নোটিফিকেশন নিন'}</button>
        {url && <p className="muted" style={{ marginTop: 10 }}>Telegram না খুললে <a href={url} target="_blank" rel="noopener noreferrer">এখানে চাপুন</a>। লিংকটি ১৫ মিনিট কাজ করবে, কাউকে দেবেন না।</p>}
      </>}
    </section>
  );
}
