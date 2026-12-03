'use client';
import { useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';

// পাতা খোলা থাকলে প্রতি মিনিটে "অনলাইন আছি" জানায় — চ্যাটে সবুজ বাতি দেখানোর জন্য
export default function Presence({ userId }) {
  useEffect(() => {
    if (!userId) return;
    const sb = createClient();
    const ping = () => { if (document.visibilityState === 'visible') sb.rpc('touch_presence').then(() => {}, () => {}); };
    ping();
    const t = setInterval(ping, 60000);
    document.addEventListener('visibilitychange', ping);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', ping); };
  }, [userId]);
  return null;
}
