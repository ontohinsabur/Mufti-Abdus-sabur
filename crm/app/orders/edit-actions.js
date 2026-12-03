'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/supabase/server';
import { extraLines, composeNote } from '@/lib/orderExtras';

const clean = (m) => String(m || '').replace(/^.*?ERROR:\s*/, '');
const n = (v) => { const x = Number(String(v ?? '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d))); return Number.isFinite(x) && String(v ?? '').trim() !== '' ? x : null; };

export async function editOrder(_, form) {
  const { supabase, user } = await getSession();
  if (!user) return { err: 'আবার লগইন করুন।' };
  const id = form.get('id')?.toString();
  const ex = extraLines(form.get('service_id')?.toString(), {
    goal: form.get('goal')?.toString(), pixel: form.get('pixel')?.toString(),
    pageName: form.get('setup_page_name')?.toString(), category: form.get('setup_category')?.toString(),
  });
  if (ex.err) return { err: ex.err };
  const { error } = await supabase.rpc('edit_order', {
    p_order: id,
    p_page_id: form.get('page_id')?.toString() || null,
    p_page_name: form.get('page_name')?.toString() || null,
    p_post_url: form.get('post_url')?.toString() || null,
    p_budget_usd: n(form.get('budget_usd')),
    p_duration: n(form.get('duration_days')),
    p_note: composeNote(ex.lines, form.get('note')?.toString()),
  });
  if (error) return { err: clean(error.message) };
  const back = form.get('back')?.toString() || `/orders/${id}`;
  revalidatePath(back);
  redirect(back + '?edited=1');
}

export async function editPayment(_, form) {
  const { supabase, user } = await getSession();
  if (!user) return { err: 'আবার লগইন করুন।' };
  const { data, error } = await supabase.rpc('edit_payment', {
    p_payment: form.get('id')?.toString(),
    p_method: form.get('method')?.toString(),
    p_sender: form.get('sender')?.toString() || null,
    p_trx: form.get('trx')?.toString() || null,
  });
  if (error) return { err: clean(error.message) };
  const back = form.get('back')?.toString();
  if (back) revalidatePath(back);
  return { ok: data?.status === 'verified' ? 'সেভ হয়েছে — SMS-এর সাথে মিলে যাওয়ায় পেমেন্ট যাচাইও হয়ে গেছে ✓' : 'পেমেন্টের তথ্য সেভ হয়েছে।' };
}
