'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { setBadge } from '@/lib/appBadge';

const MINE = process.env.NEXT_PUBLIC_APP_VERSION;
const GAP = 10 * 60000;

// নতুন সংস্করণ লাইভে এলে বার্তা দেখায়। নিজে থেকে রিলোড করে না, যাতে লেখা হারায় না।
export default function AppLife() {
  const path = usePathname();
  const [fresh, setFresh] = useState(false);
  const last = useRef(0), later = useRef('');

  useEffect(() => { if (path === '/login') setBadge(0); }, [path]); // লগআউটের পর আইকনে সংখ্যা থাকবে না

  useEffect(() => {
    if (!MINE) return;
    last.current = Date.now();
    const check = async () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine || Date.now() - last.current < GAP) return;
      last.current = Date.now();
      try {
        const r = await fetch('/api/version', { cache: 'no-store' });
        const { v } = await r.json();
        if (r.ok && v && v !== MINE && later.current !== v) { later.current = v; setFresh(true); }
      } catch {}
    };
    const t = setInterval(check, 60000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);

  if (!fresh) return null;
  return (
    <div className="upd noprint" role="status">
      <span><b>নতুন সংস্করণ এসেছে</b><small>আপডেট করতে কয়েক সেকেন্ড লাগবে</small></span>
      <button type="button" className="btn sm" onClick={() => location.reload()}>আপডেট করুন</button>
      <button type="button" className="upd-x" onClick={() => setFresh(false)}>পরে</button>
    </div>
  );
}
