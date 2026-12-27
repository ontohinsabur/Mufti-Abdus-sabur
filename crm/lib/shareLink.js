// শেয়ার করা লেখা থেকে Facebook/Instagram লিংক বের করে (না পেলে '')
const HOST = /(^|\.)(facebook\.com|fb\.watch|fb\.com|instagram\.com)$/i;
export function findPostLink(...texts) {
  for (const t of texts) {
    for (const m of String(t || '').slice(0, 5000).match(/https?:\/\/[^\s"'<>]+/gi) || []) {
      try {
        const u = new URL(m.replace(/[).,;!?।]+$/, ''));
        if (HOST.test(u.hostname) && !u.username && u.href.length <= 1500) { u.searchParams.delete('fbclid'); return u.href; }
      } catch {}
    }
  }
  return '';
}
