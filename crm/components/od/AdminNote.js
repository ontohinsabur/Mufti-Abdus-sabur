'use client';
import { useActionState, useEffect, useState } from 'react';
import { saveNote } from '@/app/admin/orders/actions';
import OdNote from './Note';

// অ্যাডমিন নোট — অর্ডারের বিবরণ থেকেই যোগ, বদল বা মোছা যায় (এডিট পাতায় যেতে হয় না)
export default function AdminNote({ id, text }) {
  const [open, setOpen] = useState(false);
  const [val, setVal] = useState(text || '');
  const [s, act, busy] = useActionState(saveNote, null);
  useEffect(() => { if (s?.ok) setOpen(false); }, [s]);
  const start = () => { setVal(text || ''); setOpen(true); };
  if (!open) return (
    <div className="odn-e">
      {text ? <><OdNote label="অ্যাডমিন নোট" text={text} tone="admin" /><button type="button" className="odn-ed" onClick={start}>✎ এডিট</button></>
        : <button type="button" className="odn-add" onClick={start}>＋ অ্যাডমিন নোট যোগ করুন</button>}
    </div>
  );
  return (
    <form action={act} className="odn-form">
      <label htmlFor="odn-t">অ্যাডমিন নোট</label>
      <input type="hidden" name="id" value={id} />
      <textarea id="odn-t" name="admin_note" rows={4} value={val} onChange={(e) => setVal(e.target.value)} placeholder="নোট লিখুন" autoFocus />
      <small className="muted">কাস্টমারও এই নোট দেখতে পাবেন।{text ? ' মুছতে চাইলে ঘর ফাঁকা করে সেভ করুন।' : ''}</small>
      {s?.err && <div className="alert err" role="alert">{s.err}</div>}
      <div className="odn-acts"><button type="button" className="btn ghost" onClick={() => setOpen(false)} disabled={busy}>বাতিল</button><button className="btn" disabled={busy || val.trim() === (text || '').trim()}>{busy ? 'সেভ হচ্ছে…' : 'নোট সেভ করুন'}</button></div>
    </form>
  );
}
