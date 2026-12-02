import { NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { createClient } from '@/lib/supabase/server';

// Facebook post preview (picture, title, text, page name).
// Facebook often answers servers with a login page, so several ways are tried in turn, and a good result
// is saved: the text in the link_previews table and the picture as a permanent copy in Storage
// (Facebook's own picture links expire after a few days).

const ALLOWED = /(^|\.)(facebook\.com|fb\.watch|fb\.com|instagram\.com)$/i;
const UAS = [
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'WhatsApp/2.24.6.77 A',
  'Twitterbot/1.0',
];
const FRESH_MS = 3 * 24 * 3600 * 1000; // re-check after 3 days
const RETRY_BAD_MS = 30 * 60 * 1000;   // a failed lookup is retried after 30 minutes

function decode(s) {
  return String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}
function meta(html, key) {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${key}["']`, 'i');
  const m = html.match(re);
  return m ? decode(m[1] ?? m[2] ?? '') : '';
}
function guessPage(title, html) {
  const by = title.match(/\|\s*By\s+(.+)$/i) || title.match(/^(.+?)\s+(?:posted|shared|is live)/i);
  if (by) return by[1].trim();
  const author = html.match(/"(?:author|owner)"\s*:\s*\{[^{}]*"name"\s*:\s*"([^"]+)"/i);
  if (author) { try { return decode(JSON.parse(`"${author[1]}"`)); } catch {} }
  const parts = title.split(/\s+[|·-]\s+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1 && parts[0].length <= 60) return parts[0];
  return '';
}
const isLogin = (u, html) => /\/login|checkpoint/i.test(u) || (/<title>[^<]*(log in|লগ ইন)/i.test(html) && !/og:image/i.test(html));
const isVideo = (u) => /\/(reel|reels|videos?|watch|share\/[vr])\/|fb\.watch/i.test(u);

async function get(url, ua) {
  const r = await fetch(url, { headers: { 'User-Agent': ua, 'Accept-Language': 'en-US,en;q=0.8,bn;q=0.6', Accept: 'text/html,application/xhtml+xml' }, redirect: 'follow', signal: AbortSignal.timeout(7000), cache: 'no-store' });
  return { url: r.url || url, html: (await r.text()).slice(0, 700000) };
}

// 1) normal page with og: tags, tried with several crawler names
async function fromPage(url) {
  let canonical = '';
  for (const ua of UAS) {
    try {
      const { url: final, html } = await get(url, ua);
      if (!canonical && !/\/login/i.test(final)) canonical = meta(html, 'og:url') || final;
      if (isLogin(final, html)) continue;
      const title = decode(meta(html, 'og:title') || meta(html, 'twitter:title') || (html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? ''));
      const image = meta(html, 'og:image') || meta(html, 'twitter:image');
      if (image || title) {
        return { title: title.slice(0, 200), description: meta(html, 'og:description').slice(0, 300), image, page_name: guessPage(title, html).slice(0, 150), canonical: meta(html, 'og:url') || final };
      }
    } catch {}
  }
  return { canonical };
}

// 2) Facebook's public embed (the same box websites use to show a post) — usually open to servers too
async function fromEmbed(url) {
  const kind = isVideo(url) ? 'video' : 'post';
  try {
    const { html } = await get(`https://www.facebook.com/plugins/${kind}.php?href=${encodeURIComponent(url)}&show_text=true&width=500`, 'Mozilla/5.0 (Linux; Android 13; SM-A536E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36');
    const imgs = [...html.matchAll(/https:\\?\/\\?\/(?:scontent|external)[^"'\s)<>]+/g)].map((m) => decode(m[0].replace(/\\\//g, '/')))
      .filter((s) => !/\/p\d{2}x\d{2}\/|s\d{2}x\d{2}|_s\.(?:jpg|png)|\/emoji|rsrc/.test(s));
    const page = decode(html.match(/<a[^>]+class="[^"]*_2_79[^"]*"[^>]*>([^<]{2,80})</)?.[1] || html.match(/"ownerName"\s*:\s*"([^"]+)"/)?.[1] || '');
    const text = decode((html.match(/<div[^>]+(?:data-testid="post_message"|class="[^"]*userContent[^"]*")[^>]*>([\s\S]{0,1500}?)<\/div>/)?.[1] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    if (imgs[0] || page || text) return { title: page || text.slice(0, 80), description: text.slice(0, 300), image: imgs[0] || '', page_name: page.slice(0, 150) };
  } catch {}
  return {};
}

// keep a permanent copy of the picture in Storage
async function keepImage(supabase, src, key) {
  try {
    const r = await fetch(src, { headers: { 'User-Agent': UAS[0] }, signal: AbortSignal.timeout(7000) });
    const type = (r.headers.get('content-type') || '').split(';')[0];
    if (!r.ok || !/^image\//.test(type)) return '';
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length < 800 || buf.length > 3 * 1024 * 1024) return '';
    const path = `${key}.${type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'}`;
    const { error } = await supabase.storage.from('post-previews').upload(path, buf, { contentType: type, upsert: true, cacheControl: '2592000' });
    if (error) return '';
    return supabase.storage.from('post-previews').getPublicUrl(path).data.publicUrl;
  } catch { return ''; }
}

async function lookup(supabase, url) {
  const { data: hit } = await supabase.from('link_previews').select('*').eq('url', url).maybeSingle();
  const age = hit ? Date.now() - new Date(hit.fetched_at).getTime() : Infinity;
  if (hit && ((hit.ok && age < FRESH_MS) || (!hit.ok && age < RETRY_BAD_MS))) return hit;

  let d = await fromPage(url);
  if (!d.image) {
    const e = await fromEmbed(d.canonical || url);
    d = { ...e, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v)), image: d.image || e.image || '' };
  }
  const ok = !!(d.image || d.title);
  if (!ok && hit?.ok) return hit; // keep the last good preview if Facebook is unhappy today
  const key = createHash('sha1').update(url).digest('hex').slice(0, 24);
  const stored = d.image ? (await keepImage(supabase, d.image, key)) : '';
  const row = {
    url, canonical: d.canonical || null, title: (d.title || '').slice(0, 200), description: (d.description || '').slice(0, 300),
    page_name: (d.page_name || '').slice(0, 150), image: stored || d.image || hit?.image || '', image_src: d.image || null, ok, fetched_at: new Date().toISOString(),
  };
  await supabase.from('link_previews').upsert(row);
  return row;
}

export async function GET(request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'auth' }, { status: 401 });

  const params = new URL(request.url).searchParams;
  const raw = (params.get('url') || '').trim();
  let u;
  try { u = new URL(raw); } catch { return NextResponse.json({ error: 'bad url' }, { status: 400 }); }
  if (!/^https?:$/.test(u.protocol) || !ALLOWED.test(u.hostname)) return NextResponse.json({ error: 'not facebook' }, { status: 400 });
  u.hash = '';
  const url = u.toString();

  let d;
  try { d = await lookup(supabase, url); } catch { d = {}; }
  if (params.get('img')) {
    if (!d?.image) return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, max-age=300' } });
    return NextResponse.redirect(d.image, { status: 302, headers: { 'Cache-Control': 'private, max-age=3600' } });
  }
  return NextResponse.json({
    title: d?.title || '', description: d?.description || '', image: d?.image || '', page_name: d?.page_name || '',
    canonical: d?.canonical || url, video: isVideo(d?.canonical || url),
  }, { headers: { 'Cache-Control': 'private, max-age=600' } });
}
