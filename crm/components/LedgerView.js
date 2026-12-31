import Link from 'next/link';
import { bnNum, STATUS } from '@/lib/format';
import LedgerEntries from '@/components/LedgerEntries';

const MONTH = (k) => new Date(k + '-01T00:00:00').toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });

export default function LedgerView({ ledger, orderBase }) {
  const { rows, entries, summary, balance, months, held = 0 } = ledger;
  const tk = (n) => `৳${bnNum(n)}`;
  const orders = rows.filter((r) => r.kind === 'order');
  return (
    <>
      <div className="ls">
        <section>
          <header><span>মোট বিল</span><b>{tk(rows.reduce((a, r) => a + r.debit, 0))}</b></header>
          <p><span>{bnNum(orders.length)}টি অর্ডার</span><b>${orders.reduce((a, r) => a + Number(r.spent ?? r.usd ?? 0), 0).toFixed(2)}</b></p>
          {summary.cancelled > 0 && <p><span>বাতিল {bnNum(summary.cancelled)}টি (বিলে ধরা হয়নি)</span></p>}
        </section>
        <section>
          <header><span>মোট পরিশোধ</span><b className="ok">{tk(rows.reduce((a, r) => a + r.credit, 0))}</b></header>
          {summary.via.map((v) => <p key={v.label}><span>{v.wallet ? 'ব্যালেন্স থেকে কাটা' : v.label}</span><b>{tk(v.amount)}</b></p>)}
        </section>
        <section>
          <header><span>{balance >= 0 ? 'বাকি' : 'অগ্রিম'}</span><b className={balance > 0.009 ? 'bad' : ''}>{tk(Math.abs(balance))}</b></header>
          {summary.due.map((d) => <p key={d.id}><span><Link href={`${orderBase}/${d.id}`}>{d.ref}</Link> {d.page} · {STATUS[d.status]?.label}</span><b>{tk(d.amount)}</b></p>)}
        </section>
        {summary.wallet.length > 0 && (
          <section>
            <header><span>ব্যালেন্সে আছে</span><b>{tk(summary.wallet.reduce((a, w) => a + w.amount, 0))}</b></header>
            {summary.wallet.map((w) => <p key={w.label}><span>{w.label}</span><b>{w.amount < 0 ? '−' : '+'}{tk(Math.abs(w.amount))}</b></p>)}
          </section>
        )}
      </div>
      {held > 0.009 && <p className="lg-held">⏸ অফ অর্ডার: <b>৳{bnNum(held)}</b>, হিসাব মেলানো বাকি। আসল খরচ বসালে ওই টাকা বকেয়ায় আসবে।</p>}
      <div className="card" style={{ marginTop: 16 }}>
        <h2>মাসভিত্তিক হিসাব</h2>
        {months.length === 0 ? <p className="muted">এখনো কোনো হিসাব নেই।</p> : (
          <div style={{ overflowX: 'auto' }}><table className="t"><thead><tr><th>মাস</th><th>অর্ডার</th><th>বুস্ট (ডলার)</th><th>বিল</th><th>পরিশোধ</th></tr></thead><tbody>
            {months.map((m) => <tr key={m.month}><td>{MONTH(m.month)}</td><td>{bnNum(m.orders)}</td><td>${m.usd.toFixed(2)}</td><td>৳{bnNum(m.billed)}</td><td>৳{bnNum(m.paid)}</td></tr>)}
          </tbody></table></div>
        )}
      </div>
      <div className="card">
        <h2>লেনদেনের খাতা</h2>
        <LedgerEntries entries={entries} orderBase={orderBase} />
        <p className="muted">মোট বাকি = মোট বিল − মোট পরিশোধ। বাতিল অর্ডার, বাতিল পেমেন্ট আর ব্যালেন্সের জমা শুধু জানার জন্য, এগুলো বাকি বদলায় না। অফ অর্ডারের অপরিশোধিত টাকা বিল বা বকেয়ায় ধরা হয় না, আলাদা দেখানো হয়। পেমেন্টের যেটুকু অর্ডারের বিলে বসেছে, পরিশোধে শুধু সেটুকু ধরা হয়।</p>
      </div>
    </>
  );
}
