import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import SupportForm from '@/components/SupportForm';
import { rankByOrders } from '@/lib/rankCustomers';

export const metadata = { title: 'কাস্টমারকে মেসেজ | MAS CRM' };

// অ্যাডমিন যেকোনো কাস্টমারকে নতুন মেসেজ দেন — কাস্টমার নোটিফিকেশন পান ও সাপোর্ট থেকে উত্তর দিতে পারেন
export default async function NewAdminMessage({ searchParams }) {
  const { supabase, profile } = await requireAdmin('support');
  const sp = (await searchParams) || {};
  if (sp.c) {
    const { data: ex } = await supabase.from('support_tickets').select('id').eq('customer_id', sp.c).maybeSingle();
    if (ex) redirect(`/admin/support/${ex.id}${sp.o ? `?o=${sp.o}` : ''}`);
  }
  const [{ data: customers }, { data: orders }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, status, role').eq('role', 'customer').order('full_name'),
    supabase.from('orders').select('id, order_no, service_name, customer_id').order('created_at', { ascending: false }).limit(1000),
  ]);
  return (
    <>
      <TopBar profile={profile} active="/admin/support" />
      <main className="wrap narrow">
        <p className="muted"><Link href="/admin/support">‹ সাপোর্ট</Link></p>
        <h1>কাস্টমারকে মেসেজ দিন</h1>
        <p className="muted">কাস্টমার সঙ্গে সঙ্গে নোটিফিকেশন পাবেন, আর তাঁর সাপোর্ট পাতা থেকে উত্তর দিতে পারবেন। চাইলে কোনো অর্ডার উল্লেখ করুন।</p>
        <SupportForm newTicket customers={await rankByOrders(supabase, customers || [])} orders={orders || []} customerId={sp.c || ''} orderId={sp.o || ''} />
      </main>
    </>
  );
}
