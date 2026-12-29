'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { bnNum } from '@/lib/format';
import { PageLinkEdit } from './PageLink';

// কাস্টমারের ফেসবুক পেজ — সার্চসহ ড্রপডাউন। পেজ বাছলে নিচের অর্ডার তালিকা শুধু ওই পেজের (?fp=)
// pages: [{ id, name, url, total, running }]
export default function CustPages({ pages, current, base, canEdit }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [busy, start] = useTransition();
  const box = useRef(null);
  const jump = useRef(false);

  useEffect(() => {
    if (!open) return;
    const out = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', out);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);

  // নতুন তালিকা এলে অর্ডার ট্যাব খুলে সেখানে নামা (OdTabs hashchange শোনে; router নিজে সেটা পাঠায় না)
  useEffect(() => {
    if (busy || !jump.current) return;
    jump.current = false;
    window.dispatchEvent(new Event('hashchange'));
  }, [busy]);

  if (!pages.length) return <p className="muted" style={{ margin: 0 }}>কোনো পেজ যোগ হয়নি।</p>;

  const sel = pages.find((p) => p.id === current);
  const k = q.trim().toLowerCase();
  const show = k ? pages.filter((p) => p.name.toLowerCase().includes(k)) : pages;
  const pick = (id) => {
    setOpen(false); setQ('');
    const next = id && id !== current ? id : null;
    if (!next && !current) return;
    jump.current = true;
    start(() => router.push(`${base}?${next ? `fp=${encodeURIComponent(next)}&` : ''}tab=orders#orders`, { scroll: false }));
  };

  return (
    <div className={`cpd ${busy ? 'busy' : ''}`} ref={box}>
      <div className="cpd-row">
        <button type="button" className={`cpd-btn ${sel ? 'on' : ''}`} aria-expanded={open} onClick={() => setOpen(!open)}>
          <span>{sel ? `📘 ${sel.name}` : 'সব পেজ'}</span><i aria-hidden="true">{busy ? '…' : '▾'}</i>
        </button>
        {sel && <button type="button" className="cpd-x" aria-label="সব পেজের অর্ডার দেখুন" onClick={() => pick(null)}>✕</button>}
      </div>
      {sel && !open && (
        <div className="cpd-link">
          {sel.url && <a href={sel.url} target="_blank" rel="noopener noreferrer" className="btn sm ghost">ফেসবুক পেজ খুলুন ↗</a>}
          {canEdit && <PageLinkEdit key={sel.id} id={sel.id} url={sel.url} />}
        </div>
      )}
      {open && (
        <div className="cpd-pop">
          {pages.length > 6 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="পেজের নাম খুঁজুন" aria-label="পেজের নাম খুঁজুন" />}
          <div className="cpd-list">
            {!k && <button type="button" className={sel ? '' : 'on'} onClick={() => pick(null)}><span>সব পেজ</span></button>}
            {show.map((p) => (
              <div key={p.id} className="cpd-li">
                <button type="button" className={p.id === current ? 'on' : ''} onClick={() => pick(p.id)}>
                  <span>{p.name}</span>
                  {p.running > 0 && <em className="run">{bnNum(p.running)} রানিং</em>}
                  <em>{bnNum(p.total)}টি</em>
                </button>
                {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`${p.name} পেজ খুলুন`}>↗</a>}
              </div>
            ))}
            {!show.length && <p className="muted">এই নামে কোনো পেজ নেই।</p>}
          </div>
        </div>
      )}
    </div>
  );
}
