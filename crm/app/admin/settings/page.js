import Link from 'next/link';
import SettingsTabs from '@/components/SettingsTabs';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import { PaymentSettingsForm } from '@/components/AdminMoney';
import TelegramForm from './telegram';
import MenuOrder from './MenuOrder';
import { AccessForm } from '../services/forms';
import PushToggle from '@/components/PushToggle';
import { ADMIN_MENU, orderMenu } from '@/lib/adminMenu';

const TABS = [['general', 'সাধারণ'], ['payment', 'পেমেন্ট সেটিং'], ['menu', 'মেনু সাজান'], ['access', 'এক্সেস আইডি'], ['backup', 'ব্যাকআপ']];
const BACKUP = [['orders', '📦 সব অর্ডার'], ['payments', '💳 সব পেমেন্ট'], ['customers', '👥 সব কাস্টমার'], ['wallet', '👛 ব্যালেন্সের লেনদেন'], ['reviews', '⭐ রিভিউ']];

export default async function Settings({ searchParams }) {
  const { supabase, profile } = await requireAdmin('settings');
  const want = (await searchParams)?.tab;
  const tab = TABS.some(([k]) => k === want) ? want : 'general';
  let body;
  if (tab === 'menu') {
    const [{ data: m }, { data: t }] = await Promise.all([
      supabase.from('settings').select('value').eq('key', 'admin_menu').maybeSingle(),
      supabase.from('settings').select('value').eq('key', 'admin_tiles').maybeSingle(),
    ]);
    const tileDefaults = ADMIN_MENU.filter(([h]) => h !== '/admin' && h !== '/admin/support');
    const menuNow = orderMenu(m?.value?.order);
    const tilesNow = orderMenu(t?.value?.order || m?.value?.order).filter(([h]) => h !== '/admin' && h !== '/admin/support');
    body = (<>
      <MenuOrder kind="admin_menu" title="☰ সাইড মেনু" items={menuNow} defaults={ADMIN_MENU} />
      <MenuOrder kind="admin_tiles" title="⚡ হোমের দ্রুত কাজ" items={tilesNow} defaults={tileDefaults}
        hint="হোম পেজের দ্রুত কাজের ঘরগুলোর ক্রম। ⠿ ধরে টেনে বা ▲ ▼ চেপে সাজান — ওপরেরটা হোমে প্রথমে (বাম থেকে ডানে, তারপর পরের লাইনে) বসবে।" />
    </>);
  } else if (tab === 'backup') {
    body = (
      <div className="card">
        <h2>ডেটা ব্যাকআপ</h2>
        <p className="muted">যেকোনোটায় চাপ দিলে Excel-এ খোলা যায় এমন ফাইল (CSV) নেমে যাবে। মাসে অন্তত একবার নামিয়ে নিরাপদ জায়গায় রেখে দিন।</p>
        <div className="bk-grid">{BACKUP.map(([k, l]) => <a key={k} href={`/admin/export?t=${k}`} className="bk-btn">{l}<small>⬇ ডাউনলোড</small></a>)}</div>
      </div>
    );
  } else if (tab === 'access') {
    const { data: acc } = await supabase.from('settings').select('value').eq('key', 'access_id').maybeSingle();
    body = <AccessForm v={acc?.value} />;
  } else if (tab === 'payment') {
    const [{ data: pay }, { data: rate }] = await Promise.all([
      supabase.from('settings').select('value').eq('key', 'payment').maybeSingle(),
      supabase.from('settings').select('value').eq('key', 'usd_bdt_rate').maybeSingle(),
    ]);
    body = (<>
      <p className="muted" style={{ marginTop: 0 }}>যেগুলো চালু করবেন, গ্রাহক অর্ডার ও পেমেন্টের সময় শুধু সেগুলোই দেখবে।</p>
      <PaymentSettingsForm v={pay?.value} rate={rate?.value} />
    </>);
  } else {
    const { data: tg } = await supabase.rpc('private_config_status');
    body = (<>
      <PushToggle />
      <TelegramForm status={tg} />
    </>);
  }
  return (
    <>
      <TopBar profile={profile} active="/admin/settings" />
      <main className="wrap narrow">
        <SettingsTabs active={tab} />
        {body}
      </main>
    </>
  );
}
