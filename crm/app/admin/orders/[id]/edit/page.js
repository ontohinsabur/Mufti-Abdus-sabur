import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import EditOrderForm from '@/components/EditOrderForm';
import { bnNum } from '@/lib/format';

export default async function AdminEditOrder({ params }) {
  const { supabase, profile } = await requireAdmin();
  const { id } = await params;
  const { data: o } = await supabase.from('orders').select('*').eq('id', id).maybeSingle();
  if (!o) notFound();
  if (!['pending', 'accepted'].includes(o.status)) redirect(`/admin/orders/${id}`);
  const { data: pages } = await supabase.from('facebook_pages').select('id, name').eq('customer_id', o.customer_id).eq('archived', false).order('name');
  return (
    <>
      <TopBar profile={profile} active="/admin/orders" />
      <main className="wrap narrow">
        <Link href={`/admin/orders/${id}`} className="od-back">‹ অর্ডার #{bnNum(o.order_no)}</Link>
        <h1>অর্ডার এডিট</h1>
        <p className="muted">{o.service_name} · অ্যাডমিন হিসেবে পেমেন্ট হয়ে গেলেও বাজেট বদলাতে পারবেন — বকেয়া/অতিরিক্ত নিজে থেকে হিসাব হবে।</p>
        <EditOrderForm order={o} pages={pages || []} moneyLocked={false} back={`/admin/orders/${id}`} />
      </main>
    </>
  );
}
