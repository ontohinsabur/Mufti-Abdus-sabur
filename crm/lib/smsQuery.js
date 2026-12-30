// SMS লেনদেনের ফিল্টার — পাতা আর CSV export দুটোই এটা ব্যবহার করে
import { normTrx } from '@/lib/sms';
import { norm } from '@/lib/search';

const DHAKA = 6 * 3600 * 1000;
// ঢাকার সময়ে একটি দিনের শুরু (UTC Date)
function dhakaDayStart(d = new Date()) {
  const t = new Date(d.getTime() + DHAKA);
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()) - DHAKA);
}
const dateStart = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s || '') ? new Date(new Date(s + 'T00:00:00Z').getTime() - DHAKA) : null);

export const PERIODS = [['today', 'আজ'], ['7d', '৭ দিন'], ['month', 'এই মাস'], ['all', 'সব']];

export function smsRange(sp) {
  const p = sp?.p || (sp?.from || sp?.to ? 'custom' : 'month');
  const today = dhakaDayStart();
  if (p === 'today') return { p, from: today, to: null };
  if (p === '7d') return { p, from: new Date(today.getTime() - 6 * 86400000), to: null };
  if (p === 'month') {
    const t = new Date(Date.now() + DHAKA);
    return { p, from: new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1) - DHAKA), to: null };
  }
  if (p === 'custom') {
    const to = dateStart(sp?.to);
    return { p, from: dateStart(sp?.from), to: to ? new Date(to.getTime() + 86400000) : null };
  }
  return { p: 'all', from: null, to: null };
}

export async function loadSms(supabase, sp, limit = 2000) {
  const r = smsRange(sp);
  let q = supabase.from('sms_transactions').select('*').order('sms_at', { ascending: false }).limit(limit);
  if (r.from) q = q.gte('sms_at', r.from.toISOString());
  if (r.to) q = q.lt('sms_at', r.to.toISOString());
  if (sp?.prov) q = q.eq('provider', sp.prov);
  if (sp?.type) q = q.eq('txn_type', sp.type);
  const { data } = await q;
  const s = norm(sp?.q).trim();
  // শুধু নম্বর লিখলে তবেই মোবাইল নম্বরে খোঁজে; TrxID-র ভেতরের অঙ্ক দিয়ে নয়
  const digits = /^[\d\s+-]+$/.test(s) ? s.replace(/\D/g, '') : '';
  const rows = (data || []).filter((x) => !s
    || x.trx_id.toLowerCase().includes(normTrx(s).toLowerCase() || s)
    || (digits && (x.counterparty || '').includes(digits))
    || (Number(s) && Math.abs(Number(x.amount) - Number(s)) < 0.01));
  return { range: r, rows };
}

export function smsTotals(rows) {
  const t = { received: 0, sent: 0, payment: 0, cashout: 0, cashin: 0, other: 0, count: rows.length };
  rows.forEach((x) => { t[x.txn_type] = (t[x.txn_type] || 0) + Number(x.amount); });
  return t;
}
