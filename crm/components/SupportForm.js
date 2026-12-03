'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { postMessage } from '@/app/support/actions';
import { CustomerPicker } from '@/components/OrderPickers';

const label = (o) => `#${o.order_no} · ${o.service_name || ''}`;

// নতুন আলোচনা বা উত্তর। অ্যাডমিন নতুন আলোচনা খুললে কাস্টমার বেছে নেন।
// orders: অর্ডারের তালিকা (অ্যাডমিন নতুন মেসেজে সব কাস্টমারের, customer_id সহ)
export default function SupportForm({ ticketId, newTicket, orders = [], customers, customerId = '', orderId = '' }) {
  const [s, act, busy] = useActionState(postMessage, null);
  const ref = useRef(null);
  const [cust, setCust] = useState(customerId);
  const [order, setOrder] = useState(orderId);
  const first = useRef(true);
  const adminNew = newTicket && Array.isArray(customers);
  const list = adminNew ? orders.filter((o) => o.customer_id === cust) : orders;

  useEffect(() => { if (s?.ok) { ref.current?.reset(); setOrder(''); } }, [s]);
  useEffect(() => { if (first.current) { first.current = false; return; } setOrder(''); }, [cust]);

  return (
    <form action={act} ref={ref} className="card">
      {s?.err && <div className="alert err">{s.err}</div>}
      {ticketId && <input type="hidden" name="ticket_id" value={ticketId} />}
      {adminNew && (<>
        <label>কাস্টমার *</label>
        <CustomerPicker customers={customers} value={cust} onChange={setCust} />
        <input type="hidden" name="customer_id" value={cust} />
      </>)}
      {newTicket && (<><label>বিষয় *</label><input name="subject" placeholder={adminNew ? 'যেমন: আপনার অর্ডার সম্পর্কে' : 'যেমন: অর্ডার নিয়ে প্রশ্ন'} /></>)}
      {list.length > 0 && (<>
        <label>কোনো অর্ডার উল্লেখ করবেন? <span className="muted">(ঐচ্ছিক)</span></label>
        <select name="order_id" value={order} onChange={(e) => setOrder(e.target.value)}>
          <option value="">— কোনো অর্ডার নয় —</option>
          {list.map((o) => <option key={o.id} value={o.id}>{label(o)}</option>)}
        </select>
      </>)}
      <label>বার্তা *</label><textarea name="body" rows={4} placeholder={adminNew ? 'কাস্টমারকে যা জানাতে চান লিখুন — তিনি নোটিফিকেশন পাবেন ও উত্তর দিতে পারবেন।' : ''} />
      <button className="btn block" disabled={busy || (adminNew && !cust)}>{busy ? 'পাঠানো হচ্ছে…' : adminNew && !cust ? 'আগে কাস্টমার বেছে নিন' : 'পাঠান'}</button>
    </form>
  );
}
