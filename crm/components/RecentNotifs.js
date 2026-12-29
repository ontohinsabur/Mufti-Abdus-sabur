'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { iconOf } from '@/lib/notifyIcon';
import Icon from './Icon';

// হোম পাতার "সাম্প্রতিক নোটিফিকেশন" — চাপলে পড়া হয়ে সংশ্লিষ্ট পাতায় যায়। list: [{ id, kind, title, body, url, read_at, when }]
export default function RecentNotifs({ list }) {
  const router = useRouter();
  const [done, setDone] = useState(() => new Set());
  const read = (n) => {
    if (n.read_at || done.has(n.id)) return;
    setDone((s) => new Set(s).add(n.id));
    createClient().from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id).then(() => router.refresh()); // বেলের সংখ্যাও কমে
  };
  return (
    <div className="dh-card">
      {list.map((n) => {
        const [ic, tone] = iconOf(n.kind);
        const fresh = !n.read_at && !done.has(n.id);
        return (
          <Link key={n.id} href={n.url || '/notifications/all'} className={`dh-row dh-nt ${fresh ? 'fresh' : ''}`} onClick={() => read(n)}>
            <span className={`nbp-ic ${tone}`}><Icon name={ic} size={19} /></span>
            <span className="dh-row-t"><b>{n.title}</b>{n.body && <small>{n.body}</small>}</span>
            <span className="dh-when"><small>{n.when}</small>{fresh && <i className="dot" role="img" aria-label="অপঠিত" />}</span>
          </Link>
        );
      })}
    </div>
  );
}
