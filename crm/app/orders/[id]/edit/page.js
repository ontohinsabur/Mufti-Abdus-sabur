import { isStaff } from '@/lib/perms';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import EditOrderForm from '@/components/EditOrderForm';
import EditPaymentForm from '@/components/EditPaymentForm';
import { bnNum } from '@/lib/format';

export default async function EditOrder({ params }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { id } = await params;
  if (isStaff(profile)) redirect(`/admin/orders/${id}/edit`);
  const { data: o } = await supabase.from('orders').select('*').eq('id', id).maybeSingle();
  if (!o) notFound();
  if (!['pending', 'accepted'].includes(o.status)) redirect(`/orders/${id}`);
  const [{ data: pages }, { data: pend }] = await Promise.all([
    supabase.from('facebook_pages').select('id, name').eq('archived', false).order('name'),
    supabase.rpc('order_pending_amount', { p_order: id }),
  ]);
  const moneyLocked = Number(o.paid_amount || 0) > 0 || Number(pend || 0) > 0;
  const [{ data: subPays }, { data: paySet }] = await Promise.all([
    supabase.from('payment_allocations').select('payments!inner(id, payment_no, amount, method, sender, trx_id, status)').eq('order_id', id).eq('payments.status', 'submitted'),
    supabase.from('settings').select('value').eq('key', 'payment').maybeSingle(),
  ]);
  const methods = ['bkash', 'nagad', 'rocket', 'bank'].filter((k) => paySet?.value?.[k]?.enabled);
  const payments = [...new Map((subPays || []).map((a) => [a.payments.id, a.payments])).values()];
  return (
    <>
      <TopBar profile={profile} active="/orders" />
      <main className="wrap narrow">
        <Link href={`/orders/${id}`} className="od-back">‹ অর্ডার #{bnNum(o.order_no)}</Link>
        <h1>অর্ডার এডিট</h1>
        <p className="muted">{o.service_name} · এড রানিং শুরু হওয়ার আগ পর্যন্ত অর্ডার ও পেমেন্টের তথ্য বদলানো যাবে।</p>
        {payments.length > 0 && <h2 className="eo-h">পেমেন্টের তথ্য</h2>}
        {payments.map((p) => <EditPaymentForm key={p.id} payment={p} methods={methods} back={`/orders/${id}`} />)}
        {payments.length > 0 && <h2 className="eo-h">অর্ডারের তথ্য</h2>}
        <EditOrderForm order={o} pages={pages || []} moneyLocked={moneyLocked} back={`/orders/${id}`} />
      </main>
    </>
  );
}
