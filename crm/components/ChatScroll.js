'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

// বার্তার এলাকা: খুললে ও নতুন বার্তা এলে নিচে নামে; পাতা খোলা থাকলে কয়েক সেকেন্ড পরপর নতুন বার্তা আনে
export default function ChatScroll({ count, children }) {
  const ref = useRef(null);
  const router = useRouter();
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) router.refresh(); }, 6000);
    return () => clearInterval(t);
  }, [router]);
  return <div className="chat-msgs" ref={ref}>{children}</div>;
}
