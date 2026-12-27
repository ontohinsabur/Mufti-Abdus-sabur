// পাতা অনুযায়ী হোয়াটসঅ্যাপের রেডি মেসেজ — অ্যাডমিন শুধু সেন্ড চাপবেন
import { SITE_URL } from '@/lib/config';
import { methodName } from '@/lib/methods';
import { orderText } from '@/lib/orderText';

const tk = (x) => '৳' + Math.round(Number(x || 0)).toLocaleString('en-US');
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });
const hi = (c) => `আসসালামু আলাইকুম${c?.full_name ? ' ' + c.full_name : ''}`;
const SIGN = '— Mufti Abdus Sabur';
const join = (L) => L.filter((x) => x !== null && x !== undefined && x !== false).join('\n');

// অর্ডারের অবস্থা অনুযায়ী প্রথম লাইন, তারপর পুরো বিবরণ
export function waOrder(o, c = {}, { pays = [] } = {}) {
  const total = o.total_bdt == null ? null : Number(o.total_bdt);
  const due = total == null || o.status === 'cancelled' ? 0 : Math.max(0, total - Number(o.paid_amount || 0));
  const name = o.page_name || o.service_name;
  const lead = {
    pending: total == null ? `আপনার অর্ডার #${o.order_no} (${name}) পেয়েছি। দাম ঠিক করে খুব শিগগির জানাচ্ছি ইনশাআল্লাহ।`
      : `আপনার অর্ডার #${o.order_no} (${name}) পেয়েছি, ধন্যবাদ।${due > 0.009 ? ` কাজ শুরু করতে ${tk(due)} পেমেন্ট করে দিন।` : ' শিগগির কাজ শুরু হবে।'}`,
    accepted: `আপনার অর্ডার #${o.order_no} (${name}) গ্রহণ করা হয়েছে। খুব শিগগির কাজ শুরু হবে ইনশাআল্লাহ।`,
    running: o.run_end ? `আলহামদুলিল্লাহ, আপনার এড চালু হয়েছে — অর্ডার #${o.order_no} (${name})। চলবে ${when(o.run_end)} পর্যন্ত।` : `আপনার অর্ডার #${o.order_no} (${name})-এর কাজ চলছে।`,
    off: `আপনার এড (অর্ডার #${o.order_no}) এখন বন্ধ রাখা হয়েছে। আবার চালু করতে চাইলে জানাবেন।`,
    completed: `আলহামদুলিল্লাহ, আপনার অর্ডার #${o.order_no} (${name}) সম্পন্ন হয়েছে। কেমন লাগলো জানালে খুশি হবো ⭐\nআবার চালাতে: ${SITE_URL}/orders/new?from=${o.id}`,
    cancelled: `আপনার অর্ডার #${o.order_no} (${name}) বাতিল করা হয়েছে। কোনো প্রশ্ন থাকলে জানাবেন।`,
  }[o.status] || `আপনার অর্ডার #${o.order_no}-এর আপডেট:`;
  return join([hi(c), '', lead, '', orderText(o, c, { pays })]);
}

// এড শেষ হচ্ছে — রিনিউ
export function waRenew(o, c = {}) {
  return join([hi(c), '', `আপনার এড (অর্ডার #${o.order_no} · ${o.page_name || o.service_name}) ${o.run_end ? when(o.run_end) + '-এ' : 'শিগগির'} শেষ হচ্ছে।`,
    'আবার চালাতে চাইলে এক চাপে অর্ডার দিন:', `${SITE_URL}/orders/new?from=${o.id}`, '', SIGN]);
}

// ইনভয়েস
export function waInvoice(o, c = {}) {
  const total = Number(o.total_bdt || 0), due = Math.max(0, total - Number(o.paid_amount || 0));
  return join([hi(c), '', `আপনার অর্ডার #${o.order_no}-এর ইনভয়েস${o.invoice_no ? ` (${o.invoice_no})` : ''}:`,
    `💰 মোট: ${tk(total)}`, due > 0.009 ? `⏳ বাকি: ${tk(due)}` : '✅ পুরো পরিশোধিত',
    `📄 ইনভয়েস দেখুন / ডাউনলোড: ${SITE_URL}/invoice/${o.id}`, '', SIGN]);
}

// পেমেন্ট — যাচাই, অপেক্ষা বা বাতিল
export function waPayment(p, c = {}) {
  const ords = (p.payment_allocations || []).map((a) => `#${a.orders?.order_no}`).filter((x) => x !== '#undefined').join(', ');
  const m = `${methodName(p.method)}${p.trx_id ? ` · TrxID ${p.trx_id}` : ''}`;
  const lead = p.status === 'verified' ? `আপনার ${tk(p.amount)} পেমেন্ট পেয়েছি, ধন্যবাদ ✅`
    : p.status === 'rejected' ? `আপনার ${tk(p.amount)} পেমেন্টটি মেলানো যায়নি ❌ দয়া করে TrxID ও নম্বর আবার দেখে জানাবেন।`
    : `আপনার ${tk(p.amount)} পেমেন্টের তথ্য পেয়েছি, যাচাই করা হচ্ছে।`;
  return join([hi(c), '', lead, `💳 ${m}`, ords && `📦 অর্ডার: ${ords}`, p.status === 'verified' && `🧾 হিসাব দেখুন: ${SITE_URL}/ledger`, '', SIGN]);
}

// বকেয়া রিমাইন্ডার — প্রতি অর্ডার আলাদা লাইনে: নম্বর · পেজের নাম · ডলার (খরচের হিসাব থাকলে আসল খরচ, নাহলে বাজেট) · বাকি টাকা
// পেজের নামের প্রথম ৩ শব্দ, শেষের ... বা চিহ্ন বাদ
const shortPage = (s) => (s || '').trim().split(/\s+/).slice(0, 3).join(' ').replace(/[\s.…,|·–-]+$/, '');
const dueLine = (o) => {
  const u = Number(o.spent_usd ?? o.budget_usd);
  const left = o.remaining ?? Number(o.total_bdt || 0) - Number(o.paid_amount || 0);
  return [`#${o.order_no}`, shortPage(o.page_name), u > 0 && `$${+u.toFixed(2)}`, tk(left)].filter(Boolean).join(' · ');
};
export function waDue(c = {}, { amount, orders = [], dueDate } = {}) {
  const late = dueDate && new Date(dueDate) < new Date();
  const n = orders.length;
  return join([hi(c), '',
    ...(n ? [`আপনার ${n}টি অর্ডারের পেমেন্ট বাকি আছে:`, '', ...orders.map(dueLine), '', `মোট বাকি: *${tk(amount)}*`] : [`আপনার মোট *${tk(amount)}* বাকি আছে।`]),
    dueDate && `শেষ তারিখ: ${day(dueDate)}${late ? ' (পেরিয়ে গেছে)' : ''}`, '',
    late ? 'অনুগ্রহ করে আজকের মধ্যে পরিশোধ করুন:' : 'অনুগ্রহ করে দ্রুত পরিশোধ করুন:', `${SITE_URL}/payments`, '', SIGN]);
}

// কাস্টমার প্রোফাইল থেকে — বকেয়া থাকলে সেটা, না থাকলে সাধারণ শুভেচ্ছা
export function waCustomer(c = {}, { due = 0, running = 0 } = {}) {
  if (due > 0.009) return waDue(c, { amount: due });
  return join([hi(c), '', running ? `আপনার ${running}টি এড এখন চলছে আলহামদুলিল্লাহ। কোনো প্রয়োজন হলে জানাবেন।` : 'কেমন আছেন? নতুন কোনো এড বা প্রমোশন চালাতে চাইলে জানাবেন, আমরা সাহায্য করবো ইনশাআল্লাহ।',
    `🌐 অর্ডার করুন: ${SITE_URL}/orders/new`, '', SIGN]);
}

// নতুন কাস্টমার অনুমোদন
export function waApproved(c = {}) {
  return join([hi(c), '', 'আপনার MAS CRM অ্যাকাউন্ট অনুমোদন করা হয়েছে ✅ এখন থেকে সরাসরি অর্ডার দিতে পারবেন।', `🌐 ${SITE_URL}/orders/new`, '', SIGN]);
}

// সাপোর্ট চ্যাট থেকে
export function waSupport(c = {}, ticketId) {
  return join([hi(c), '', 'আপনার মেসেজের উত্তর CRM-এর সাপোর্টে দিয়েছি, একবার দেখে নিন:', `${SITE_URL}/support${ticketId ? '/' + ticketId : ''}`, '', SIGN]);
}

// ব্যালেন্স থেকে টাকা তোলার অনুরোধ
export function waWallet(r, c = {}) {
  const lead = r.status === 'done' || r.status === 'approved' ? `আপনার ${tk(r.amount)} টাকা পাঠিয়ে দেওয়া হয়েছে ✅${r.trx_id ? ` TrxID ${r.trx_id}` : ''}`
    : r.status === 'rejected' ? `আপনার ${tk(r.amount)} টাকা তোলার অনুরোধটি এখন সম্পন্ন করা যায়নি।`
    : `আপনার ${tk(r.amount)} টাকা তোলার অনুরোধ পেয়েছি, শিগগির পাঠিয়ে দিচ্ছি ইনশাআল্লাহ।`;
  return join([hi(c), '', lead, `👛 ব্যালেন্স দেখুন: ${SITE_URL}/wallet`, '', SIGN]);
}
