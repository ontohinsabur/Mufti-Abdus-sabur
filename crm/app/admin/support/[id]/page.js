import WaIcon from '@/components/WaIcon';
import Avatar from '@/components/Avatar';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import SupportThread from '@/components/SupportThread';
import ChatComposer from '@/components/ChatComposer';
import WaButton from '@/components/WaButton';
import { waSupport } from '@/lib/waText';
import VerifiedBadge from '@/components/VerifiedBadge';
import { setTicketStatus } from '@/app/support/actions';
import { threadOrders } from '@/lib/supportData';
import { initials, presence } from '@/lib/chatTime';

export default async function AdminTicket({ params, searchParams }) {
  const { supabase, user, profile } = await requireAdmin('support');
  const { id } = await params;
  const pre = ((await searchParams) || {}).o || '';
  const { data: t } = await supabase.from('support_tickets').select('*, profiles(id, full_name, email, phone, whatsapp, status, role, avatar_url)').eq('id', id).maybeSingle();
  if (!t) redirect('/admin/support'); // ২৪ ঘণ্টা পর মুছে গেছে
  await Promise.all([
    supabase.rpc('support_mark_read', { p_ticket: t.id }),
    // এই আলোচনার নোটিফিকেশনগুলোও পড়া হয়েছে ধরা
    supabase.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', user.id).eq('url', `/admin/support/${t.id}`).is('read_at', null),
  ]);
  const [{ data: msgs }, { data: custOrders }, { data: pres }, { data: replies }] = await Promise.all([
    supabase.from('support_messages').select('*').eq('ticket_id', id).order('created_at'),
    supabase.from('orders').select('id, order_no, service_name').eq('customer_id', t.customer_id).order('created_at', { ascending: false }).limit(50),
    supabase.from('presence').select('last_seen_at').eq('user_id', t.customer_id).maybeSingle(),
    supabase.from('quick_replies').select('id, title, body').order('sort').order('id'),
  ]);
  const st = presence(pres?.last_seen_at);
  const orders = await threadOrders(supabase, msgs, t.order_id);
  const c = t.profiles;
  const name = c.full_name || c.email;
  return (
    <>
      <TopBar profile={profile} active="/admin/support" />
      <main className="chat-page">
        <header className="chat-head">
          <Link href="/admin/support" className="chat-back" aria-label="ফিরে যান">‹</Link>
          <Link href={`/admin/customers/${c.id}`} className="chat-av-link"><Avatar src={c.avatar_url} text={initials(name)} className={`chat-av ${st.online ? 'on' : 'off'}`} /></Link>
          <div className="chat-who">
            <Link href={`/admin/customers/${c.id}`}><b>{name}<VerifiedBadge profile={c} size={14} /></b></Link>
            <small className={st.online ? 'is-on' : ''}>{st.text}</small>
          </div>
          <details className="chat-menu">
            <summary aria-label="আরও">⋮</summary>
            <div className="chat-menu-pop">
              <Link href={`/admin/customers/${c.id}`}>👤 কাস্টমারের প্রোফাইল</Link>
              <WaButton number={c.whatsapp || c.phone} text={waSupport(c, t.id)} className="" title="WhatsApp"><WaIcon size={18} /> WhatsApp-এ মেসেজ</WaButton>
              <form action={setTicketStatus}>
                <input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={t.status === 'open' ? 'closed' : 'open'} />
                <button>{t.status === 'open' ? '✓ আলোচনা বন্ধ করুন' : '↺ আলোচনা আবার খুলুন'}</button>
              </form>
            </div>
          </details>
        </header>
        <p className="chat-exp">🕒 শেষ মেসেজের ২৪ ঘণ্টা পর আলোচনা নিজে থেকে মুছে যায়।</p>
        <SupportThread msgs={msgs} me={user.id} orders={orders} admin otherReadAt={t.customer_read_at} customerId={t.customer_id} />
        <ChatComposer ticketId={t.id} orders={custOrders || []} closed={t.status === 'closed'} initialOrder={pre} replies={replies || []} customerName={c.full_name || ''} />
      </main>
    </>
  );
}
