import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import SupportForm from '@/components/SupportForm';
import SupportThread from '@/components/SupportThread';
import Link from 'next/link';
import { threadOrders } from '@/lib/supportData';

export default async function Ticket({ params }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { id } = await params;
  if (profile.role === 'admin') redirect(`/admin/support/${id}`);
  const { data: t } = await supabase.from('support_tickets').select('*').eq('id', id).maybeSingle();
  if (!t) notFound();
  const [{ data: msgs }, { data: myOrders }] = await Promise.all([
    supabase.from('support_messages').select('*').eq('ticket_id', id).order('created_at'),
    supabase.from('orders').select('id, order_no, service_name').order('created_at', { ascending: false }).limit(30),
  ]);
  const orders = await threadOrders(supabase, msgs, t.order_id);
  return (
    <>
      <TopBar profile={profile} active="/support" />
      <main className="wrap narrow">
        <h1>{t.subject}</h1>
        <p className="muted"><Link href="/support">‹ সব আলোচনা</Link>{t.order_id && orders[t.order_id] && <> · <Link href={`/orders/${t.order_id}`}>অর্ডার #{orders[t.order_id].order_no}</Link></>}</p>
        <SupportThread msgs={msgs} me={user.id} orders={orders} />
        <SupportForm ticketId={t.id} orders={myOrders || []} />
      </main>
    </>
  );
}
