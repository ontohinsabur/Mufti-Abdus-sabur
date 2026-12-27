import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import OrderForm from '@/components/OrderForm';
import { findPostLink } from '@/lib/shareLink';
import { loadOrderFormData } from '@/lib/orderData';

export default async function AdminNewOrder({ searchParams }) {
  const { supabase, profile } = await requireAdmin('orders.manage');
  const sp = await searchParams;
  const data = await loadOrderFormData(supabase, { admin: true });
  let initial = sp?.customer ? { customer_id: sp.customer } : {};
  if (sp?.from) { const { data: src } = await supabase.from('orders').select('*').eq('id', sp.from).maybeSingle(); if (src) initial = src; }
  const shared = findPostLink(sp?.post); // Facebook থেকে Share করা লিংক
  if (shared) initial = { ...initial, post_url: shared };
  return (
    <>
      <TopBar profile={profile} active="/admin/orders/new" />
      <main className="wrap of-wrap">
        <h1 className="page-title">{sp?.from ? 'আবার অর্ডার' : 'নতুন অর্ডার'}</h1>
        <p className="muted" style={{ marginTop: -4 }}>কাস্টমার বেছে নিয়ে অর্ডার তৈরি করুন। পেমেন্টের তথ্য না দিলে অর্ডার অপরিশোধিত হিসেবে তৈরি হবে।</p>
        {sp?.post === 'none' && <div className="alert warn">শেয়ার করা লেখায় Facebook-এর লিংক পাওয়া যায়নি। পোস্টের লিংক কপি করে নিচে পেস্ট করুন।</div>}
        <OrderForm {...data} initial={initial} admin draftUser={profile.id} offerDraft={!sp?.from && !sp?.customer && !shared} />
      </main>
    </>
  );
}
