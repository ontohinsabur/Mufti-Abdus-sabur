import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import { PaymentSettingsForm } from '@/components/AdminMoney';
import TelegramForm from './telegram';
import MenuOrder from './MenuOrder';
import PushToggle from '@/components/PushToggle';
import { ADMIN_MENU, orderMenu } from '@/lib/adminMenu';

const TABS = [['general', 'সাধারণ'], ['menu', 'মেনু সাজান']];

export default async function Settings({ searchParams }) {
  const { supabase, profile } = await requireAdmin();
  const tab = (await searchParams)?.tab === 'menu' ? 'menu' : 'general';
  let body;
  if (tab === 'menu') {
    const { data: m } = await supabase.from('settings').select('value').eq('key', 'admin_menu').maybeSingle();
    body = <MenuOrder items={orderMenu(m?.value?.order)} defaults={ADMIN_MENU} />;
  } else {
    const [{ data: pay }, { data: rate }, { data: tg }] = await Promise.all([
      supabase.from('settings').select('value').eq('key', 'payment').maybeSingle(),
      supabase.from('settings').select('value').eq('key', 'usd_bdt_rate').maybeSingle(),
      supabase.rpc('private_config_status'),
    ]);
    body = (<>
      <PushToggle />
      <TelegramForm status={tg} />
      <h2>পেমেন্ট সেটিং</h2><p className="muted">যেগুলো চালু করবেন, গ্রাহক অর্ডার ও পেমেন্টের সময় শুধু সেগুলোই দেখবে।</p>
      <PaymentSettingsForm v={pay?.value} rate={rate?.value} />
    </>);
  }
  return (
    <>
      <TopBar profile={profile} active="/admin/settings" />
      <main className="wrap narrow"><h1>সেটিং</h1>
        <div className="tabs">{TABS.map(([k, l]) => <Link key={k} href={k === 'general' ? '/admin/settings' : `/admin/settings?tab=${k}`} className={tab === k ? 'active' : ''}>{l}</Link>)}</div>
        {body}
      </main>
    </>
  );
}
