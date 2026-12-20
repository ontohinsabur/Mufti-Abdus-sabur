'use client';
import { useActionState, useState } from 'react';
import { editPayment } from '@/app/orders/edit-actions';
import { METHOD } from '@/lib/methods';

const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

// যাচাই না হওয়া পেমেন্টের মাধ্যম, নম্বর ও TrxID ঠিক করা
export default function EditPaymentForm({ payment: p, methods, back }) {
  const [s, act, busy] = useActionState(editPayment, null);
  const [m, setM] = useState(p.method);
  const list = methods.includes(p.method) ? methods : [p.method, ...methods];
  return (
    <form action={act} className="card eo">
      <h2 style={{ margin: 0 }}>পেমেন্ট #{p.payment_no} · {money(p.amount)}</h2>
      <p className="muted" style={{ margin: '4px 0 0' }}>যাচাইয়ের অপেক্ষায় — ভুল হয়ে থাকলে ঠিক করে দিন।</p>
      {s?.err && <div className="alert err">{s.err}</div>}
      {s?.ok && <div className="alert ok">{s.ok}</div>}
      <input type="hidden" name="id" value={p.id} />
      <input type="hidden" name="back" value={back} />
      <label>কীভাবে পাঠিয়েছেন <span className="req">*</span></label>
      <select name="method" value={m} onChange={(e) => setM(e.target.value)}>
        {list.map((k) => <option key={k} value={k}>{METHOD[k] || k}</option>)}
      </select>
      <div className="eo-grid">
        {m !== 'bank' && m !== 'cash' && (
          <div><label>যে নম্বর থেকে পাঠিয়েছেন <span className="req">*</span></label><input name="sender" defaultValue={p.sender || ''} inputMode="tel" placeholder="01XXXXXXXXX" /></div>
        )}
        {m !== 'cash' && (
          <div><label>ট্রানজেকশন আইডি (TrxID) <span className="req">*</span></label><input name="trx" defaultValue={p.trx_id || ''} style={{ textTransform: 'uppercase' }} /></div>
        )}
      </div>
      <div className="eo-actions"><button className="btn" disabled={busy}>{busy ? 'সেভ হচ্ছে…' : 'পেমেন্টের তথ্য সেভ করুন'}</button></div>
    </form>
  );
}
