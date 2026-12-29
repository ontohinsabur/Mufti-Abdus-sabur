'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setWorkType } from '@/app/admin/actions';
import { bnNum } from '@/lib/format';

const OPTS = [['legal', 'লিগ্যাল', 'লিগ্যাল আইডি দেখবেন'], ['health', 'হেলথ', 'হেলথ আইডি দেখবেন (কবিরাজি)']];

// কাস্টমারের প্রোফাইলে: লিগ্যাল না হেলথ
export function WorkTypeBox({ id, current }) {
  const [v, setV] = useState(current);
  const [saved, setSaved] = useState(current);
  const [msg, setMsg] = useState(null);
  const [busy, start] = useTransition();
  const save = () => start(async () => { const r = await setWorkType(id, v); if (r?.err) setMsg(['err', r.err]); else { setSaved(v); setMsg(['ok', 'কাজের ধরন সেভ হয়েছে।']); } });
  return (
    <div className="wt">
      <p className="muted">কাস্টমার কোন এক্সেস আইডি দেখবেন, এখান থেকে ঠিক করুন।</p>
      <div className="wt-opts" role="group" aria-label="কাজের ধরন">
        {OPTS.map(([k, l, s]) => <button key={k} type="button" className={`wt-o ${k} ${v === k ? 'on' : ''}`} aria-pressed={v === k} onClick={() => { setV(k); setMsg(null); }}><i aria-hidden="true" /><span><b>{l}</b><small>{s}</small></span></button>)}
      </div>
      {v !== saved && <>
        <div className="alert warn">ধরন বদলালে পরের অর্ডারে তাকে নতুন আইডিতে এক্সেস দেওয়ার কথা আবার জিজ্ঞাসা করা হবে। আগের অর্ডার ও হিসাব বদলাবে না।</div>
        <button type="button" className="btn" disabled={busy} onClick={save}>{busy ? 'সেভ হচ্ছে…' : 'পরিবর্তন সেভ করুন'}</button>
      </>}
      {msg && <div className={`alert ${msg[0]}`} role="status">{msg[1]}</div>}
    </div>
  );
}

// সেটিংসে: হেলথ তালিকা — খুঁজে যুক্ত করা, বাদ দেওয়া
export function HealthList({ customers }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(null);
  const [, start] = useTransition();
  const set = (id, t) => { setErr(''); setWait(id); start(async () => { const r = await setWorkType(id, t); setWait(null); if (r?.err) setErr(r.err); else { setQ(''); router.refresh(); } }); };
  const inList = customers.filter((c) => c.work_type === 'health');
  const k = q.trim().toLowerCase().replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
  const found = k ? customers.filter((c) => c.work_type !== 'health' && [c.full_name, c.email, c.phone, c.whatsapp].some((x) => (x || '').toLowerCase().includes(k))).slice(0, 8) : [];
  const row = (c, health) => (
    <div key={c.id} className="wt-row">
      <a href={`/admin/customers/${c.id}`}><b>{c.full_name || c.email}</b><small>{c.phone || c.email}</small></a>
      <button type="button" className={`btn sm ${health ? 'ghost wt-rm' : 'wt-add'}`} disabled={wait === c.id} onClick={() => set(c.id, health ? 'legal' : 'health')}>{wait === c.id ? '…' : health ? 'বাদ দিন' : 'যুক্ত করুন'}</button>
    </div>
  );
  return (
    <div className="card">
      <h2>হেলথ তালিকা ({bnNum(inList.length)} জন)</h2>
      <p className="muted">এই কাস্টমাররা হেলথ আইডি দেখবেন। বাদ দিলে লিগ্যালে ফিরে যাবেন।</p>
      {err && <div className="alert err" role="alert">{err}</div>}
      {inList.length ? inList.map((c) => row(c, true)) : <p className="muted">তালিকায় এখন কেউ নেই। সবাই লিগ্যাল আইডি দেখছেন।</p>}
      <label htmlFor="wtq">কাস্টমার যুক্ত করুন</label>
      <input id="wtq" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="নাম বা মোবাইল নম্বর লিখুন" />
      {k && (found.length ? found.map((c) => row(c, false)) : <p className="muted">এই নামে বা নম্বরে কাউকে পাওয়া যায়নি।</p>)}
    </div>
  );
}
