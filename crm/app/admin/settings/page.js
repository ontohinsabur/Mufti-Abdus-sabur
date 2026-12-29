import Link from 'next/link';
import SettingsTabs from '@/components/SettingsTabs';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import { PaymentSettingsForm } from '@/components/AdminMoney';
import TelegramForm from './telegram';
import MenuOrder from './MenuOrder';
import { AccessForm } from '../services/forms';
import { HealthList } from '@/components/WorkType';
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
    const { data: m } = await supabase.from('settings').select('value').eq('key', 'admin_menu').maybeSingle();
    const menuNow = orderMenu(m?.value?.order);
    body = (<>
      <MenuOrder kind="admin_menu" title="☰ মেনুর ক্রম (সাইড মেনু ও হোম)" items={menuNow} defaults={ADMIN_MENU}
        hint="এই একটা ক্রমই সাইড মেনু আর হোমের দ্রুত কাজের ঘর, দুই জায়গায় খাটে — একটায় বদলালে অন্যটাও বদলায়। ⠿ ধরে টেনে বা ▲ ▼ চেপে সাজান, তারপর সংরক্ষণ করুন। (হোমে 'হোম' ও 'সাপোর্ট' ঘর থাকে না; সাপোর্টের জায়গায় SMS লেনদেন বসে।)" />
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
    const [{ data: acc }, { data: custs }] = await Promise.all([
      supabase.from('settings').select('key, value').in('key', ['access_id', 'access_id_health']),
      supabase.from('profiles').select('id, full_name, email, phone, whatsapp, work_type').eq('role', 'customer').eq('status', 'approved').order('full_name'),
    ]);
    const by = Object.fromEntries((acc || []).map((x) => [x.key, x.value]));
    body = <><AccessForm v={by.access_id} /><AccessForm v={by.access_id_health} type="health" /><HealthList customers={custs || []} /></>;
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
