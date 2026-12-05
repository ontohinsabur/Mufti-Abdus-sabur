import Link from 'next/link';
import Tile from '@/components/Tile';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import { PaymentSettingsForm } from '@/components/AdminMoney';
import TelegramForm from './telegram';
import MenuOrder from './MenuOrder';
import { AccessForm } from '../services/forms';
import PushToggle from '@/components/PushToggle';
import { ADMIN_MENU, orderMenu } from '@/lib/adminMenu';

const TABS = [['general', 'সাধারণ'], ['payment', 'পেমেন্ট সেটিং'], ['menu', 'মেনু সাজান'], ['access', 'এক্সেস আইডি']];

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
    const tileDefaults = ADMIN_MENU.filter(([h]) => h !== '/admin');
    const menuNow = orderMenu(m?.value?.order);
    const tilesNow = orderMenu(t?.value?.order || m?.value?.order).filter(([h]) => h !== '/admin');
    body = (<>
      <MenuOrder kind="admin_menu" title="☰ সাইড মেনু" items={menuNow} defaults={ADMIN_MENU} />
      <MenuOrder kind="admin_tiles" title="⚡ হোমের দ্রুত কাজ" items={tilesNow} defaults={tileDefaults}
        hint="হোম পেজের দ্রুত কাজের ঘরগুলোর ক্রম। ⠿ ধরে টেনে বা ▲ ▼ চেপে সাজান — ওপরেরটা হোমে প্রথমে (বাম থেকে ডানে, তারপর পরের লাইনে) বসবে।" />
    </>);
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
      <main className="wrap narrow"><h1>সেটিং</h1>
        <div className="tabs">{TABS.map(([k, l]) => <Link key={k} href={k === 'general' ? '/admin/settings' : `/admin/settings?tab=${k}`} className={tab === k ? 'active' : ''}>{l}</Link>)}</div>
        <div className="tiles set-more">{[["/admin/team", "টিম ও পদ", "users", "violet"], ["/admin/activity", "কার্যকলাপ", "clock", "indigo"], ["/admin/my", "আমার কাজ", "check", "blue"], ["/notifications", "নোটিফিকেশন", "bell", "orange"]].map(([h, l, i, t]) => <Tile key={h} href={h} label={l} icon={i} tone={t} />)}</div>
        {body}
      </main>
    </>
  );
}
