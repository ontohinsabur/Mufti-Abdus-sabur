'use server';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

export async function submitReview(_, form) {
  const supabase = await createClient();
  const id = form.get('id');
  const { error } = await supabase.rpc('submit_review', { p_order: id, p_rating: Number(form.get('rating')) || 0, p_comment: form.get('comment')?.toString() || '' });
  if (error) return { err: error.message.replace(/^.*?ERROR:\s*/, '') };
  revalidatePath(`/orders/${id}`);
  return { ok: 'ধন্যবাদ! আপনার মতামত আমাদের কাছে পৌঁছেছে। 🤍' };
}
