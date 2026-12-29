'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

// অ্যাপ খোলা থাকলে উপরে পপ-আপ দেখায়। নিজস্ব কোনো শব্দ নেই: শব্দ করে ডিভাইসের নোটিফিকেশন, ডিভাইসের ডিফল্ট টোনে।
// - ব্রাউজার: পুশ চালু থাকলে sw.js দেখায়; অনুমতি আছে কিন্তু পুশ নেই, তাহলে এখান থেকে দেখানো হয়
// - Android অ্যাপ: সাথে সাথে সিঙ্ক ডাকা হয়, অ্যাপ নিজের নোটিফিকেশন দেখায়
async function deviceNotify(n) {
  try {
    if (window.MasAndroid) { window.MasAndroid.syncNow?.(); return; }
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg || (await reg.pushManager?.getSubscription())) return;
    const wait = n.kind === 'order_wait';
    await reg.showNotification(n.title, {
      body: n.body || '', icon: '/icon-192.png', badge: '/icon-maskable-192.png', tag: wait ? `wait-${n.url || n.id}` : `${n.kind}-${n.id}`,
      renotify: wait, silent: false, data: { url: n.url || '/' }, lang: 'bn',
    });
  } catch {}
}
// পুশে id আসে "order_new-123" হিসেবে, realtime-এ শুধু 123 — একই খবর যেন দুইবার না দেখায়
const keyOf = (id) => String(id).replace(/^[a-z_]+-(\d+)$/, '$1');

export default function NotifyLive({ userId }) {
  const router = useRouter();
  const [toasts, setToasts] = useState([]);
  const seen = useRef(new Set());

  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();
    const show = (n) => {
      const key = n?.id && keyOf(n.id);
      if (!key || seen.current.has(key)) return;
      seen.current.add(key);
      setToasts((t) => [...t.slice(-2), n]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== n.id)), 7000);
      router.refresh();
    };
    const ch = supabase.channel(`notif-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (p) => { show(p.new); deviceNotify(p.new); })
      .subscribe();
    // the service worker tells us about pushes too (covers a dropped realtime connection)
    const onMsg = (e) => { if (e.data?.type === 'push' && e.data.n) show(e.data.n); };
    navigator.serviceWorker?.addEventListener('message', onMsg);
    return () => { supabase.removeChannel(ch); navigator.serviceWorker?.removeEventListener('message', onMsg); };
  }, [userId]); // eslint-disable-line

  if (!toasts.length) return null;
  return (
    <div className="ntoasts" role="status" aria-live="polite">
      {toasts.map((n) => (
        <a key={n.id} href={n.url || '/notifications/all'} className="ntoast" onClick={() => setToasts((t) => t.filter((x) => x.id !== n.id))}>
          <span className="ntoast-ic">🔔</span>
          <span className="ntoast-t"><b>{n.title}</b>{n.body && <small>{n.body}</small>}</span>
          <button type="button" aria-label="বন্ধ" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setToasts((t) => t.filter((x) => x.id !== n.id)); }}>×</button>
        </a>
      ))}
    </div>
  );
}
