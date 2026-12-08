// SMS লেনদেন (Android অ্যাপ থেকে আসা bKash/Nagad/Rocket/Upay/TallyPay SMS) — নাম ও মিলানোর সাহায্যকারী
export const SMS_PROVIDER = { bkash: 'বিকাশ', nagad: 'নগদ', rocket: 'রকেট', upay: 'উপায়', tallypay: 'টালি পে', other: 'অন্যান্য' };
export const SMS_TYPE = {
  received: 'টাকা এসেছে', cashin: 'ক্যাশ ইন', sent: 'সেন্ড মানি', payment: 'পেমেন্ট', cashout: 'ক্যাশ আউট', other: 'অন্যান্য',
};
// টাকা ঢুকেছে এমন ধরন
export const INCOMING = ['received', 'cashin'];

export const normTrx = (t) => String(t || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();

// payments তালিকার TrxID-গুলো SMS-এর সাথে মিলিয়ে দেখে: { [paymentId]: { state, sms } }
// state: 'ok' (TrxID ও টাকা মিলেছে) | 'amount' (TrxID মিলেছে, টাকা মেলেনি) | 'none' (SMS পাওয়া যায়নি)
export async function smsMatches(supabase, payments) {
  const list = (payments || []).filter((p) => p.trx_id && p.method !== 'cash' && p.method !== 'wallet');
  const trx = [...new Set(list.map((p) => normTrx(p.trx_id)).filter(Boolean))];
  if (!trx.length) return {};
  const { data, error } = await supabase.from('sms_transactions').select('trx_id, amount, provider, txn_type, counterparty, sms_at').in('trx_id', trx);
  if (error) return {};
  const by = Object.fromEntries((data || []).map((s) => [s.trx_id, s]));
  const out = {};
  list.forEach((p) => {
    const s = by[normTrx(p.trx_id)];
    if (!s) out[p.id] = { state: 'none' };
    else out[p.id] = { state: Math.trunc(Number(s.amount)) === Math.trunc(Number(p.amount)) && INCOMING.includes(s.txn_type) ? 'ok' : 'amount', sms: s }; // পয়সা ধরা হয় না
  });
  return out;
}
