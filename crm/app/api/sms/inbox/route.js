// Android অ্যাপ অ্যাডমিনের নতুন নোটিফিকেশন এখান থেকে নেয় (ফোনে নোটিফিকেশন দেখাতে)
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from '@/lib/config';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad_json' }, { status: 400 }); }
  const key = String(body?.key || '');
  if (!key.startsWith('mas_sms_')) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc('sms_device_inbox', { p_key: key, p_after: Number(body?.after) || 0 });
  if (error) {
    const bad = /invalid_device/.test(error.message);
    return NextResponse.json({ error: bad ? 'invalid_device' : 'server' }, { status: bad ? 401 : 500 });
  }
  return NextResponse.json({ items: data || [] });
}
