'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { bnNum, STATUS } from '@/lib/format';

// কাস্টমারের "আমার হিসাব খাতা" — আজ / সপ্তাহ / মাস / সব
const TZ = 'Asia/Dhaka';
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const tk = (n) => '৳' + bnNum(n);
const usd = (n) => '$' + bnNum(Number(n || 0), 0);
const time = (d) => new Date(d).toLocaleTimeString('bn-BD', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
const when = (d, today) => (dayKey(d) === today ? 'আজ, ' + time(d) : new Date(d).toLocaleDateString('bn-BD', { timeZone: TZ, day: 'numeric', month: 'long' }) + ', ' + time(d));
const MONTH = (k) => new Date(k + '-01T00:00:00').toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });
const TONE = { pending: 'info', accepted: 'info', running: 'ok', off: 'muted', completed: 'ok', cancelled: 'bad' };

function range(period, now) {
  const today = dayKey(now);
  if (period === 'today') return { from: today, label: new Date(now).toLocaleDateString('bn-BD', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }) };
  if (period === 'week') {
    const d = new Date(now.getTime() - 6 * 86400000);
    return { from: dayKey(d), label: 'গত ৭ দিন' };
  }
  if (period === 'month') return { from: today.slice(0, 8) + '01', label: new Date(now).toLocaleDateString('bn-BD', { timeZone: TZ, month: 'long', year: 'numeric' }) };
  return { from: '0000', label: 'শুরু থেকে আজ পর্যন্ত' };
}

const TABS = [['today', 'আজ', 'আজকের হিসাব'], ['week', 'সপ্তাহ', 'এ সপ্তাহের হিসাব'], ['month', 'মাস', 'এ মাসের হিসাব'], ['all', 'সব', 'সব সময়ের হিসাব']];

export default function LedgerHome({ ledger, pending = [], wallet = 0 }) {
  const { rows, balance, months, held = 0 } = ledger;
  const [period, setPeriod] = useState('today');
  const [showAll, setShowAll] = useState(false);
  const now = useMemo(() => new Date(), []);
  const today = dayKey(now);

  const stat = useMemo(() => {
    const { from, label } = range(period, now);
    const inP = rows.filter((r) => dayKey(r.at) >= from);
    const bill = inP.reduce((a, r) => a + r.debit, 0);
    const paid = inP.reduce((a, r) => a + r.credit, 0);
    const orders = inP.filter((r) => r.kind === 'order');
    return { label, bill, paid, jobs: orders.length, usd: orders.reduce((a, r) => a + Number(r.usd || 0), 0), due: Math.max(0, Math.round((bill - paid) * 100) / 100) };
  }, [period, rows, now]);

  const todayOrders = rows.filter((r) => r.kind === 'order' && dayKey(r.at) === today).reverse();
  const todayPays = [
    ...rows.filter((r) => r.kind === 'pay' && dayKey(r.at) === today).map((r) => ({ ...r, credit: r.sent, ok: true })),
    ...pending.filter((p) => dayKey(p.created_at) === today).map((p) => ({ at: p.created_at, credit: Number(p.amount), method: p.method, trx: p.trx_id, ok: false })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
  const totalBill = rows.reduce((a, r) => a + r.debit, 0);
  const totalPaid = rows.reduce((a, r) => a + r.credit, 0);
  const entries = [...rows].reverse();
  const shown = showAll ? entries : entries.slice(0, 12);
  const title = TABS.find((t) => t[0] === period)[2];

  return (
    <div className="lg">
      <div className="lg-head">
        <div>
          <h1>আমার হিসাব খাতা</h1>
          <p>সব বিল, পেমেন্ট আর কাজ এক জায়গায়</p>
        </div>
        <Link href="/invoices/statement" className="lg-pdf noprint">PDF স্টেটমেন্ট</Link>
      </div>

      <div className="lg-tabs noprint" role="tablist" aria-label="সময়কাল">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={period === id} className={period === id ? 'on' : ''} onClick={() => setPeriod(id)}>{label}</button>
        ))}
      </div>

      <section className="lg-hero">
        <div className="lg-hero-top"><h2>{title}</h2><span>{stat.label}</span></div>
        <div className="lg-two">
          <div><small>বিল হয়েছে</small><b>{tk(stat.bill)}</b></div>
          <div><small>পরিশোধ করেছেন</small><b className="g">{tk(stat.paid)}</b></div>
        </div>
        <div className="lg-three">
          <div><b>{bnNum(stat.jobs)}টি</b><small>কাজ</small></div>
          <div><b>{usd(stat.usd)}</b><small>বুস্ট খরচ</small></div>
          <div><b className="y">{tk(stat.due)}</b><small>এই সময়ের বাকি</small></div>
        </div>
      </section>

      {period === 'today' && (
        <>
          <div className="lg-h"><h2>আজকের কাজ</h2><span>{bnNum(todayOrders.length)}টি অর্ডার</span></div>
          <div className="lg-list">
            {todayOrders.length === 0 ? <p className="lg-empty">আজ এখনো কোনো অর্ডার হয়নি।</p> : todayOrders.map((o) => (
              <Link key={o.id} href={`/orders/${o.id}`} className="lg-row">
                <span className="lg-time">{time(o.at)}</span>
                <span className="lg-mid">
                  <b>{o.service || o.ref}</b>
                  <small>{o.page ? o.page + ' · ' : ''}{o.ref}</small>
                  <em className={'lg-chip ' + (TONE[o.status] || 'info')}>{STATUS[o.status]?.label || o.status}</em>
                </span>
                <span className="lg-end"><b>{tk(o.debit)}</b>{Number(o.usd) > 0 && <small>{usd(o.usd)}</small>}</span>
              </Link>
            ))}
          </div>

          <div className="lg-h"><h2>আজকের পেমেন্ট</h2><span>{bnNum(todayPays.length)}টি</span></div>
          <div className="lg-list">
            {todayPays.length === 0 ? <p className="lg-empty">আজ এখনো কোনো পেমেন্ট হয়নি।</p> : todayPays.map((p, i) => (
              <div key={i} className="lg-row">
                <span className="lg-time">{time(p.at)}</span>
                <span className="lg-mid">
                  <b>{p.method || 'পেমেন্ট'}</b>
                  {p.trx && <small>TrxID {p.trx}</small>}
                  <em className={'lg-chip ' + (p.ok ? 'ok' : 'warn')}>{p.ok ? 'যাচাই হয়েছে' : 'যাচাই হচ্ছে'}</em>
                </span>
                <span className="lg-end"><b className="g">{tk(p.credit)}</b></span>
              </div>
            ))}
          </div>
        </>
      )}

      {balance > 0.009 && (
        <div className="lg-warn">
          <div><b>মোট বাকি {tk(balance)}</b><small>পরিশোধ করতে পাশের বাটন চাপুন</small></div>
          <Link href="/payments" className="noprint">পরিশোধ</Link>
        </div>
      )}

      {held > 0.009 && <p className="lg-held">⏸ অফ অর্ডার: <b>{tk(held)}</b>, হিসাব মেলানো বাকি (বকেয়ায় ধরা হয়নি)</p>}

      <div className="lg-h"><h2>সব সময়ের হিসাব</h2></div>
      <div className="lg-grid">
        <div><small>মোট বিল</small><b>{tk(totalBill)}</b></div>
        <div><small>মোট পরিশোধ</small><b className="g">{tk(totalPaid)}</b></div>
        <div><small>{balance >= 0 ? 'মোট বাকি' : 'অগ্রিম'}</small><b className="y">{tk(Math.abs(balance))}</b></div>
        <Link href="/wallet"><small>ওয়ালেট ব্যালেন্স</small><b className="v">{tk(wallet)}</b></Link>
      </div>

      <div className="lg-h"><h2>মাসভিত্তিক হিসাব</h2></div>
      {months.length === 0 ? <p className="lg-empty card">এখনো কোনো হিসাব নেই।</p> : months.map((m) => {
        const pct = m.billed > 0 ? Math.min(100, Math.round((m.paid / m.billed) * 100)) : 100;
        const cur = m.month === today.slice(0, 7);
        const done = m.paid >= m.billed - 0.009;
        return (
          <div key={m.month} className="lg-month">
            <div className="lg-month-top"><b>{MONTH(m.month)}</b><em className={'lg-chip ' + (cur ? 'info' : done ? 'ok' : 'warn')}>{cur ? 'চলমান' : done ? 'পরিশোধিত' : 'বাকি আছে'}</em></div>
            <div className="lg-four">
              <div><b>{bnNum(m.orders)}</b><small>অর্ডার</small></div>
              <div><b>{usd(m.usd)}</b><small>বুস্ট</small></div>
              <div><b>{tk(m.billed)}</b><small>বিল</small></div>
              <div><b className="g">{tk(m.paid)}</b><small>পরিশোধ</small></div>
            </div>
            <div className="lg-bar"><i style={{ width: pct + '%' }} /></div>
          </div>
        );
      })}

      <div className="lg-h"><h2>লেনদেনের খাতা</h2><span>চলতি বাকি সহ</span></div>
      <div className="lg-list">
        {entries.length === 0 ? <p className="lg-empty">এখনো কোনো লেনদেন নেই।</p> : shown.map((r, i) => {
          const body = (
            <>
              <span className={'lg-dot ' + (r.kind === 'order' ? 'bill' : 'pay')} aria-hidden="true" />
              <span className="lg-mid">
                <b>{r.kind === 'order' ? (r.service || r.ref) + ' — বিল' : (r.method || 'পেমেন্ট') + ' পেমেন্ট'}</b>
                <small>{when(r.at, today)} · {r.ref}{r.status === 'off' ? ' (অফ)' : ''}{r.held > 0.009 ? ` · হিসাব বাকি ${tk(r.held)}` : ''}{r.kind === 'pay' && r.sent - r.credit > 0.009 ? ` · পেমেন্ট ${tk(r.sent)}` : ''}</small>
              </span>
              <span className="lg-end">
                <b className={r.kind === 'order' ? '' : 'g'}>{r.kind === 'order' ? '+' + tk(r.debit) : '−' + tk(r.credit)}</b>
                <small>{r.balance < 0 ? 'অগ্রিম ' : 'বাকি '}{tk(Math.abs(r.balance))}</small>
              </span>
            </>
          );
          return r.kind === 'order'
            ? <Link key={i} href={`/orders/${r.id}`} className="lg-row">{body}</Link>
            : <div key={i} className="lg-row">{body}</div>;
        })}
        {entries.length > 12 && (
          <button type="button" className="lg-more noprint" onClick={() => setShowAll(!showAll)}>{showAll ? 'কম দেখুন' : `আরও দেখুন (${bnNum(entries.length - 12)}টি)`}</button>
        )}
      </div>
      <p className="lg-note">+ মানে বিল যোগ হয়েছে, − মানে পরিশোধ। অফ অর্ডারের অপরিশোধিত টাকা বিল বা বকেয়ায় ধরা হয় না, আলাদা দেখানো হয়। পেমেন্টের যেটুকু অর্ডারের বিলে বসেছে, পরিশোধে শুধু সেটুকু ধরা হয়।</p>
    </div>
  );
}
