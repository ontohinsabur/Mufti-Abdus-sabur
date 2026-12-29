'use client';
import { useActionState, useState } from 'react';
import { savePageUrl } from '@/app/admin/actions';

// ফেসবুক পেজের নাম — লিংক থাকলে চাপলে সরাসরি পেজ খোলে
export default function PageLink({ name, url, className = '' }) {
  if (!url) return <span className={className}>{name}</span>;
  return <a href={url} target="_blank" rel="noopener noreferrer" className={`pgl ${className}`} title="ফেসবুক পেজ খুলুন">{name}<span aria-hidden="true"> ↗</span></a>;
}

// অ্যাডমিন: পেজের লিংক যোগ বা বদল
export function PageLinkEdit({ id, url }) {
  const [open, setOpen] = useState(false);
  const [s, act, busy] = useActionState(savePageUrl, null);
  if (!open || s?.ok) return <button type="button" className="pgl-add" onClick={() => setOpen(true)} disabled={!!s?.ok}>{s?.ok ? '✓ লিংক সেভ হয়েছে' : url ? '✎ লিংক বদলান' : '＋ পেজের লিংক দিন'}</button>;
  return (
    <form action={act} className="pgl-form">
      <input type="hidden" name="id" value={id} />
      <input name="url" defaultValue={url || ''} inputMode="url" placeholder="https://www.facebook.com/..." aria-label="পেজের লিংক" autoFocus />
      <button className="btn sm" disabled={busy}>{busy ? '…' : 'সেভ'}</button>
      <button type="button" className="btn sm ghost" onClick={() => setOpen(false)}>বাতিল</button>
      {s?.err && <div className="alert err">{s.err}</div>}
    </form>
  );
}
