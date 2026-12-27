// Telegram বটের মেসেজ (/start, /stop) এখানে আসে। গোপন কোড ডাটাবেসে যাচাই হয় — লগইন লাগে না।
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_KEY } from '@/lib/config';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const secret = req.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!secret) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let update;
  try { update = await req.json(); } catch { return NextResponse.json({ error: 'bad_json' }, { status: 400 }); }
  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  const { error } = await supabase.rpc('tg_webhook', { p_secret: secret, p_update: update });
  if (error) {
    const bad = /invalid_secret/.test(error.message);
    return NextResponse.json({ error: bad ? 'unauthorized' : 'server' }, { status: bad ? 401 : 500 });
  }
  return NextResponse.json({ ok: true });
}
