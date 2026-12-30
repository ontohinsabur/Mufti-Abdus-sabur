import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { ALLOWED, isKept, isVideo, lookup } from '@/lib/linkPreview';

export const maxDuration = 60;

export async function GET(request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const raw = (params.get('url') || '').trim().split(/\s/)[0]; // লিংকের পরে লেখা থাকলে বাদ
  let u;
  try { u = new URL(raw); } catch { return NextResponse.json({ error: 'bad url' }, { status: 400 }); }
  if (!/^https?:$/.test(u.protocol) || !ALLOWED.test(u.hostname)) return NextResponse.json({ error: 'not facebook' }, { status: 400 });
  u.hash = '';
  const url = u.toString();

  let d;
  try { d = await lookup(supabase, url); } catch { d = {}; }
  if (params.get('img')) {
    // crawler-only picture links don't open in a browser
    if (!d?.image || /lookaside\.fbsbx\.com/.test(d.image)) return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, max-age=300' } });
    return NextResponse.redirect(d.image, { status: 302, headers: { 'Cache-Control': `private, max-age=${isKept(d.image) ? 86400 : 300}` } });
  }
  return NextResponse.json({
    title: d?.title || '', description: d?.description || '', image: d?.image || '', page_name: d?.page_name || '',
    canonical: d?.canonical || url, video: isVideo(d?.canonical || url),
  }, { headers: { 'Cache-Control': 'private, max-age=600' } });
}
