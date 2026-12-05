import Link from 'next/link';

// সেটিংসের সব ট্যাব (কিছু আলাদা পাতায়), শুধু অ্যাডমিন দেখেন
export const SETTINGS_TABS = [
  ['general', 'সাধারণ', '/admin/settings'], ['payment', 'পেমেন্ট সেটিং', '/admin/settings?tab=payment'], ['menu', 'মেনু সাজান', '/admin/settings?tab=menu'],
  ['access', 'এক্সেস আইডি', '/admin/settings?tab=access'], ['backup', 'ব্যাকআপ', '/admin/settings?tab=backup'], ['team', 'টিম ও পদ', '/admin/team'], ['activity', 'কার্যকলাপ', '/admin/activity'],
  ['my', 'আমার কাজ', '/admin/my'], ['notify', 'নোটিফিকেশন', '/notifications'],
];

export default function SettingsTabs({ active, title = 'সেটিং' }) {
  return (
    <>
      <h1>{title}</h1>
      <div className="tabs">{SETTINGS_TABS.map(([k, l, h]) => <Link key={k} href={h} className={active === k ? 'active' : ''}>{l}</Link>)}</div>
    </>
  );
}
