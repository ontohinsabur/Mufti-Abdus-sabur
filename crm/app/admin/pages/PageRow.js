'use client';
import { useActionState, useEffect, useState } from 'react';
import Link from 'next/link';
import { savePage } from '@/app/admin/actions';
import { bnNum } from '@/lib/format';

export default function PageRow({ p }) {
  const [open, setOpen] = useState(false);
  const [s, act, busy] = useActionState(savePage, null);
  const [v, setV] = useState({ name: p.name, url: p.url || '' });
  useEffect(() => { if (s?.ok) setOpen(false); }, [s]);
  const edit = () => { setV({ name: p.name, url: p.url || '' }); setOpen(true); };

  if (open) return (
    <form action={act} className="fp-row fp-edit" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <input type="hidden" name="id" value={p.id} />
      <label>পেজের নাম<input name="name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} required maxLength={120} autoFocus /></label>
      <label>পেজের লিংক<input name="url" value={v.url} onChange={(e) => setV({ ...v, url: e.target.value })} inputMode="url" placeholder="https://www.facebook.com/..." /></label>
      <span className="fp-b"><button className="btn" disabled={busy}>{busy ? 'সেভ হচ্ছে…' : 'সেভ'}</button><button type="button" className="btn ghost" onClick={() => setOpen(false)}>বাতিল</button></span>
      {s?.err && !busy && <div className="alert err">{s.err}</div>}
    </form>
  );
  return (
    <div className="fp-row">
      <div className="fp-n"><b>{p.name}</b><Link href={`/admin/customers/${p.customer_id}`}>{p.customer}</Link></div>
      {p.url ? <a className="fp-u" href={p.url} target="_blank" rel="noopener noreferrer" title={p.url}>{p.url.replace(/^https?:\/\/(www\.)?/, '')} ↗</a> : <span className="fp-u none">লিংক নেই</span>}
      <span className="fp-c">{bnNum(p.orders)}টি অর্ডার</span>
      <button type="button" className="btn sm ghost" onClick={edit} aria-label={`${p.name} এডিট`}>{s?.ok ? '✓ সেভ হয়েছে' : '✎ এডিট'}</button>
    </div>
  );
}
