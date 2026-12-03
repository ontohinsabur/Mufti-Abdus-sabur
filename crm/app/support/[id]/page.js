import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import SupportThread from '@/components/SupportThread';
import ChatComposer from '@/components/ChatComposer';
import { threadOrders } from '@/lib/supportData';

export default async function Ticket({ params }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { id } = await params;
  if (profile.role === 'admin') redirect(`/admin/support/${id}`);
  const { data: t } = await supabase.from('support_tickets').select('*').eq('id', id).maybeSingle();
  if (!t) notFound();
  await supabase.rpc('support_mark_read', { p_ticket: t.id });
  const [{ data: msgs }, { data: myOrders }] = await Promise.all([
    supabase.from('support_messages').select('*').eq('ticket_id', id).order('created_at'),
    supabase.from('orders').select('id, order_no, service_name').order('created_at', { ascending: false }).limit(30),
  ]);
  const orders = await threadOrders(supabase, msgs, t.order_id);
  return (
    <>
      <TopBar profile={profile} active="/support" />
      <main className="chat-page">
        <header className="chat-head">
          <Link href="/support" className="chat-back" aria-label="ফিরে যান">‹</Link>
          <span className="chat-av brand">m</span>
          <div className="chat-who">
            <b>MAS সাপোর্ট</b>
            <small>{t.subject}{t.order_id && orders[t.order_id] ? ` · অর্ডার #${orders[t.order_id].order_no}` : ''}</small>
          </div>
        </header>
        <SupportThread msgs={msgs} me={user.id} orders={orders} otherReadAt={t.admin_read_at} />
        <ChatComposer ticketId={t.id} orders={myOrders || []} />
      </main>
    </>
  );
}
