// Every admin page, in the default sidebar order. The order can be changed in Settings → "মেনু সাজান".
export const ADMIN_MENU = [
  ['/admin', 'হোম', 'home'],
  ['/admin/orders/new', 'নতুন অর্ডার', 'plus'],
  ['/admin/orders', 'অর্ডার', 'orders'],
  ['/admin/my', 'আমার কাজ', 'check'],
  ['/admin/payments', 'পেমেন্ট', 'pay'],
  ['/admin/payments?tab=record', 'একসাথে পেমেন্ট', 'check'],
  ['/admin/customers', 'কাস্টমার', 'users'],
  ['/admin/pay-later', 'বাকি (Pay Later)', 'clock'],
  ['/admin/invoices', 'ইনভয়েস', 'invoice'],
  ['/admin/rates', 'কাস্টম রেট', 'tag'],
  ['/admin/ledger', 'হিসাবের খাতা', 'book'],
  ['/admin/wallet', 'ব্যালেন্স ও ফেরত', 'wallet'],
  ['/admin/sms', 'SMS লেনদেন', 'phone'],
  ['/admin/support', 'সাপোর্ট', 'chat'],
  ['/notifications', 'নোটিফিকেশন', 'bell'],
  ['/admin/reports', 'রিপোর্ট', 'chart'],
  ['/admin/services', 'সার্ভিস ও দাম', 'tag'],
  ['/admin/notices', 'বিজ্ঞপ্তি', 'mega'],
  ['/admin/team', 'টিম ও পদ', 'users'],
  ['/admin/activity', 'কার্যকলাপ', 'clock'],
  ['/admin/settings', 'সেটিংস', 'gear'],
];

// saved order first (links that no longer exist are dropped), then any new links in default order
// old links that were renamed, so a saved order keeps their place
const RENAMED = { '/admin/services#access': '/admin/settings?tab=access', '/admin/customers?status=approved': ['/admin/rates', '/admin/ledger'] };

export function orderMenu(order) {
  const by = Object.fromEntries(ADMIN_MENU.map((m) => [m[0], m]));
  const seen = new Set();
  const out = [];
  (Array.isArray(order) ? order : []).flatMap((h) => RENAMED[h] || h).forEach((h) => { if (by[h] && !seen.has(h)) { seen.add(h); out.push(by[h]); } });
  ADMIN_MENU.forEach((m) => { if (!seen.has(m[0])) out.push(m); });
  return out;
}
