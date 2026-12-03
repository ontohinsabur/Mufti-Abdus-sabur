import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import SupportForm from '@/components/SupportForm';
import SupportThread from '@/components/SupportThread';
import WaButton from '@/components/WaButton';
import { setTicketStatus } from '@/app/support/actions';
import VerifiedBadge from '@/components/VerifiedBadge';
import { threadOrders } from '@/lib/supportData';

export default async function AdminTicket({ params }) {
  const { supabase, user, profile } = await requireAdmin();
  const { id } = await params;
  const { data: t } = await supabase.from('support_tickets').select('*, profiles(id, full_name, email, phone, whatsapp, status, role)').eq('id', id).maybeSingle();
  if (!t) notFound();
  const [{ data: msgs }, { data: custOrders }] = await Promise.all([
    supabase.from('support_messages').select('*').eq('ticket_id', id).order('created_at'),
    supabase.from('orders').select('id, order_no, service_name').eq('customer_id', t.customer_id).order('created_at', { ascending: false }).limit(50),
  ]);
  const orders = await threadOrders(supabase, msgs, t.order_id);
  const c = t.profiles;
  return (
    <>
      <TopBar profile={profile} active="/admin/support" />
      <main className="wrap narrow">
        <h1>{t.subject}</h1>
        <p className="muted"><Link href={`/admin/customers/${c.id}`}>{c.full_name || c.email}<VerifiedBadge profile={c} /></Link>{t.order_id && <> · <Link href={`/admin/orders/${t.order_id}`}>সংশ্লিষ্ট অর্ডার{orders[t.order_id] ? ` #${orders[t.order_id].order_no}` : ''}</Link></>}{t.started_by === 'admin' && <> · <span className="badge running">অ্যাডমিন শুরু করেছেন</span></>}</p>
        <p style={{ display: 'flex', gap: 6 }}>
          <WaButton number={c.whatsapp || c.phone} text={`আসসালামু আলাইকুম ${c.full_name || ''}, আপনার "${t.subject}" বিষয়ে —`} />
          <form action={setTicketStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={t.status === 'open' ? 'closed' : 'open'} /><button className="btn sm ghost">{t.status === 'open' ? 'বন্ধ করুন' : 'আবার খুলুন'}</button></form>
        </p>
        <SupportThread msgs={msgs} me={user.id} orders={orders} admin />
        <SupportForm ticketId={t.id} orders={custOrders || []} />
      </main>
    </>
  );
}
