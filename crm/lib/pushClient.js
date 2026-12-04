'use client';
import { saveSubscription, vapidKey } from '@/app/notifications/actions';

const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map((c) => c.charCodeAt(0))); };

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// 'on' | 'off' | 'denied' | 'unsupported'
export async function pushState() {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.register('/sw.js');
  const sub = await reg.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

// অনুমতি চেয়ে এই ডিভাইসে পুশ চালু করে: { ok } | { state: 'denied' } | { err }
export async function enablePush() {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return { state: 'denied' };
    const reg = await navigator.serviceWorker.ready;
    const key = await vapidKey();
    if (!key) return { err: 'নোটিফিকেশন সার্ভার এখনো প্রস্তুত নয়, একটু পরে চেষ্টা করুন।' };
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }));
    const r = await saveSubscription(JSON.parse(JSON.stringify(sub)), navigator.userAgent);
    if (r?.err) return { err: 'সংরক্ষণ করা যায়নি: ' + r.err };
    return { ok: true };
  } catch (e) { return { err: 'চালু করা যায়নি: ' + e.message }; }
}
