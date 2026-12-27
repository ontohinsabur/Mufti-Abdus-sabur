// orders the customer still has to pay (off & cancelled are not counted; money waiting for verification is not "due")
export async function dueOrders(supabase, customerId) {
  let q = supabase.from('orders').select('id, order_no, service_name, page_name, budget_usd, spent_usd, total_bdt, paid_amount, pay_later, due_date, status, created_at, customer_id')
    .not('status', 'in', '(off,cancelled)').not('total_bdt', 'is', null).neq('payment_status', 'paid').order('created_at');
  if (customerId) q = q.eq('customer_id', customerId);
  const { data: orders } = await q;
  if (!orders?.length) return [];
  const { data: pend } = await supabase.from('payment_allocations').select('order_id, amount, payments!inner(status)').in('order_id', orders.map((o) => o.id)).eq('payments.status', 'submitted');
  const pending = {};
  (pend || []).forEach((p) => { pending[p.order_id] = (pending[p.order_id] || 0) + Number(p.amount); });
  return orders.map((o) => ({ ...o, pending: pending[o.id] || 0, remaining: Math.round((Number(o.total_bdt) - Number(o.paid_amount) - (pending[o.id] || 0)) * 100) / 100 }))
    .filter((o) => o.remaining > 0);
}

// unpaid money on an "off" order: not due (same rule as dueOrders), shown separately until the real spend is settled
export const heldOf = (o) => (o.status === 'off' ? Math.max(0, Math.round((Number(o.total_bdt || 0) - Number(o.paid_amount || 0)) * 100) / 100) : 0);

// ledger: orders are debits, verified payments are credits (cancelled orders are left out; off orders count only their paid part).
// A payment credits only what is allocated to these orders: the rest went to the wallet and is credited when the wallet pays an order.
export async function buildLedger(supabase, customerId) {
  const [{ data: orders }, { data: pays }] = await Promise.all([
    supabase.from('orders').select('id, order_no, service_name, page_name, total_bdt, paid_amount, budget_usd, status, created_at').eq('customer_id', customerId).neq('status', 'cancelled').not('total_bdt', 'is', null),
    supabase.from('payments').select('id, payment_no, amount, method, trx_id, status, created_at, verified_at, payment_allocations(order_id, amount)').eq('customer_id', customerId).eq('status', 'verified'),
  ]);
  const live = new Set((orders || []).map((o) => o.id));
  const used = (p) => Math.round((p.payment_allocations || []).reduce((s, a) => s + (live.has(a.order_id) ? Number(a.amount) : 0), 0) * 100) / 100;
  const rows = [
    ...(orders || []).map((o) => ({ at: o.created_at, kind: 'order', ref: `অর্ডার #${o.order_no}`, text: `${o.service_name}${o.page_name ? ' · ' + o.page_name : ''}${o.status === 'off' ? ' (অফ)' : ''}`, debit: Math.round((Number(o.total_bdt) - heldOf(o)) * 100) / 100, held: heldOf(o), credit: 0, id: o.id, usd: o.budget_usd, status: o.status, service: o.service_name, page: o.page_name })),
    ...(pays || []).map((p) => ({ at: p.verified_at || p.created_at, kind: 'pay', ref: `পেমেন্ট #${p.payment_no}`, text: p.trx_id ? `${p.method} · ${p.trx_id}` : p.method, debit: 0, credit: used(p), sent: Number(p.amount), method: p.method, trx: p.trx_id })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at));
  let bal = 0;
  rows.forEach((r) => { bal = Math.round((bal + r.debit - r.credit) * 100) / 100; r.balance = bal; });
  // monthly summary (Dhaka time)
  const months = {};
  rows.forEach((r) => {
    const k = new Date(r.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).slice(0, 7);
    const m = (months[k] ||= { month: k, orders: 0, usd: 0, billed: 0, paid: 0 });
    if (r.kind === 'order') { m.orders++; m.usd += Number(r.usd || 0); m.billed += r.debit; } else m.paid += r.credit;
  });
  const held = Math.round(rows.reduce((s, r) => s + (r.held || 0), 0) * 100) / 100;
  return { rows, balance: bal, held, months: Object.values(months).sort((a, b) => b.month.localeCompare(a.month)) };
}
