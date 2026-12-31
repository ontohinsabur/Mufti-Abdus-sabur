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

const r2 = (x) => Math.round(Number(x || 0) * 100) / 100;
const METHODS = { bkash: 'বিকাশ', nagad: 'নগদ', rocket: 'রকেট', bank: 'ব্যাংক', cash: 'ক্যাশ', wallet: 'ব্যালেন্স' };
const WALLET = { order_unused: 'অব্যবহৃত বাজেট ফেরত', order_cancel: 'বাতিল অর্ডারের টাকা ফেরত', overpay: 'অতিরিক্ত পেমেন্ট', refund_out: 'কাস্টমারকে ফেরত দেওয়া', withdraw: 'ব্যালেন্স থেকে টাকা তোলা', rate_cut: 'বিশেষ রেটের ছাড় সমন্বয়', adjust: 'অ্যাডমিন সমন্বয়' };

// ledger: orders are debits, verified payments are credits (cancelled orders are left out; off orders count only their paid part).
// A payment credits only what is allocated to these orders: the rest went to the wallet and is credited when the wallet pays an order.
// rows = what changes the due; entries = rows + explanations (cancelled orders, wallet moves, waiting/rejected payments) that do not change it.
export async function buildLedger(supabase, customerId) {
  const [{ data: allOrders }, { data: allPays }, { data: wtx }, { data: cancels }] = await Promise.all([
    supabase.from('orders').select('id, order_no, service_name, page_name, total_bdt, paid_amount, budget_usd, spent_usd, rate_bdt_per_usd, status, created_at, updated_at').eq('customer_id', customerId).not('total_bdt', 'is', null),
    supabase.from('payments').select('id, payment_no, amount, method, trx_id, status, admin_note, created_at, verified_at, payment_allocations(order_id, amount)').eq('customer_id', customerId),
    supabase.from('wallet_tx').select('id, type, amount, note, order_id, payment_id, created_at').eq('customer_id', customerId).neq('type', 'order_use'),
    supabase.from('order_events').select('order_id, note, created_at, orders!inner(customer_id)').eq('orders.customer_id', customerId).eq('to_status', 'cancelled').order('created_at'),
  ]);
  const byId = Object.fromEntries((allOrders || []).map((o) => [o.id, o]));
  const orders = (allOrders || []).filter((o) => o.status !== 'cancelled');
  const pays = (allPays || []).filter((p) => p.status === 'verified');
  const live = new Set(orders.map((o) => o.id));
  const used = (p) => r2((p.payment_allocations || []).reduce((s, a) => s + (live.has(a.order_id) ? Number(a.amount) : 0), 0));
  // কোন কোন অর্ডার বাবদ
  const forOf = (p) => (p.payment_allocations || []).filter((a) => byId[a.order_id]).map((a) => {
    const o = byId[a.order_id];
    return { id: o.id, no: o.order_no, page: o.page_name || o.service_name, amount: Number(a.amount), cancelled: o.status === 'cancelled' };
  }).sort((a, b) => a.no - b.no);
  const rows = [
    ...orders.map((o) => ({ at: o.created_at, kind: 'order', ref: `অর্ডার #${o.order_no}`, text: `${o.service_name}${o.page_name ? ' · ' + o.page_name : ''}${o.status === 'off' ? ' (অফ)' : ''}`, debit: r2(Number(o.total_bdt) - heldOf(o)), held: heldOf(o), credit: 0, id: o.id, usd: o.budget_usd, spent: o.spent_usd, rate: o.rate_bdt_per_usd, status: o.status, service: o.service_name, page: o.page_name, left: o.status === 'off' ? 0 : Math.max(0, r2(Number(o.total_bdt) - Number(o.paid_amount || 0))) })),
    ...pays.map((p) => ({ at: p.verified_at || p.created_at, kind: 'pay', ref: `পেমেন্ট #${p.payment_no}`, text: p.trx_id ? `${p.method} · ${p.trx_id}` : p.method, debit: 0, credit: used(p), sent: Number(p.amount), method: p.method, trx: p.trx_id, for: forOf(p), toWallet: Math.max(0, r2(Number(p.amount) - (p.payment_allocations || []).reduce((s, a) => s + Number(a.amount), 0))) })),
  ].sort((a, b) => new Date(a.at) - new Date(b.at));
  let bal = 0;
  rows.forEach((r) => { bal = r2(bal + r.debit - r.credit); r.balance = bal; });

  const lastCancel = {};
  (cancels || []).forEach((e) => { lastCancel[e.order_id] = e; });
  const info = [
    ...(allOrders || []).filter((o) => o.status === 'cancelled').map((o) => ({ at: lastCancel[o.id]?.created_at || o.updated_at || o.created_at, kind: 'cancel', ref: `অর্ডার #${o.order_no}`, id: o.id, page: o.page_name, service: o.service_name, amount: Number(o.total_bdt), note: lastCancel[o.id]?.note || null })),
    ...(allPays || []).filter((p) => p.status !== 'verified').map((p) => ({ at: p.created_at, kind: p.status === 'rejected' ? 'rejected' : 'waiting', ref: `পেমেন্ট #${p.payment_no}`, amount: Number(p.amount), method: p.method, trx: p.trx_id, for: forOf(p), note: p.status === 'rejected' ? p.admin_note : null })),
    ...(wtx || []).map((t) => ({ at: t.created_at, kind: 'wallet', type: t.type, title: WALLET[t.type] || 'ব্যালেন্স', amount: Number(t.amount), note: t.note, id: t.order_id })),
  ];
  const entries = [...rows, ...info].sort((a, b) => new Date(a.at) - new Date(b.at));

  // সংক্ষেপ: কোন মাধ্যমে কত পরিশোধ, কোন অর্ডারে কত বাকি, কী কী কারণে ব্যালেন্সে এসেছে বা গেছে
  const via = {};
  rows.forEach((r) => { if (r.kind === 'pay' && r.credit > 0) via[r.method] = r2((via[r.method] || 0) + r.credit); });
  const wal = {};
  (wtx || []).forEach((t) => { const k = WALLET[t.type] || 'ব্যালেন্স'; wal[k] = r2((wal[k] || 0) + Number(t.amount)); });
  const spent = r2((allPays || []).filter((p) => p.status === 'verified' && p.method === 'wallet').reduce((s, p) => s + Number(p.amount), 0));
  if (spent > 0) wal['অর্ডারে ব্যবহার'] = -spent;
  const summary = {
    via: Object.entries(via).map(([m, amount]) => ({ label: METHODS[m] || m, wallet: m === 'wallet', amount })).sort((a, b) => b.amount - a.amount),
    due: rows.filter((r) => r.kind === 'order' && r.left > 0.009).map((r) => ({ id: r.id, ref: r.ref, page: r.page || r.service, amount: r.left, status: r.status })),
    wallet: Object.entries(wal).filter(([, v]) => Math.abs(v) > 0.009).map(([label, amount]) => ({ label, amount })),
    cancelled: info.filter((r) => r.kind === 'cancel').length,
  };
  // monthly summary (Dhaka time)
  const months = {};
  rows.forEach((r) => {
    const k = new Date(r.at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).slice(0, 7);
    const m = (months[k] ||= { month: k, orders: 0, usd: 0, billed: 0, paid: 0 });
    if (r.kind === 'order') { m.orders++; m.usd += Number(r.spent ?? r.usd ?? 0); m.billed += r.debit; } else m.paid += r.credit;
  });
  const held = Math.round(rows.reduce((s, r) => s + (r.held || 0), 0) * 100) / 100;
  return { rows, entries, summary, balance: bal, held, months: Object.values(months).sort((a, b) => b.month.localeCompare(a.month)) };
}
