'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Icon from './Icon';
import { setBadge } from '@/lib/appBadge';

// বেলে চাপ দিলে নোটিফিকেশন পাতায় না গিয়ে এখানেই ছোট প্যানেল খোলে
// (কম্পিউটারে বেলের নিচে ড্রপডাউন, মোবাইলে নিচ থেকে শিট)।
const TABS = [['all', 'সব'], ['unread', 'অপঠিত'], ['order', 'অর্ডার'], ['pay', 'পেমেন্ট']];
const bn = (n) => Number(n).toLocaleString('bn-BD');

function catOf(kind = '') {
  if (/^(payment|wallet|due)/.test(kind)) return 'pay';
  if (/^(order|ad_|review)/.test(kind)) return 'order';
  return 'other';
}
function iconOf(kind = '') {
  if (kind === 'ad_ending' || kind === 'daily_summary') return ['clock', 'warn'];
  if (kind === 'support') return ['chat', 'violet'];
  if (/^(register|approved|rejected)/.test(kind)) return ['user', 'violet'];
  if (kind === 'notice') return ['mega', 'violet'];
  const c = catOf(kind);
  if (c === 'pay') return ['pay', 'green'];
  if (c === 'order') return ['orders', 'blue'];
  return ['bell', 'blue'];
}
function ago(t) {
  const d = new Date(t), s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'এইমাত্র';
  if (s < 3600) return `${bn(Math.floor(s / 60))} মিনিট আগে`;
  if (s < 86400) return `${bn(Math.floor(s / 3600))} ঘণ্টা আগে`;
  return d.toLocaleString('bn-BD', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}
function groupOf(t) {
  const d = new Date(t), today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = (today - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000;
  return diff <= 0 ? 'আজ' : diff === 1 ? 'গতকাল' : 'আগের';
}

export default function NotifyBell({ userId, unread = 0 }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState('all');
  const [list, setList] = useState(null);
  const [count, setCount] = useState(unread);
  const box = useRef(null);

  useEffect(() => { setCount(unread); }, [unread]);
  useEffect(() => { setBadge(count); }, [count]);

  async function load() {
    if (!userId) return;
    const supabase = createClient();
    const { data } = await supabase.from('notifications').select('id, kind, title, body, url, read_at, created_at')
      .eq('user_id', userId).order('created_at', { ascending: false }).limit(40);
    setList(data || []);
  }
  // খোলা অবস্থায় নতুন নোটিফিকেশন এলে (NotifyLive পাতা রিফ্রেশ করে → unread বদলায়) আবার আনা
  useEffect(() => { if (open) load(); }, [open, unread]); // eslint-disable-line

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    document.body.classList.add('nbp-lock');
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); document.body.classList.remove('nbp-lock'); };
  }, [open]);

  async function readOne(n) {
    setOpen(false);
    if (n.read_at) return;
    setList((l) => l?.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x)));
    setCount((c) => Math.max(0, c - 1));
    await createClient().from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id).is('read_at', null);
    router.refresh();
  }
  async function readAll() {
    const now = new Date().toISOString();
    setList((l) => l?.map((x) => (x.read_at ? x : { ...x, read_at: now })));
    setCount(0);
    await createClient().from('notifications').update({ read_at: now }).eq('user_id', userId).is('read_at', null);
    router.refresh();
  }

  const shown = (list || []).filter((n) => tab === 'all' ? true : tab === 'unread' ? !n.read_at : catOf(n.kind) === tab);
  let last = '';

  return (
    <div className="nbell" ref={box}>
      <button type="button" className={`icon-btn bell ${open ? 'on' : ''}`} aria-label="নোটিফিকেশন" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="bell" />{count > 0 && <span className="count">{count > 99 ? '৯৯+' : bn(count)}</span>}
      </button>
      {open && (
        <>
          <div className="nbp-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
          <section className="nbp" role="dialog" aria-label="নোটিফিকেশন">
            <span className="nbp-grip" aria-hidden="true" />
            <div className="nbp-head">
              <h2>নোটিফিকেশন</h2>
              {count > 0 && <span className="nbp-new">{bn(count)}টি নতুন</span>}
              <span className="ta-space" />
              {count > 0 && <button type="button" className="nbp-link" onClick={readAll}>সব পড়া হয়েছে</button>}
              <Link href="/notifications" className="icon-plain" aria-label="নোটিফিকেশন সেটিংস" title="সেটিংস" onClick={() => setOpen(false)}><Icon name="gear" size={20} /></Link>
            </div>
            <div className="nbp-tabs">
              {TABS.map(([id, label]) => (
                <button key={id} type="button" className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                  {label}{id === 'unread' && count > 0 ? ` ${bn(count)}` : ''}
                </button>
              ))}
            </div>
            <div className="nbp-list">
              {list === null ? <p className="nbp-empty">লোড হচ্ছে…</p>
                : !shown.length ? <p className="nbp-empty">এখানে কোনো নোটিফিকেশন নেই</p>
                : shown.map((n) => {
                  const g = groupOf(n.created_at), head = g !== last; last = g;
                  const [ic, tone] = iconOf(n.kind);
                  return (
                    <div key={n.id}>
                      {head && <div className="nbp-group">{g}</div>}
                      <Link href={n.url || '/notifications/all'} className={`nbp-row ${n.read_at ? '' : 'unread'}`} onClick={() => readOne(n)}>
                        <span className={`nbp-ic ${tone}`}><Icon name={ic} size={19} /></span>
                        <span className="nbp-txt">
                          <b>{n.title}</b>
                          {n.body && <small>{n.body}</small>}
                          <em>{ago(n.created_at)}</em>
                        </span>
                        {!n.read_at && <i className="nbp-dot" aria-label="অপঠিত" />}
                      </Link>
                    </div>
                  );
                })}
            </div>
            <Link href="/notifications/all" className="nbp-all" onClick={() => setOpen(false)}>সব নোটিফিকেশন দেখুন →</Link>
          </section>
        </>
      )}
    </div>
  );
}
