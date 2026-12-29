'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import { isSuper } from '@/lib/perms';

const clean = (e) => e.message.replace(/^.*?ERROR:\s*/, '');
const n = (v) => { const s = (v ?? '').toString().replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d)).trim(); return s === '' ? null : Number(s); };

export async function changeStatus(_, form) {
  const { supabase, profile } = await requireAdmin('orders.status');
  const id = form.get('id');
  if (form.get('status') === 'cancelled' && !isSuper(profile)) {
    const { error } = await supabase.rpc('request_approval', { p_kind: 'cancel_order', p_target: id, p_payload: {}, p_note: form.get('note') || null });
    if (error) return { err: clean(error) };
    revalidatePath(`/admin/orders/${id}`);
    return { ok: 'বাতিলের অনুরোধ অ্যাডমিনের কাছে পাঠানো হয়েছে। অনুমোদন পেলে বাতিল হবে।' };
  }
  const { error } = await supabase.rpc('set_order_status', { p_order: id, p_status: form.get('status'), p_note: form.get('note') || null });
  if (error) return { err: clean(error) };
  revalidatePath(`/admin/orders/${id}`); revalidatePath('/admin/orders');
  return { ok: 'স্ট্যাটাস বদলানো হয়েছে।' };
}

export async function setPrice(_, form) {
  const { supabase } = await requireAdmin('orders.manage');
  const id = form.get('id');
  const { error } = await supabase.rpc('set_order_price', { p_order: id, p_total: n(form.get('total')) });
  if (error) return { err: clean(error) };
  revalidatePath(`/admin/orders/${id}`);
  return { ok: 'দাম ঠিক করা হয়েছে।' };
}

export async function saveNote(_, form) {
  const { supabase } = await requireAdmin('orders.manage');
  const id = form.get('id');
  const { data, error } = await supabase.from('orders').update({ admin_note: form.get('admin_note')?.toString().trim() || null }).eq('id', id).select('id').maybeSingle();
  if (error) return { err: clean(error) };
  if (!data) return { err: 'নোট সেভ করা যায়নি।' };
  revalidatePath(`/admin/orders/${id}`);
  return { ok: 'নোট সংরক্ষণ হয়েছে।' };
}

export async function splitOrder(_, form) {
  const { supabase } = await requireAdmin('orders.manage');
  const { data, error } = await supabase.rpc('split_off_order', { p_order: form.get('id'), p_spent_usd: n(form.get('spent')) });
  if (error) return { err: clean(error) };
  revalidatePath('/admin/orders');
  redirect(`/admin/orders/${data.id}?split=1`);
}

// এড রানিং-এর আগ পর্যন্ত অর্ডার ও তার সাথে যুক্ত সব কিছু মুছে ফেলা (কাস্টমার নোটিফিকেশন পান না)
export async function deleteOrder(_, form) {
  const { supabase } = await requireAdmin();
  const id = form.get('id')?.toString();
  const { error } = await supabase.rpc('delete_order', { p_order: id });
  if (error) {
    if (/delete_order/.test(error.message) && /function|schema cache/i.test(error.message)) return { err: 'ডিলিটের ব্যবস্থা ডাটাবেসে পাওয়া যায়নি।' };
    return { err: clean(error) };
  }
  revalidatePath('/admin/orders'); revalidatePath('/orders');
  redirect('/admin/orders?deleted=1');
}
