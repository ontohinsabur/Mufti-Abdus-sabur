import { isStaff } from '@/lib/perms';
import { hasValidPhone } from '@/lib/contact';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import OrderForm from '@/components/OrderForm';
import { findPostLink } from '@/lib/shareLink';
import { loadOrderFormData } from '@/lib/orderData';

export default async function NewOrder({ searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin/orders/new');
  if (!hasValidPhone(profile)) redirect('/profile?edit=1&need=phone');
  if (profile.status !== 'approved') redirect('/pending');
  const sp = await searchParams;
  const data = await loadOrderFormData(supabase, { admin: false, userId: user.id, workType: profile.work_type });
  // "আবার অর্ডার": copy an earlier order; otherwise start from the last order's service & page
  let initial = {};
  const src = sp?.from
    ? (await supabase.from('orders').select('*').eq('id', sp.from).maybeSingle()).data
    : (await supabase.from('orders').select('service_id, page_id, page_name').order('created_at', { ascending: false }).limit(1).maybeSingle()).data;
  if (src) initial = src;
  const shared = findPostLink(sp?.post); // Facebook থেকে Share করা লিংক
  if (shared) initial = { ...initial, post_url: shared };
  return (
    <>
      <TopBar profile={profile} active="/orders" />
      <main className="wrap narrow">
        <h1>{sp?.from ? 'আবার অর্ডার' : 'নতুন অর্ডার'}</h1>
        {sp?.post === 'none' && <div className="alert warn">শেয়ার করা লেখায় Facebook-এর লিংক পাওয়া যায়নি। পোস্টের লিংক কপি করে নিচে পেস্ট করুন।</div>}
        <OrderForm {...data} initial={initial} customerId={user.id} offerDraft={!sp?.from && !shared} />
      </main>
    </>
  );
}
