'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';

export async function setStatus(form) {
  const { supabase, user } = await requireAdmin('customers.approve');
  const id = form.get('id'); const status = form.get('status');
  if (!['approved', 'pending', 'rejected'].includes(status)) return;
  await supabase.from('profiles').update({
    status, approved_at: status === 'approved' ? new Date().toISOString() : null,
    approved_by: status === 'approved' ? user.id : null,
  }).eq('id', id);
  await supabase.from('audit_log').insert({ actor: user.id, action: 'customer_status', target: id, details: { status } });
  revalidatePath('/admin'); revalidatePath('/admin/customers'); revalidatePath(`/admin/customers/${id}`);
}

// admin edits a customer's account details (name, mobile, WhatsApp, note)
export async function updateCustomer(_, form) {
  const { supabase, user } = await requireAdmin('customers.edit');
  const id = form.get('id');
  const v = (k) => form.get(k)?.toString().trim() || null;
  const name = v('full_name');
  if (!name) return { err: 'নাম লিখুন।' };
  const { error } = await supabase.from('profiles').update({ full_name: name, phone: v('phone'), whatsapp: v('whatsapp'), note: v('note') }).eq('id', id);
  if (error) return { err: error.message };
  await supabase.from('audit_log').insert({ actor: user.id, action: 'customer_edit', target: id, details: { full_name: name } });
  revalidatePath(`/admin/customers/${id}`); revalidatePath('/admin/customers');
  return { ok: 'কাস্টমারের তথ্য সংরক্ষণ হয়েছে।' };
}

// কাস্টমারের ট্যাগ (VIP, নিয়মিত…)
export async function saveTags(id, tags) {
  const { supabase } = await requireAdmin('customers.edit');
  const { error } = await supabase.rpc('set_customer_tags', { p_customer: id, p_tags: tags });
  if (error) return { err: error.message.replace(/^.*?ERROR:\s*/, '') };
  revalidatePath(`/admin/customers/${id}`); revalidatePath('/admin/customers');
  return { ok: true };
}

// একটা ট্যাগের নাম বদল (name ফাঁকা = মুছে ফেলা) — সব কাস্টমারে
export async function editTag(old, name) {
  const { supabase } = await requireAdmin('customers.edit');
  const { error } = await supabase.rpc('edit_customer_tag', { p_old: String(old || ''), p_new: String(name || '') });
  if (error) return { err: error.message.replace(/^.*?ERROR:\s*/, '') };
  revalidatePath('/admin/customers', 'layout');
  return { ok: true };
}

// লিগ্যাল / হেলথ (শুধু অ্যাডমিন; ডাটাবেসেও যাচাই হয়)
export async function setWorkType(id, type) {
  const { supabase } = await requireAdmin('settings');
  const { error } = await supabase.rpc('set_customer_work_type', { p_customer: id, p_type: type });
  if (error) return { err: error.message.replace(/^.*?ERROR:\s*/, '') };
  revalidatePath(`/admin/customers/${id}`); revalidatePath('/admin/settings');
  return { ok: true };
}

// ফেসবুক পেজের লিংক: একই পেজের লিংক-ছাড়া অর্ডারগুলোতেও বসে যায় (ডাটাবেস ট্রিগার)
export async function savePageUrl(_, form) {
  const { supabase } = await requireAdmin('customers.edit');
  const url = form.get('url')?.toString().trim() || '';
  const { data, error } = await supabase.from('facebook_pages').update({ url: url || null }).eq('id', form.get('id')).select('url, customer_id').maybeSingle();
  if (error || !data) return { err: 'লিংক সেভ করা যায়নি।' };
  if (url && !data.url) return { err: 'সঠিক ফেসবুক পেজের লিংক দিন (যেমন https://www.facebook.com/pagename)।' };
  revalidatePath(`/admin/customers/${data.customer_id}`); revalidatePath('/admin/orders', 'layout');
  return { ok: true };
}

// পেজ পাতা: নাম ও লিংক একসাথে। নাম বদলালে ওই পেজের আগের অর্ডারেও নতুন নাম বসে;
// লিংক বসে যেসব অর্ডারে লিংক নেই বা পুরনো লিংকটাই ছিল (ডাটাবেস ট্রিগার)।
export async function savePage(_, form) {
  const { supabase, user } = await requireAdmin('customers.edit');
  const id = form.get('id')?.toString();
  const name = (form.get('name')?.toString() || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  const url = form.get('url')?.toString().trim() || '';
  if (!name) return { err: 'পেজের নাম লিখুন।' };
  // আগে যাচাই, নইলে ভুল লিংকে ট্রিগার আগের ভালো লিংকটাও মুছে দেয় (fb_clean_link-এর নিয়ম)
  if (url && (/\s/.test(url) || !/^(https?:\/\/)?([a-z0-9-]+\.)*(facebook\.com|fb\.com|fb\.me|fb\.watch|instagram\.com)\/./i.test(url))) return { err: 'সঠিক ফেসবুক পেজের লিংক দিন (যেমন https://www.facebook.com/pagename)।' };
  const { data: old } = await supabase.from('facebook_pages').select('name, url').eq('id', id).maybeSingle();
  if (!old) return { err: 'পেজটি পাওয়া যায়নি।' };
  if (name !== old.name) {
    const { error } = await supabase.from('orders').update({ page_name: name }).eq('page_id', id);
    if (error) return { err: 'অর্ডারে নতুন নাম বসানো যায়নি। আবার চেষ্টা করুন।' };
  }
  const { data, error } = await supabase.from('facebook_pages').update({ name, url: url || null }).eq('id', id).select('name, url, customer_id').maybeSingle();
  if (error || !data) return { err: 'সেভ করা যায়নি। আবার চেষ্টা করুন।' };
  await supabase.from('audit_log').insert({ actor: user.id, action: 'page_edit', target: id, details: { name: data.name, old_name: old.name, url: data.url, old_url: old.url } });
  revalidatePath('/admin', 'layout');
  return { ok: Date.now() };
}
