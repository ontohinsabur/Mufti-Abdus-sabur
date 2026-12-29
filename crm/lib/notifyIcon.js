// নোটিফিকেশনের ধরন অনুযায়ী আইকন ও রং (বেলের প্যানেল আর হোমের তালিকা দুই জায়গায়)
export function catOf(kind = '') {
  if (/^(payment|wallet|due)/.test(kind)) return 'pay';
  if (/^(order|ad_|review)/.test(kind)) return 'order';
  return 'other';
}
export function iconOf(kind = '') {
  if (kind === 'ad_ending' || kind === 'daily_summary') return ['clock', 'warn'];
  if (kind === 'support') return ['chat', 'violet'];
  if (/^(register|approved|rejected)/.test(kind)) return ['user', 'violet'];
  if (kind === 'notice') return ['mega', 'violet'];
  const c = catOf(kind);
  if (c === 'pay') return ['pay', 'green'];
  if (c === 'order') return ['orders', 'blue'];
  return ['bell', 'blue'];
}
