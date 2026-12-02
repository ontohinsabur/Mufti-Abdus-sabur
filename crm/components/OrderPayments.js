// All payments for one order, with every detail (amount, method, sender, TrxID, times, notes).
import { CopyText } from '@/components/OrderBits';
import { methodName } from '@/lib/methods';

const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' }) : '—');
const ST = { verified: ['✔ যাচাই হয়েছে', 'ok'], submitted: ['⏳ যাচাই বাকি', 'warn'], rejected: ['✕ বাতিল', 'bad'] };

// rows: [{ amount, payments: {...} }] from payment_allocations
export default function OrderPayments({ rows, admin }) {
  const list = (rows || []).filter((r) => r.payments).sort((a, b) => new Date(b.payments.created_at) - new Date(a.payments.created_at));
  if (!list.length) return <p className="muted op-none">এই অর্ডারে এখনো কোনো পেমেন্ট জমা হয়নি।</p>;
  return (
    <div className="op-list">
      <h3 className="sec-h">পেমেন্টের বিস্তারিত ({list.length.toLocaleString('bn-BD')}টি)</h3>
      {list.map(({ amount, payments: p }) => {
        const [lbl, tone] = ST[p.status] || [p.status, ''];
        const shared = (p.payment_allocations?.[0]?.count || 1) > 1;
        return (
          <div key={p.id} className={`op ${tone}`}>
            <div className="op-h">
              <b>পেমেন্ট #{p.payment_no}</b>
              <em className={`op-st ${tone}`}>{lbl}</em>
            </div>
            <dl className="op-kv">
              <dt>এই অর্ডারে</dt><dd><b>{money(amount)}</b>{shared && <small> (মোট পেমেন্ট {money(p.amount)}, কয়েকটি অর্ডারে একসাথে)</small>}</dd>
              <dt>মাধ্যম</dt><dd>{methodName(p.method)}{p.method === 'wallet' && <small> · ব্যালেন্স থেকে কাটা</small>}</dd>
              {p.sender && <><dt>যে নম্বর/অ্যাকাউন্ট থেকে</dt><dd>{p.sender}</dd></>}
              {p.trx_id && <><dt>ট্রানজেকশন আইডি</dt><dd className="op-trx"><code>{p.trx_id}</code><CopyText text={p.trx_id} className="op-copy" label="কপি" /></dd></>}
              <dt>জমার সময়</dt><dd>{when(p.created_at)}</dd>
              {p.status === 'verified' && <><dt>যাচাইয়ের সময়</dt><dd>{when(p.verified_at)}</dd></>}
              {p.customer_note && <><dt>কাস্টমারের নোট</dt><dd>{p.customer_note}</dd></>}
              {p.admin_note && (admin || p.status === 'rejected') && <><dt>{admin ? 'অ্যাডমিন নোট' : 'বাতিলের কারণ'}</dt><dd>{p.admin_note}</dd></>}
            </dl>
          </div>
        );
      })}
    </div>
  );
}

export const PAY_SELECT = 'amount, payments(id, payment_no, amount, method, sender, trx_id, status, customer_note, admin_note, created_at, verified_at, payment_allocations(count))';
