'use client';
import { useState } from 'react';
import Link from 'next/link';
import { bnNum, bnDate, STATUS } from '@/lib/format';
import { methodName } from '@/lib/methods';

// লেনদেনের খাতা, প্রতিটা লাইনে "কোন বাবদ" সহ (অ্যাডমিন ও কাস্টমার দুই জায়গায়)
const tk = (n) => '৳' + bnNum(n);
const FILTERS = [['all', 'সব'], ['order', 'বিল'], ['pay', 'পেমেন্ট'], ['wallet', 'ব্যালেন্স'], ['cancel', 'বাতিল']];
const match = (f, r) => f === 'all' || r.kind === f || (f === 'pay' && r.kind === 'waiting') || (f === 'cancel' && r.kind === 'rejected');

function For({ list = [] }) {
  if (!list.length) return null;
  const top = list.slice(0, 5), more = list.length - top.length;
  return <span className="le-for">বাবদ: {top.map((a, i) => <span key={a.id}>{i ? ', ' : ''}#{a.no} {a.page}{list.length > 1 ? ` (${tk(a.amount)})` : ''}{a.cancelled ? ' (বাতিল)' : ''}</span>)}{more > 0 ? ` ও আরও ${bnNum(more)}টি অর্ডার` : ''}</span>;
}

function describe(r) {
  switch (r.kind) {
    case 'order': {
      const usd = Number(r.spent ?? r.usd);
      return { dot: 'bill', title: `${r.ref} · বিল`, amt: '+' + tk(r.debit), chip: [STATUS[r.status]?.label, r.status === 'pending' ? 'warn' : 'muted'],
        lines: [`বাবদ: ${r.page || r.service}${usd > 0 && Number(r.rate) > 0 ? ` · ${r.spent != null ? 'খরচ ' : ''}$${usd} × ${tk(r.rate)}` : ''}`, r.held > 0.009 && `হিসাব মেলানো বাকি ${tk(r.held)}`] };
    }
    case 'pay': return { dot: 'pay', title: r.method === 'wallet' ? 'ব্যালেন্স থেকে পরিশোধ' : `${methodName(r.method)} পেমেন্ট`, amt: '−' + tk(r.credit), tone: 'ok',
      lines: [<For key="f" list={r.for} />, `${r.ref}${r.trx ? ` · TrxID ${r.trx}` : ''}`, r.toWallet > 0.009 && `মোট দিয়েছেন ${tk(r.sent)}, এর মধ্যে ${tk(r.toWallet)} ব্যালেন্সে গেছে`] };
    case 'waiting': return { dot: 'wait', title: `${methodName(r.method)} পেমেন্ট`, amt: tk(r.amount), chip: ['যাচাই চলছে', 'warn'], lines: [<For key="f" list={r.for} />, `${r.ref}${r.trx ? ` · TrxID ${r.trx}` : ''}`] };
    case 'rejected': return { dot: 'off', title: `${methodName(r.method)} পেমেন্ট গ্রহণ হয়নি`, amt: tk(r.amount), strike: true, chip: ['বাতিল', 'bad'], lines: [<For key="f" list={r.for} />, r.note && `কারণ: ${r.note}`, `${r.ref}${r.trx ? ` · TrxID ${r.trx}` : ''}`] };
    case 'cancel': return { dot: 'off', title: `${r.ref} বাতিল`, amt: tk(r.amount), strike: true, lines: [`বাবদ: ${r.page || r.service}`, r.note] };
    default: return { dot: 'wal', title: r.title, amt: (r.amount < 0 ? '−' : '+') + tk(Math.abs(r.amount)), tone: r.amount < 0 ? 'bad' : 'vio', sub: r.amount < 0 ? 'ব্যালেন্স থেকে' : 'ব্যালেন্সে জমা', lines: [r.note] };
  }
}

export default function LedgerEntries({ entries, orderBase }) {
  const [f, setF] = useState('all');
  const [all, setAll] = useState(false);
  const list = [...entries].reverse().filter((r) => match(f, r));
  const shown = all ? list : list.slice(0, 15);
  return (
    <div className="le">
      <div className="le-chips noprint">{FILTERS.map(([k, l]) => {
        const n = entries.filter((r) => match(k, r)).length;
        return n || k === 'all' ? <button key={k} type="button" aria-pressed={f === k} className={f === k ? 'on' : ''} onClick={() => { setF(k); setAll(false); }}>{l} <small>{bnNum(n)}</small></button> : null;
      })}</div>
      {!shown.length ? <p className="muted">এখনো কোনো লেনদেন নেই।</p> : shown.map((r, i) => {
        const d = describe(r);
        const body = (
          <>
            <span className={'le-dot ' + d.dot} aria-hidden="true" />
            <span className="le-mid"><b>{d.title}{d.chip?.[0] && <em className={'lg-chip ' + d.chip[1]}>{d.chip[0]}</em>}</b>
              {d.lines.filter(Boolean).map((l, j) => <small key={j}>{l}</small>)}<small className="le-at">{bnDate(r.at)}</small></span>
            <span className="le-end"><b className={(d.tone || '') + (d.strike ? ' x' : '')}>{d.amt}</b>
              {r.balance != null ? <small>{r.balance < -0.009 ? 'অগ্রিম' : 'মোট বাকি'} {tk(Math.abs(r.balance))}</small> : d.sub ? <small>{d.sub}</small> : null}</span>
          </>
        );
        return r.id && orderBase ? <Link key={i} href={`${orderBase}/${r.id}`} className="le-row">{body}</Link> : <div key={i} className="le-row">{body}</div>;
      })}
      {list.length > 15 && <button type="button" className="le-more noprint" onClick={() => setAll(!all)}>{all ? 'কম দেখুন' : `আরও দেখুন (${bnNum(list.length - 15)}টি)`}</button>}
    </div>
  );
}
