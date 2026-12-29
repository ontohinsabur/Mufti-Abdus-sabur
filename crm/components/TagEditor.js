'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { editTag, saveTags } from '@/app/admin/actions';
import { bnNum } from '@/lib/format';

const MAX = 40;

// কাস্টমারের লেবেল — চাপলেই যোগ/বাদ, সাথে সাথে সেভ। "ট্যাগ এডিট" থেকে সব ট্যাগের নাম বদল বা মুছা
export default function TagEditor({ id, tags = [], all = [], count = {}, canEdit }) {
  const router = useRouter();
  const [list, setList] = useState(tags);
  const [pool, setPool] = useState(all);
  const [txt, setTxt] = useState('');
  const [busy, start] = useTransition();
  const [err, setErr] = useState('');
  const [manage, setManage] = useState(false);
  const [cur, setCur] = useState(null); // { old, name } বা { old, del: true }
  const save = (next) => { setList(next); setErr(''); start(async () => { const r = await saveTags(id, next); if (r?.err) setErr(r.err); }); };
  const toggle = (t) => save(list.includes(t) ? list.filter((x) => x !== t) : [...list, t]);
  const every = [...new Set([...pool, ...list])];
  const opts = every.filter((t) => !list.includes(t));
  const swap = (a, old, name) => [...new Set(a.map((x) => (x === old ? name : x)).filter(Boolean))];
  const apply = (old, name) => {
    setErr('');
    start(async () => {
      const r = await editTag(old, name);
      if (r?.err) { setErr(r.err); return; }
      setList((l) => swap(l, old, name)); setPool((l) => swap(l, old, name)); setCur(null); router.refresh();
    });
  };
  const clean = cur?.name?.trim() || '';
  return (
    <div className="tagbox">
      <div className="tagrow">
        {!list.length && <span className="muted">কোনো ট্যাগ নেই</span>}
        {list.map((t) => <span key={t} className="tag on">{t}{canEdit && !manage && <button type="button" onClick={() => toggle(t)} aria-label={`${t} বাদ দিন`}>✕</button>}</span>)}
        {busy && <span className="muted">সেভ হচ্ছে…</span>}
      </div>
      {canEdit && !manage && <>
        <div className="tagrow">{opts.map((t) => <button key={t} type="button" className="tag add" onClick={() => toggle(t)}>＋ {t}</button>)}</div>
        <form className="tag-new" onSubmit={(e) => { e.preventDefault(); const t = txt.trim().slice(0, MAX); if (t && !list.includes(t)) save([...list, t]); setTxt(''); }}>
          <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="নতুন ট্যাগ লিখুন" maxLength={MAX} /><button className="btn sm" disabled={!txt.trim()}>যোগ</button>
        </form>
      </>}
      {canEdit && <button type="button" className="tag-mg" onClick={() => { setManage(!manage); setCur(null); setErr(''); }}>{manage ? '✓ এডিট শেষ' : '✎ ট্যাগ এডিট'}</button>}
      {canEdit && manage && (
        <div className="tag-list">
          <p className="muted">এখানে নাম বদলালে বা মুছলে সব কাস্টমারের ট্যাগেই বদলাবে।</p>
          {every.map((t) => {
            const n = count[t] || 0;
            if (cur?.old === t && cur.del) return (
              <div key={t} className="tag-li">
                <span>“{t}” মুছবেন?{n > 0 && <small> {bnNum(n)} জন কাস্টমার থেকে উঠে যাবে</small>}</span>
                <button type="button" className="btn sm bad" disabled={busy} onClick={() => apply(t, '')}>মুছুন</button>
                <button type="button" className="btn sm ghost" onClick={() => setCur(null)}>না</button>
              </div>
            );
            if (cur?.old === t) return (
              <form key={t} className="tag-li" onSubmit={(e) => { e.preventDefault(); if (clean && clean !== t) apply(t, clean); else setCur(null); }}>
                <input value={cur.name} onChange={(e) => setCur({ old: t, name: e.target.value })} maxLength={MAX} aria-label="ট্যাগের নতুন নাম" autoFocus />
                <button className="btn sm" disabled={busy || !clean}>সেভ</button>
                <button type="button" className="btn sm ghost" onClick={() => setCur(null)}>বাতিল</button>
                {clean !== t && every.includes(clean) && <small className="tag-merge">এই নামে ট্যাগ আছে, সেভ করলে দুটো এক হয়ে যাবে।</small>}
              </form>
            );
            return (
              <div key={t} className="tag-li">
                <span>{t} <small>{n ? `${bnNum(n)} জন` : 'কেউ নেই'}</small></span>
                <button type="button" className="btn sm ghost" onClick={() => setCur({ old: t, name: t })}>নাম বদল</button>
                <button type="button" className="btn sm ghost t-bad" onClick={() => setCur({ old: t, del: true })}>মুছুন</button>
              </div>
            );
          })}
        </div>
      )}
      {err && <div className="alert err" role="alert">{err}</div>}
    </div>
  );
}
