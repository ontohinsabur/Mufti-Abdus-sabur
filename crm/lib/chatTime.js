// চ্যাটের সময় দেখানো (ঢাকার সময়)
const TZ = 'Asia/Dhaka';
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });

export const chatClock = (d) => new Date(d).toLocaleTimeString('bn-BD', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });

// তালিকায়: আজ হলে শুধু সময়, গতকাল, এই সপ্তাহে বারের নাম, নইলে তারিখ
export function chatListTime(d) {
  if (!d) return '';
  const now = Date.now();
  const k = dayKey(d);
  if (k === dayKey(now)) return chatClock(d);
  if (k === dayKey(now - 86400000)) return 'গতকাল';
  if (now - new Date(d).getTime() < 6 * 86400000) return new Date(d).toLocaleDateString('bn-BD', { timeZone: TZ, weekday: 'long' });
  return new Date(d).toLocaleDateString('bn-BD', { timeZone: TZ, day: 'numeric', month: 'short' });
}

// বার্তার মাঝে দিনের বিভাজক
export function chatDay(d) {
  const now = Date.now();
  const k = dayKey(d);
  if (k === dayKey(now)) return 'আজ';
  if (k === dayKey(now - 86400000)) return 'গতকাল';
  return new Date(d).toLocaleDateString('bn-BD', { timeZone: TZ, day: 'numeric', month: 'long', year: 'numeric' });
}
export { dayKey };

export const initials = (s) => {
  const w = String(s || '?').trim().split(/\s+/);
  return ((w[0]?.[0] || '') + (w[1]?.[0] || '')).toUpperCase() || '?';
};

// অনলাইন অবস্থা: শেষ ২.৫ মিনিটের মধ্যে সক্রিয় থাকলে অনলাইন
export function presence(ts) {
  if (!ts) return { online: false, text: 'অফলাইন' };
  const ms = Date.now() - new Date(ts).getTime();
  if (ms < 150000) return { online: true, text: 'অনলাইন' };
  const m = Math.round(ms / 60000);
  const bn = (n) => Number(n).toLocaleString('bn-BD');
  if (m < 60) return { online: false, text: `শেষ সক্রিয় ${bn(m)} মিনিট আগে` };
  const h = Math.round(m / 60);
  if (h < 24) return { online: false, text: `শেষ সক্রিয় ${bn(h)} ঘণ্টা আগে` };
  return { online: false, text: `শেষ সক্রিয় ${chatListTime(ts)}` };
}
