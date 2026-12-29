import { isStaff } from '@/lib/perms';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import SupportForm from '@/components/SupportForm';

export default async function NewSupport({ searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin/support/new');
  const sp = (await searchParams) || {};
  const { data: mine } = await supabase.from('support_tickets').select('id').eq('customer_id', user.id).maybeSingle();
  if (mine) redirect(`/support/${mine.id}${sp.o ? `?o=${sp.o}` : ''}`);
  const { data: orders } = await supabase.from('orders').select('id, order_no, service_name').order('created_at', { ascending: false }).limit(30);
  return (
    <>
      <TopBar profile={profile} active="/support" />
      <main className="wrap narrow">
        <p className="muted"><Link href="/support">‹ সাপোর্ট</Link></p>
        <h1>সাপোর্টে মেসেজ দিন</h1>
        <p className="muted">🕒 শেষ মেসেজের ২৪ ঘণ্টা পর আলোচনা নিজে থেকে মুছে যায়।</p>
        <SupportForm newTicket orders={orders || []} orderId={sp.o || ''} />
      </main>
    </>
  );
}
