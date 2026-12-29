import { isStaff } from '@/lib/perms';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import SupportThread from '@/components/SupportThread';
import ChatComposer from '@/components/ChatComposer';
import { threadOrders } from '@/lib/supportData';
import { presence } from '@/lib/chatTime';

export default async function Ticket({ params, searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { id } = await params;
  const pre = ((await searchParams) || {}).o || '';
  if (isStaff(profile)) redirect(`/admin/support/${id}`);
  const { data: t } = await supabase.from('support_tickets').select('*').eq('id', id).maybeSingle();
  if (!t) redirect('/support'); // ২৪ ঘণ্টা পর মুছে গেছে
  await Promise.all([
    supabase.rpc('support_mark_read', { p_ticket: t.id }),
    // এই আলোচনার নোটিফিকেশনগুলোও পড়া হয়েছে ধরা
    supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).eq('url', `/support/${t.id}`).is('read_at', null),
  ]);
  const [{ data: msgs }, { data: myOrders }, { data: adminSeen }, { data: showSet }] = await Promise.all([
    supabase.from('support_messages').select('*').eq('ticket_id', id).order('created_at'),
    supabase.from('orders').select('id, order_no, service_name').order('created_at', { ascending: false }).limit(30),
    supabase.rpc('admin_last_seen'),
    supabase.from('settings').select('value').eq('key', 'support_show_staff').maybeSingle(),
  ]);
  const st = presence(adminSeen);
  const orders = await threadOrders(supabase, msgs, t.order_id);
  return (
    <>
      <TopBar profile={profile} active="/support" />
      <main className="chat-page">
        <header className="chat-head">
          <Link href="/support" className="chat-back" aria-label="ফিরে যান">‹</Link>
          <span className={`chat-av brand ${st.online ? 'on' : 'off'}`}>m</span>
          <div className="chat-who">
            <b>MAS সাপোর্ট</b>
            <small className={st.online ? 'is-on' : ''}>{st.online ? 'অ্যাডমিন অনলাইনে আছেন' : st.text}</small>
          </div>
        </header>
        <p className="chat-exp">🕒 শেষ মেসেজের ২৪ ঘণ্টা পর আলোচনা নিজে থেকে মুছে যায়।</p>
        <SupportThread msgs={msgs} me={user.id} orders={orders} otherReadAt={t.admin_read_at} showStaff={showSet?.value === true} />
        <ChatComposer ticketId={t.id} orders={myOrders || []} initialOrder={pre} />
      </main>
    </>
  );
}
