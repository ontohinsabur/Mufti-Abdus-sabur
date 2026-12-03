import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import SupportForm from '@/components/SupportForm';

export default async function NewSupport({ searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (profile.role === 'admin') redirect('/admin/support/new');
  const sp = (await searchParams) || {};
  const { data: orders } = await supabase.from('orders').select('id, order_no, service_name').order('created_at', { ascending: false }).limit(30);
  return (
    <>
      <TopBar profile={profile} active="/support" />
      <main className="wrap narrow">
        <p className="muted"><Link href="/support">‹ সাপোর্ট</Link></p>
        <h1>নতুন প্রশ্ন</h1>
        <SupportForm newTicket orders={orders || []} orderId={sp.o || ''} />
      </main>
    </>
  );
}
