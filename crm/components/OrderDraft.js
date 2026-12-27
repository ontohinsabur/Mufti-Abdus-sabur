'use client';
// অর্ডার ফর্মের খসড়া: এই ফোনেই থাকে (localStorage), প্রতিটা ইউজারের আলাদা, ৩ দিন পর বাতিল।
// পেমেন্টের তথ্য (নম্বর, TrxID) কখনো রাখা হয় না।
import { useEffect, useRef, useState } from 'react';

const PRE = 'mas_order_draft:';
const TTL = 3 * 86400000;
const read = (k) => { try { const d = JSON.parse(localStorage.getItem(k) || 'null'); return d && d.v && Date.now() - d.at < TTL ? d : null; } catch { return null; } };
const write = (k, v, sent) => { try { localStorage.setItem(k, JSON.stringify({ v, sent: !!sent, at: Date.now() })); } catch {} };
const drop = (k) => { try { localStorage.removeItem(k); } catch {} };

// values: রাখার তথ্য; watch: এগুলোর কোনোটা বদলালে তবেই খসড়া হয়; offer: আগের খসড়া দেখাবে কিনা
export function useOrderDraft({ user, values, watch, offer, failed, onRestore }) {
  const key = PRE + user;
  const [old, setOld] = useState(null);
  const base = useRef(null);
  const latest = useRef(values); latest.current = values;
  const dirty = useRef(false);
  const sig = JSON.stringify(values), w = JSON.stringify(watch);

  useEffect(() => { if (offer) setOld(read(key)); }, []); // eslint-disable-line
  useEffect(() => {
    if (base.current === null) { base.current = w; return; }
    if (!dirty.current && w === base.current) return;
    dirty.current = true;
    setOld(null);
    write(key, latest.current);
  }, [sig, w, key]);
  // সার্ভার অর্ডার নেয়নি: খসড়া আবার সাধারণ অবস্থায়
  useEffect(() => { if (failed) write(key, latest.current); }, [failed, key]);

  return {
    old,
    restore: () => { onRestore(old.v); setOld(null); },
    discard: () => { drop(key); setOld(null); },
    clear: () => drop(key),
    markSent: () => write(key, latest.current, true),
  };
}

export function DraftBar({ draft, ordersHref }) {
  const { old } = draft;
  if (!old) return null;
  const v = old.v;
  const line = [v.svcName, Number(v.budget) > 0 && `$${v.budget}`, Number(v.days) > 0 && `${v.days} দিন`, v.pageName].filter(Boolean).join(' · ');
  return (
    <div className={`alert ${old.sent ? 'warn' : 'info'} od-bar`} role="status">
      <b>{old.sent ? 'আগের অর্ডারটি পাঠানোর পর নিশ্চিত হওয়া যায়নি' : 'আপনার অসম্পূর্ণ অর্ডার আছে'}</b>
      {line && <small>{line}</small>}
      {old.sent && <small>অর্ডারটি হয়তো জমা হয়ে গেছে। আবার দেওয়ার আগে <a href={ordersHref}>অর্ডার তালিকা</a> দেখে নিন।</small>}
      <div className="od-bar-b">
        <button type="button" className="btn sm" onClick={draft.restore}>ফিরিয়ে আনুন</button>
        <button type="button" className="btn sm ghost" onClick={draft.discard}>মুছে ফেলুন</button>
      </div>
    </div>
  );
}

// অর্ডার সফল হওয়ার পাতায় বসে: পাঠানো খসড়া মুছে দেয়
export function ClearSentDraft() {
  useEffect(() => {
    try { Object.keys(localStorage).filter((k) => k.startsWith(PRE)).forEach((k) => { if (JSON.parse(localStorage.getItem(k) || 'null')?.sent) localStorage.removeItem(k); }); } catch {}
  }, []);
  return null;
}
