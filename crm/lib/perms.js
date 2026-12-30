// Mirrors SQL role_has_perm(). অ্যাডমিন সব পারেন; ম্যানেজার ও সহকারীর নির্দিষ্ট অনুমতি।
export const ROLE_LABEL = { admin: 'অ্যাডমিন', manager: 'ম্যানেজার', assistant: 'সহকারী', customer: 'কাস্টমার' };

export const PERMS = {
  manager: ['orders.view', 'orders.manage', 'orders.status', 'orders.unused', 'pay.verify', 'pay.record', 'customers.view', 'customers.approve', 'customers.edit', 'customers.contact', 'support', 'reports', 'sms', 'notices'],
  assistant: ['orders.view', 'orders.status', 'customers.view', 'support'],
};

export const PERM_LABEL = {
  'orders.view': 'অর্ডার দেখা', 'orders.manage': 'অর্ডার তৈরি/এডিট/দাম', 'orders.status': 'অর্ডারের স্ট্যাটাস বদল',
  'orders.unused': 'অব্যবহৃত বাজেট ব্যালেন্সে ফেরত', 'pay.verify': 'পেমেন্ট যাচাই', 'pay.record': 'পেমেন্ট রেকর্ড',
  'customers.view': 'কাস্টমার দেখা', 'customers.approve': 'কাস্টমার অনুমোদন', 'customers.edit': 'কাস্টমার এডিট',
  'customers.contact': 'কাস্টমারের ফোন/হোয়াটসঅ্যাপ', support: 'সাপোর্ট চ্যাট', reports: 'রিপোর্ট ও খাতা', sms: 'SMS লেনদেন', notices: 'বিজ্ঞপ্তি',
};
// শুধু অ্যাডমিন: বাতিল, নগদ ফেরত, ব্যালেন্স সমন্বয়/টাকা পাঠানো, সার্ভিস ও দাম, কাস্টম রেট, সেটিংস, টিম

export const isStaffRole = (r) => r === 'admin' || r === 'manager' || r === 'assistant';
export const isStaff = (p) => !!p && isStaffRole(p.role) && (p.role === 'admin' || p.staff_active !== false);
export const isSuper = (p) => !!p && p.role === 'admin';
export function can(p, perm) {
  if (!isStaff(p)) return false;
  if (p.role === 'admin' || !perm) return true;
  return (PERMS[p.role] || []).includes(perm);
}

// admin menu link → perm needed (missing = any staff)
export const MENU_PERM = {
  '/admin/orders/new': 'orders.manage', '/admin/orders': 'orders.view', '/admin/payments': 'pay.verify', '/admin/payments?tab=record': 'pay.record',
  '/admin/customers': 'customers.view', '/admin/pages': 'customers.edit', '/admin/pay-later': 'reports', '/admin/invoices': 'orders.view', '/admin/rates': 'rates',
  '/admin/ledger': 'reports', '/admin/wallet': 'wallet', '/admin/sms': 'sms', '/admin/support': 'support', '/admin/reports': 'reports',
  '/admin/services': 'services', '/admin/notices': 'notices', '/admin/settings': 'settings', '/admin/team': 'team', '/admin/activity': 'team',
};
export const menuFor = (p, list) => list.filter((m) => can(p, MENU_PERM[m[0]]));
