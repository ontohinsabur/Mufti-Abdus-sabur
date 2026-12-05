'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';

export async function saveReply(title, body) {
  const { supabase, user } = await requireAdmin('support');
  const b = (body || '').toString().trim(); const t = (title || '').toString().trim() || b.slice(0, 24);
  if (!b) return { err: 'লেখা খালি।' };
  const { data, error } = await supabase.from('quick_replies').insert({ title: t.slice(0, 40), body: b.slice(0, 1500), created_by: user.id, sort: 99 }).select('id, title, body').single();
  if (error) return { err: error.message };
  revalidatePath('/admin/support', 'layout');
  return { ok: true, row: data };
}

export async function deleteReply(id) {
  const { supabase } = await requireAdmin('support');
  await supabase.from('quick_replies').delete().eq('id', id);
  revalidatePath('/admin/support', 'layout');
  return { ok: true };
}
