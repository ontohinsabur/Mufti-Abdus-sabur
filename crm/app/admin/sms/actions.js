'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';

const clean = (m) => String(m || '').replace(/^.*?ERROR:\s*/, '');

// এই ফোনকে SMS ডিভাইস হিসেবে যুক্ত করে; কি (key) শুধু একবার অ্যাপকে দেওয়া হয়
export async function pairDevice(name) {
  const { supabase } = await requireAdmin('sms');
  const { data, error } = await supabase.rpc('sms_register_device', { p_name: String(name || 'Android').slice(0, 60) });
  if (error) return { err: clean(error.message) };
  revalidatePath('/admin/sms');
  return { key: data };
}

export async function revokeDevice(form) {
  const { supabase } = await requireAdmin('sms');
  await supabase.from('sms_devices').update({ revoked: true }).eq('id', form.get('id'));
  revalidatePath('/admin/sms');
}

export async function deleteDevice(form) {
  const { supabase } = await requireAdmin('sms');
  await supabase.from('sms_devices').delete().eq('id', form.get('id'));
  revalidatePath('/admin/sms');
}

export async function deleteSms(form) {
  const { supabase } = await requireAdmin('sms');
  await supabase.from('sms_transactions').delete().eq('id', form.get('id'));
  revalidatePath('/admin/sms');
}

// সব SMS লেনদেন মুছে ফেলা (গোপনীয়তার জন্য)
export async function deleteAllSms(_, form) {
  const { supabase } = await requireAdmin('sms');
  if (form.get('confirm') !== 'মুছুন') return { err: 'নিশ্চিত করতে বক্সে "মুছুন" লিখুন।' };
  const { error } = await supabase.from('sms_transactions').delete().not('id', 'is', null);
  if (error) return { err: clean(error.message) };
  revalidatePath('/admin/sms');
  return { ok: 'সব SMS লেনদেন মুছে ফেলা হয়েছে।' };
}

// SMS মিললে পেমেন্ট নিজে থেকে যাচাই — চালু/বন্ধ
export async function setAutoApprove(form) {
  const { supabase } = await requireAdmin('sms');
  await supabase.from('settings').upsert({ key: 'sms', value: { auto_approve: form.get('on') === '1' } });
  revalidatePath('/admin/sms');
}
