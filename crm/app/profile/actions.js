'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { bdPhone } from '@/lib/contact';

export async function saveProfile(_, form) {
  const { supabase, user } = await getSession();
  if (!user) return { err: 'আবার লগইন করুন।' };
  const pw = form.get('password')?.toString() || '';
  const rawPhone = form.get('phone')?.toString().trim() || '', rawWa = form.get('whatsapp')?.toString().trim() || '';
  const phone = bdPhone(rawPhone), wa = rawWa ? bdPhone(rawWa) : null;
  if (!phone) return { err: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর লিখুন (যেমন 01XXXXXXXXX)। মোবাইল নম্বর বাধ্যতামূলক।' };
  if (rawWa && !wa) return { err: 'হোয়াটসঅ্যাপ নম্বরটি সঠিক নয় (যেমন 01XXXXXXXXX)। না থাকলে ঘরটি ফাঁকা রাখুন।' };
  if (!form.get('full_name')?.toString().trim()) return { err: 'আপনার নাম লিখুন।' };
  const { error } = await supabase.from('profiles').update({
    full_name: form.get('full_name')?.toString().trim(),
    phone, whatsapp: wa,
  }).eq('id', user.id);
  if (error) return { err: 'সংরক্ষণ করা যায়নি: ' + error.message };
  if (pw) {
    if (pw.length < 6) return { err: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' };
    const { error: e2 } = await supabase.auth.updateUser({ password: pw });
    if (e2) return { err: 'পাসওয়ার্ড বদলানো যায়নি: ' + e2.message };
  }
  revalidatePath('/profile');
  redirect('/profile?saved=1');
}

export async function addPage(_, form) {
  const { supabase, user } = await getSession();
  if (!user) return { err: 'আবার লগইন করুন।' };
  const name = form.get('name')?.toString().trim();
  if (!name) return { err: 'পেজের নাম লিখুন।' };
  const url = form.get('url')?.toString().trim() || '';
  if (url && !/^(https?:\/\/)?([a-z0-9-]+\.)*(facebook\.com|fb\.com|fb\.me|fb\.watch|instagram\.com)\/\S+$/i.test(url)) return { err: 'সঠিক ফেসবুক পেজের লিংক দিন, অথবা ঘরটি ফাঁকা রাখুন।' };
  const { error } = await supabase.from('facebook_pages').insert({ customer_id: user.id, name, url: url || null });
  if (error) return { err: 'পেজ যোগ করা যায়নি: ' + error.message };
  revalidatePath('/profile');
  return { ok: 'পেজ যোগ হয়েছে।' };
}

export async function archivePage(form) {
  const { supabase, user } = await getSession();
  if (!user) return;
  await supabase.from('facebook_pages').update({ archived: true }).eq('id', form.get('id'));
  revalidatePath('/profile');
}

// Telegram নোটিফিকেশন: নিজের অ্যাকাউন্টের জন্য একবারের লিংক, আর বন্ধ করা
export async function telegramLink() {
  const { supabase, user } = await getSession();
  if (!user) return { err: 'আবার লগইন করুন।' };
  const { data, error } = await supabase.rpc('tg_link_start');
  return error ? { err: error.message } : { url: data };
}
export async function telegramUnlink() {
  const { supabase, user } = await getSession();
  if (!user) return { err: 'আবার লগইন করুন।' };
  const { error } = await supabase.rpc('tg_unlink');
  if (error) return { err: 'বন্ধ করা যায়নি: ' + error.message };
  revalidatePath('/profile'); revalidatePath('/notifications');
  return { ok: true };
}
