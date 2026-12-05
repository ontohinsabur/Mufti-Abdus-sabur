'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';

const clean = (e) => e.message.replace(/^.*?ERROR:\s*/, '');
const done = () => { revalidatePath('/admin/team'); revalidatePath('/admin'); };

export async function inviteStaff(_, form) {
  const { supabase } = await requireAdmin('team');
  const { data, error } = await supabase.rpc('invite_staff', { p_email: form.get('email')?.toString() || '', p_role: form.get('role') });
  if (error) return { err: clean(error) };
  done();
  return { ok: data === 'added' ? 'অ্যাকাউন্টটি টিমে যুক্ত হয়েছে।' : 'আমন্ত্রণ রাখা হয়েছে। এই ইমেইলে একাউন্ট খুললেই সে টিমে যুক্ত হবে।' };
}

export async function setStaff(_, form) {
  const { supabase } = await requireAdmin('team');
  const { error } = await supabase.rpc('set_staff', { p_user: form.get('id'), p_role: form.get('role'), p_active: form.get('active') !== '0' });
  if (error) return { err: clean(error) };
  done(); return { ok: 'সংরক্ষণ হয়েছে।' };
}

export async function cancelInvite(form) {
  const { supabase } = await requireAdmin('team');
  await supabase.rpc('cancel_invite', { p_email: form.get('email') });
  done();
}

export async function decideApproval(_, form) {
  const { supabase } = await requireAdmin('team');
  const ok = form.get('ok') === '1';
  const { error } = await supabase.rpc('decide_approval', { p_id: Number(form.get('id')), p_ok: ok, p_note: form.get('note') || null });
  if (error) return { err: clean(error) };
  revalidatePath('/', 'layout');
  return { ok: ok ? 'অনুমোদন দেওয়া হয়েছে।' : 'অনুরোধ বাতিল করা হয়েছে।' };
}

export async function saveSupportName(form) {
  const { supabase } = await requireAdmin('team');
  await supabase.from('settings').upsert({ key: 'support_show_staff', value: form.get('on') === '1' });
  revalidatePath('/admin/team');
}

export async function assignOrder(_, form) {
  const { supabase } = await requireAdmin('orders.manage');
  const id = form.get('id');
  const { error } = await supabase.rpc('assign_order', { p_order: id, p_staff: form.get('staff') || null });
  if (error) return { err: clean(error) };
  revalidatePath(`/admin/orders/${id}`); revalidatePath('/admin/my');
  return { ok: 'দায়িত্ব আপডেট হয়েছে।' };
}

export async function assignCustomer(_, form) {
  const { supabase } = await requireAdmin('team');
  const id = form.get('id');
  const { error } = await supabase.rpc('assign_customer', { p_customer: id, p_staff: form.get('staff') || null });
  if (error) return { err: clean(error) };
  revalidatePath(`/admin/customers/${id}`);
  return { ok: 'দায়িত্বপ্রাপ্ত স্টাফ সংরক্ষণ হয়েছে।' };
}

export async function registerDevice(id, ua) {
  const { supabase } = await requireAdmin();
  await supabase.rpc('register_device', { p_device: id, p_ua: ua });
}
