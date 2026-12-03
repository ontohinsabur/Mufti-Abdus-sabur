import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import SupportThread from '@/components/SupportThread';
import ChatComposer from '@/components/ChatComposer';
import WaButton from '@/components/WaButton';
import VerifiedBadge from '@/components/VerifiedBadge';
import { setTicketStatus } from '@/app/support/actions';
import { threadOrders } from '@/lib/supportData';
import { initials } from '@/lib/chatTime';

export default async function AdminTicket({ params }) {
  const { supabase, user, profile } = await requireAdmin();
  const { id } = await params;
  const { data: t } = await supabase.from('support_tickets').select('*, profiles(id, full_name, email, phone, whatsapp, status, role)').eq('id', id).maybeSingle();
  if (!t) notFound();
  await supabase.rpc('support_mark_read', { p_ticket: t.id });
  const [{ data: msgs }, { data: custOrders }] = await Promise.all([
    supabase.from('support_messages').select('*').eq('ticket_id', id).order('created_at'),
    supabase.from('orders').select('id, order_no, service_name').eq('customer_id', t.customer_id).order('created_at', { ascending: false }).limit(50),
  ]);
  const orders = await threadOrders(supabase, msgs, t.order_id);
  const c = t.profiles;
  const name = c.full_name || c.email;
  return (
    <>
      <TopBar profile={profile} active="/admin/support" />
      <main className="chat-page">
        <header className="chat-head">
          <Link href="/admin/support" className="chat-back" aria-label="ফিরে যান">‹</Link>
          <Link href={`/admin/customers/${c.id}`} className="chat-av">{initials(name)}</Link>
          <div className="chat-who">
            <Link href={`/admin/customers/${c.id}`}><b>{name}<VerifiedBadge profile={c} size={14} /></b></Link>
            <small>{t.subject}{t.order_id && orders[t.order_id] ? ` · অর্ডার #${orders[t.order_id].order_no}` : ''}{t.status === 'closed' ? ' · বন্ধ' : ''}</small>
          </div>
          <WaButton number={c.whatsapp || c.phone} text={`আসসালামু আলাইকুম ${c.full_name || ''}, আপনার "${t.subject}" বিষয়ে —`} className="chat-hbtn wa" title="WhatsApp">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.8.9c.3.1.5.2.5.3.1.2.1.7-.1 1.3z" /></svg>
          </WaButton>
          <form action={setTicketStatus}>
            <input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={t.status === 'open' ? 'closed' : 'open'} />
            <button className="chat-hbtn" title={t.status === 'open' ? 'আলোচনা বন্ধ করুন' : 'আবার খুলুন'}>{t.status === 'open' ? '✓ বন্ধ' : '↺ খুলুন'}</button>
          </form>
        </header>
        <SupportThread msgs={msgs} me={user.id} orders={orders} admin otherReadAt={t.customer_read_at} />
        <ChatComposer ticketId={t.id} orders={custOrders || []} closed={t.status === 'closed'} />
      </main>
    </>
  );
}
