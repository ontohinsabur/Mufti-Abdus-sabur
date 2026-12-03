import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import ChatList from '@/components/ChatList';
import WaButton from '@/components/WaButton';

export default async function Support() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (profile.role === 'admin') redirect('/admin/support');
  const [{ data: tickets }, { data: biz }, { data: adminSeen }] = await Promise.all([
    supabase.from('support_tickets').select('*').order('last_message_at', { ascending: false }),
    supabase.from('settings').select('value').eq('key', 'business').maybeSingle(),
    supabase.rpc('admin_last_seen'),
  ]);
  return (
    <>
      <TopBar profile={profile} active="/support" />
      <main className="wrap narrow chat-index">
        <div className="chat-index-h">
          <h1>সাপোর্ট</h1>
          <Link href="/support/new" className="chat-new" title="নতুন প্রশ্ন">✎<span>নতুন প্রশ্ন</span></Link>
        </div>
        <div className="chat-help">
          <span>যেকোনো প্রশ্ন বা সমস্যা লিখুন — উত্তর এলে নোটিফিকেশন পাবেন।</span>
          <WaButton number={biz?.value?.phone} business={false} label="WhatsApp" className="chat-wa" />
        </div>
        <ChatList tickets={tickets || []} me={user.id} base="/support" adminSeen={adminSeen} empty="এখনো কোনো আলোচনা নেই। ওপরের “নতুন প্রশ্ন” চেপে শুরু করুন।" />
      </main>
    </>
  );
}
