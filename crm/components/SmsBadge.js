// পেমেন্টের পাশে ছোট চিহ্ন: ফোনে আসা SMS-এর সাথে TrxID মিলেছে কিনা
const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export default function SmsBadge({ m }) {
  if (!m) return null;
  if (m.state === 'ok') return <span className="sms-badge ok" title="ফোনে আসা SMS-এ এই TrxID ও টাকার পরিমাণ পাওয়া গেছে">✓ SMS-এ মিলেছে</span>;
  if (m.state === 'amount') return <span className="sms-badge warn" title="TrxID পাওয়া গেছে, কিন্তু টাকার পরিমাণ বা ধরন মেলেনি">⚠ SMS-এ {money(m.sms?.amount)} এসেছে</span>;
  return <span className="sms-badge mute" title="এখনো এই TrxID-এর কোনো SMS আসেনি">SMS পাওয়া যায়নি</span>;
}
