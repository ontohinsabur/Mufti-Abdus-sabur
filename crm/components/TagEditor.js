'use client';
import { useState, useTransition } from 'react';
import { saveTags } from '@/app/admin/actions';

const SUGGEST = ['VIP', 'নিয়মিত', 'নতুন', 'বকেয়াপ্রবণ', 'বড় বাজেট', 'এজেন্সি'];

// কাস্টমারের লেবেল — চাপলেই যোগ/বাদ, সাথে সাথে সেভ
export default function TagEditor({ id, tags = [], all = [], canEdit }) {
  const [list, setList] = useState(tags);
  const [txt, setTxt] = useState('');
  const [busy, start] = useTransition();
  const [err, setErr] = useState('');
  const save = (next) => { setList(next); setErr(''); start(async () => { const r = await saveTags(id, next); if (r?.err) setErr(r.err); }); };
  const toggle = (t) => save(list.includes(t) ? list.filter((x) => x !== t) : [...list, t]);
  const opts = [...new Set([...SUGGEST, ...all])].filter((t) => !list.includes(t));
  return (
    <div className="tagbox">
      <div className="tagrow">
        {!list.length && <span className="muted">কোনো ট্যাগ নেই</span>}
        {list.map((t) => <span key={t} className="tag on">{t}{canEdit && <button type="button" onClick={() => toggle(t)} aria-label="বাদ দিন">✕</button>}</span>)}
        {busy && <span className="muted">সেভ হচ্ছে…</span>}
      </div>
      {canEdit && <>
        <div className="tagrow">{opts.map((t) => <button key={t} type="button" className="tag add" onClick={() => toggle(t)}>＋ {t}</button>)}</div>
        <form className="tag-new" onSubmit={(e) => { e.preventDefault(); const t = txt.trim().slice(0, 24); if (t && !list.includes(t)) save([...list, t]); setTxt(''); }}>
          <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="নতুন ট্যাগ লিখুন" /><button className="btn sm" disabled={!txt.trim()}>যোগ</button>
        </form>
      </>}
      {err && <div className="alert err">{err}</div>}
    </div>
  );
}
