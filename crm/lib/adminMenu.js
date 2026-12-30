// Every admin page, in the default sidebar order. The order can be changed in Settings → "মেনু সাজান".
export const ADMIN_MENU = [
  ['/admin', 'হোম', 'home'],
  ['/admin/orders/new', 'নতুন অর্ডার', 'plus'],
  ['/admin/orders', 'অর্ডার', 'orders'],
  ['/admin/payments', 'পেমেন্ট', 'pay'],
  ['/admin/payments?tab=record', 'একসাথে পেমেন্ট', 'check'],
  ['/admin/customers', 'কাস্টমার', 'users'],
  ['/admin/pages', 'পেজ', 'flag'],
  ['/admin/pay-later', 'বাকি (Pay Later)', 'clock'],
  ['/admin/invoices', 'ইনভয়েস', 'invoice'],
  ['/admin/rates', 'কাস্টম রেট', 'tag'],
  ['/admin/ledger', 'হিসাবের খাতা', 'book'],
  ['/admin/wallet', 'ব্যালেন্স ও ফেরত', 'wallet'],
  ['/admin/sms', 'SMS লেনদেন', 'phone'],
  ['/admin/support', 'সাপোর্ট', 'chat'],
  ['/admin/reports', 'রিপোর্ট', 'chart'],
  ['/admin/services', 'সার্ভিস ও দাম', 'tag'],
  ['/admin/notices', 'বিজ্ঞপ্তি', 'mega'],
  ['/admin/settings', 'সেটিংস', 'gear'],
];

// শুধু কম্পিউটারের সাইড মেনুতে দেখায় (ফোনের মেনু ও হোমের ঘরে নয়)
export const DESKTOP_ONLY = ['/admin/pages'];

// saved order first (links that no longer exist are dropped), then any new links in default order
// old links that were renamed, so a saved order keeps their place
const RENAMED = { '/admin/services#access': '/admin/settings?tab=access', '/admin/customers?status=approved': ['/admin/rates', '/admin/ledger'] };

export function orderMenu(order) {
  const by = Object.fromEntries(ADMIN_MENU.map((m) => [m[0], m]));
  const seen = new Set();
  const out = [];
  (Array.isArray(order) ? order : []).flatMap((h) => RENAMED[h] || h).forEach((h) => { if (by[h] && !seen.has(h)) { seen.add(h); out.push(by[h]); } });
  // সাজানো তালিকায় নেই এমন নতুন অপশন শেষে নয়, নিজের স্বাভাবিক জায়গায় বসে:
  // ডিফল্ট ক্রমে তার পরে যেটা আসে, সেটার ঠিক আগে (যেমন SMS → সাপোর্টের আগে, সেটিংস সবসময় নিচে থাকে)
  ADMIN_MENU.forEach((m, i) => {
    if (seen.has(m[0])) return;
    seen.add(m[0]);
    const next = ADMIN_MENU.slice(i + 1).find((x) => out.includes(x));
    if (next) out.splice(out.indexOf(next), 0, m); else out.push(m);
  });
  return out;
}
