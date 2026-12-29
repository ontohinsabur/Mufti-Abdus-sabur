import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import SoundGuide from '@/components/SoundGuide';
import TelegramCard from '@/components/TelegramCard';
import SettingsTabs from '@/components/SettingsTabs';

// শুধু নোটিফিকেশনের সেটিং; তালিকা /notifications/all-এ
export default async function NotificationSettings() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { data: tg } = profile?.role === 'customer' ? await supabase.rpc('tg_link_status') : { data: null };
  return (
    <>
      <TopBar profile={profile} active={profile?.role === 'admin' ? '/admin/settings' : '/notifications/all'} />
      <main className="wrap narrow">
        {profile?.role === 'admin' ? <SettingsTabs active="notify" /> : <h1>নোটিফিকেশন সেটিং</h1>}
        <SoundGuide />
        {profile?.role === 'customer' && <TelegramCard status={tg} />}
      </main>
    </>
  );
}
