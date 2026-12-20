'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';

export async function saveTelegram(_, form) {
  const { supabase } = await requireAdmin('settings');
  const token = form.get('token')?.toString().trim() || '';
  const chat = form.get('chat')?.toString().trim() || '';
  if (token && !/^\d{5,}:[\w-]{20,}$/.test(token)) return { err: 'টোকেনটি সঠিক মনে হচ্ছে না।' };
  if (token || form.get('clear') === '1') { const { error } = await supabase.rpc('set_private_config', { p_key: 'telegram_bot_token', p_value: token }); if (error) return { err: error.message }; }
  const { error } = await supabase.rpc('set_private_config', { p_key: 'telegram_chat_id', p_value: chat });
  if (error) return { err: error.message };
  revalidatePath('/admin/settings');
  return { ok: 'Telegram সেটিং সংরক্ষণ হয়েছে।' };
}

// sidebar order for the admin panel (null = default order)
export async function saveMenuOrder(order, kind = 'admin_menu') {
  if (kind !== 'admin_menu') return { err: 'অজানা তালিকা।' };
  const { supabase } = await requireAdmin('settings');
  const value = { order: Array.isArray(order) ? order.filter((h) => typeof h === 'string' && h.startsWith('/')).slice(0, 60) : [] };
  const { error } = await supabase.from('settings').upsert({ key: kind, value, updated_at: new Date().toISOString() });
  if (error) return { err: error.message };
  // হোমের ঘর এখন সাইড মেনুর ক্রমই মানে, তাই আলাদা পুরনো ক্রম মুছে দেওয়া
  await supabase.from('settings').delete().eq('key', 'admin_tiles');
  revalidatePath('/', 'layout');
  const where = 'সাইড মেনু আর হোমের ঘর, দুই জায়গায়';
  return { ok: order ? `✔ ক্রম সংরক্ষণ হয়েছে। ${where} এখন এই ক্রমে দেখাবে।` : `✔ ${where} আগের ক্রম ফিরে এসেছে।` };
}
