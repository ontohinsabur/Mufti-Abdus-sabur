// The ready-to-send order summary (copy button / WhatsApp), in the old MAS CRM style with a few more details.
import { STATUS } from '@/lib/format';
import { SITE_URL } from '@/lib/config';
import { methodName } from '@/lib/methods';

const tk = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' }).replace(/ (am|pm)$/i, (m) => m.toUpperCase());
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });

// o: order row; c: customer profile; pays: verified payments [{ method, trx_id }] (optional); greet: add a salam line
export function orderText(o, c = {}, { pays = [], greet = false, admin = true } = {}) {
  const total = o.total_bdt == null ? null : Number(o.total_bdt);
  const paid = Number(o.paid_amount || 0);
  const due = o.status === 'cancelled' || total == null ? 0 : Math.max(0, total - paid);
  const via = [...new Set(pays.filter((p) => p && p.method).map((p) => methodName(p.method) + (p.trx_id ? ` · TrxID ${p.trx_id}` : '')))].join(', ');
  const L = [];
  if (greet) L.push(`আসসালামু আলাইকুম ${c.full_name || ''}`.trim(), '');
  L.push(`🧾 অর্ডার #${o.order_no} — ${o.service_name}`);
  if (c.full_name || c.email) L.push(`👤 কাস্টমার: ${c.full_name || c.email}`);
  L.push(`📅 তারিখ: ${when(o.created_at)}`);
  if (o.page_name) L.push(`📄 ফেসবুক পেজ: ${o.page_name}`);
  if (o.budget_usd) L.push(`💵 বাজেট: $${Number(o.budget_usd)}${o.duration_days ? ` × ${o.duration_days} দিন` : ''}`);
  if (o.rate_bdt_per_usd) L.push(`💱 রেট: ৳${Number(o.rate_bdt_per_usd)} / $1`);
  if (o.run_start && o.run_end) L.push(`⏱ এড চলার সময়: ${day(o.run_start)} → ${day(o.run_end)}`);
  if (o.spent_usd != null && o.status === 'completed') L.push(`📊 খরচ হয়েছে: $${Number(o.spent_usd)}`);
  L.push(total == null ? '💰 মোট: কোটেশন বাকি' : `💰 মোট: ${tk(total)}`);
  if (total != null) {
    L.push(`✅ পরিশোধ: ${tk(paid)}${via ? ` (${via})` : ''}`);
    L.push(due > 0.009 ? `⏳ বাকি: ${tk(due)}${o.pay_later && o.due_date ? ` · শেষ তারিখ ${day(o.due_date)}` : ''}` : '✅ পুরো পরিশোধিত');
  }
  L.push(`📌 অবস্থা: ${STATUS[o.status]?.label || o.status}`);
  if (o.invoice_no) L.push(`🧾 ইনভয়েস: ${o.invoice_no}`);
  if (o.customer_note) L.push(`📝 নোট: ${String(o.customer_note).replace(/\s+/g, ' ').trim().slice(0, 200)}`);
  if (o.post_url) L.push(`🔗 পোস্ট: ${o.post_url}`);
  L.push(`🌐 বিস্তারিত: ${SITE_URL}/orders/${o.id}`);
  L.push(`📄 ইনভয়েস দেখুন: ${SITE_URL}/invoice/${o.id}`);
  L.push('— Mufti Abdus Sabur · CRM');
  return L.join('\n');
}
