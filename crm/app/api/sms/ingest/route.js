// Android অ্যাপ থেকে SMS লেনদেন জমা নেয়। ডিভাইস কি (key) দিয়ে যাচাই হয় — লগইন লাগে না।
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from '@/lib/config';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'bad_json' }, { status: 400 }); }
  const key = String(body?.key || '');
  const rows = Array.isArray(body?.rows) ? body.rows.slice(0, 200) : null;
  if (!key.startsWith('mas_sms_') || !rows) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { data, error } = await supabase.rpc('sms_ingest', { p_key: key, p_rows: rows });
  if (error) {
    const bad = /invalid_device/.test(error.message);
    return NextResponse.json({ error: bad ? 'invalid_device' : 'server' }, { status: bad ? 401 : 500 });
  }
  return NextResponse.json(data);
}
