import { createHash } from 'crypto';

// Facebook post preview (picture, title, text, page name).
// Facebook often answers servers with a login page, so several ways are tried in turn, and a good result
// is saved: the text in the link_previews table and the picture as a permanent copy in Storage
// (Facebook's own picture links expire after a few days).

export const ALLOWED = /(^|\.)(facebook\.com|fb\.watch|fb\.com|instagram\.com)$/i;
const UAS = [
  'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'WhatsApp/2.24.6.77 A',
  'Twitterbot/1.0',
];
const RETRY_BAD_MS = 30 * 60 * 1000;   // without a saved picture, try again after 30 minutes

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
// Facebook's general pages (video home, feed, login) come back when it won't show the post itself: not this post's preview
const isGeneric = (u, title = '') => /^https?:\/\/([a-z0-9-]+\.)*facebook\.com\/(watch|reel|reels|videos|login|home\.php)?\/?([?#](?!.*\bv=).*)?$/i.test(u || '') || /^(discover popular videos|facebook|log in|log into facebook|watch)\b[^a-z]*(facebook)?$/i.test(title.trim());
export const isKept = (src) => /\/post-previews\//.test(src || '');
const isLogin = (u, html) => /\/login|checkpoint/i.test(u) || (/<title>[^<]*(log in|লগ ইন)/i.test(html) && !/og:image/i.test(html));
export const isVideo = (u) => /\/(reel|reels|videos?|watch|share\/[vr])\/|fb\.watch/i.test(u);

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
      const own = meta(html, 'og:url') || final;
      if (!canonical && !/\/login/i.test(final) && !isGeneric(own)) canonical = own;
      if (isLogin(final, html)) continue;
      const title = decode(meta(html, 'og:title') || meta(html, 'twitter:title') || (html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? ''));
      if (isGeneric(own, title)) continue;
      const image = meta(html, 'og:image') || meta(html, 'twitter:image');
      if (image || title) {
        return { title: title.slice(0, 200), description: meta(html, 'og:description').slice(0, 300), image, page_name: guessPage(title, html).slice(0, 150), canonical: own };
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
    // short links (fb.watch) name their real post here
    const real = decode((html.match(/https:\\?\/\\?\/www\.facebook\.com\\?\/(?:reel\\?\/\d+|watch\\?\/\?v=\d+|[\w.]+\\?\/videos\\?\/(?:[^"'\\/?]+\\?\/)?\d+)/)?.[0] || '').replace(/\\\//g, '/'));
    // a video's own cover (t15) before page logos
    const img = (kind === 'video' && imgs.find((x) => /\/t15\./.test(x))) || imgs[0] || '';
    if (img || page || text || real) return { canonical: real, title: page || text.slice(0, 80), description: text.slice(0, 300), image: img, page_name: page.slice(0, 150) };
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
    if (error) { console.error('link-preview: picture not saved', error.message); return ''; }
    return supabase.storage.from('post-previews').getPublicUrl(path).data.publicUrl;
  } catch { return ''; }
}

export async function lookup(supabase, url) {
  const { data: hit } = await supabase.from('link_previews').select('*').eq('url', url).maybeSingle();
  if (isKept(hit?.image)) return hit; // our own copy never expires
  const age = hit ? Date.now() - new Date(hit.fetched_at).getTime() : Infinity;
  if (hit && age < RETRY_BAD_MS) return hit;
  const key = createHash('sha1').update(url).digest('hex').slice(0, 24);

  // details are known and only our copy is missing: the old picture link may still work
  if (hit?.ok && hit.image_src) {
    const kept = await keepImage(supabase, hit.image_src, key);
    if (kept) { const row = { ...hit, image: kept, fetched_at: new Date().toISOString() }; await supabase.from('link_previews').upsert(row); return row; }
  }

  let d = await fromPage(url);
  if (!d.image) {
    let e = await fromEmbed(url);
    if (!e.image && d.canonical && d.canonical !== url) e = { ...e, ...(await fromEmbed(d.canonical)) };
    // the embed told us the real post: its own page has the title and page name
    if (e.canonical && !d.title) { const p = await fromPage(e.canonical); d = { ...d, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v)) }; }
    d = { ...e, ...Object.fromEntries(Object.entries(d).filter(([, v]) => v)), image: d.image || e.image || '' };
  }
  const stored = d.image ? await keepImage(supabase, d.image, key) : '';
  const ok = !!(d.image || d.title);
  const now = new Date().toISOString();
  if (!ok && hit?.ok) { // keep the last good details if Facebook is unhappy today
    await supabase.from('link_previews').update({ fetched_at: now }).eq('url', url);
    return hit;
  }
  const row = {
    url, canonical: d.canonical || hit?.canonical || null, title: (d.title || hit?.title || '').slice(0, 200), description: (d.description || hit?.description || '').slice(0, 300),
    page_name: (d.page_name || hit?.page_name || '').slice(0, 150), image: stored || d.image || hit?.image || '', image_src: d.image || hit?.image_src || null, ok, fetched_at: now,
  };
  await supabase.from('link_previews').upsert(row);
  return row;
}
