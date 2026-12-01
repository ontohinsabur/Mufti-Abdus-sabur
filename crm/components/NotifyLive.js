'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

// Live notifications while the app is open: a loud bell "টুং" + a pop-up at the top of the screen.
// Phones only allow sound after the user has touched the page once, so the sound is "unlocked" on taps.
let ctx, bell, unlocked = false;
function getBell() {
  if (!bell && typeof Audio !== 'undefined') { bell = new Audio('/ting.wav'); bell.preload = 'auto'; bell.volume = 1; }
  return bell;
}
function unlockAudio() {
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
  if (unlocked) return;
  const b = getBell(); if (!b) return;
  b.muted = true;
  b.play().then(() => { b.pause(); b.currentTime = 0; b.muted = false; unlocked = true; }).catch(() => { b.muted = false; });
}
function synthTing() {
  if (!ctx) return;
  const t = ctx.currentTime;
  const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
  [[1046.5, 1, 1.1], [2093, .55, .8], [2888, .35, .6], [4259, .18, .4]].forEach(([f, a, len]) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(comp); o.start(t); o.stop(t + len + 0.05);
  });
}
export function ting() {
  try {
    unlockAudio();
    const b = getBell();
    if (b) {
      b.muted = false; b.volume = 1; b.currentTime = 0;
      b.play().catch(() => { try { synthTing(); } catch {} });
    } else synthTing();
  } catch {}
  try { navigator.vibrate?.([180, 80, 180]); } catch {}
}

export default function NotifyLive({ userId }) {
  const router = useRouter();
  const [toasts, setToasts] = useState([]);
  const seen = useRef(new Set());

  useEffect(() => {
    getBell();
    const u = () => unlockAudio();
    const vis = () => { if (document.visibilityState === 'visible') try { ctx?.resume(); } catch {} };
    window.addEventListener('pointerdown', u);
    window.addEventListener('keydown', u);
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('pointerdown', u); window.removeEventListener('keydown', u); document.removeEventListener('visibilitychange', vis); };
  }, []);

  useEffect(() => {
    if (!userId) return;
    const supabase = createClient();
    const show = (n) => {
      if (!n?.id || seen.current.has(n.id)) return;
      seen.current.add(n.id);
      ting();
      setToasts((t) => [...t.slice(-2), n]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== n.id)), 7000);
      router.refresh();
    };
    const ch = supabase.channel(`notif-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` }, (p) => show(p.new))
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
        <a key={n.id} href={n.url || '/notifications'} className="ntoast" onClick={() => setToasts((t) => t.filter((x) => x.id !== n.id))}>
          <span className="ntoast-ic">🔔</span>
          <span className="ntoast-t"><b>{n.title}</b>{n.body && <small>{n.body}</small>}</span>
          <button type="button" aria-label="বন্ধ" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setToasts((t) => t.filter((x) => x.id !== n.id)); }}>×</button>
        </a>
      ))}
    </div>
  );
}
