// v9 · Mufti Abdus Sabur CRM service worker: push notifications (sound + pop-up) + offline page
// শুধু "ইন্টারনেট নেই" পাতাটা জমা থাকে। হিসাব, অর্ডার বা পেমেন্টের কোনো পাতা কখনো জমা রাখা হয় না।
const SHELL = 'mas-offline-v2';
// আইকনের সংখ্যা: অ্যাপ খুললে lib/appBadge.js সঠিক সংখ্যা বসায়, বন্ধ থাকলে প্রতি পুশে ১ বাড়ে
const BADGE = 'mas-badge';
async function bumpBadge() {
  if (!self.navigator.setAppBadge) return;
  const c = await caches.open(BADGE);
  const r = await c.match('/__badge');
  const n = (r ? Number(await r.text()) || 0 : 0) + 1;
  await c.put('/__badge', new Response(String(n)));
  await self.navigator.setAppBadge(n);
}
self.addEventListener('install', (e) => {
  self.skipWaiting();
  // জমা রাখা না গেলেও নোটিফিকেশন যেন চালু থাকে
  e.waitUntil(caches.open(SHELL).then((c) => c.add(new Request('/offline', { cache: 'reload' }))).catch(() => {}));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== SHELL && k !== BADGE) await caches.delete(k);
  if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => {});
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET') return;
  e.respondWith((async () => {
    try { return (await e.preloadResponse) || (await fetch(e.request)); }
    catch { return (await caches.match('/offline')) || Response.error(); }
  })());
});
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: 'নতুন নোটিফিকেশন', body: e.data && e.data.text() }; }
  const title = d.title || 'Mufti Abdus Sabur';
  e.waitUntil((async () => {
    // tell open app windows, so they show the in-app pop-up (no sound of their own)
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    list.forEach((c) => c.postMessage({ type: 'push', n: { id: d.id || (d.tag && d.tag.length >= 36 ? d.tag.slice(-36) : d.tag) || String(Date.now()), title, body: d.body || '', url: d.url || '/' } }));
    // system notification: plays the device's default notification sound and shows the heads-up pop-up
    // সব জরুরি নোটিফিকেশন: শব্দ + পপ-আপ, বন্ধ না করা পর্যন্ত থাকে (রাতের সারাংশ বাদে)
    const quiet = /^daily_summary/.test(d.tag || '');
    const tag = d.tag || d.id || String(Date.now());
    // একই tag মানে আগের নোটিফিকেশনের জায়গায় বসছে, নতুন করে গোনা হয় না
    const repeat = (await self.registration.getNotifications({ tag }).catch(() => [])).length > 0;
    await self.registration.showNotification(title, {
      body: d.body || '', icon: '/icon-192.png', badge: '/icon-maskable-192.png', tag, renotify: true,
      silent: false, requireInteraction: !quiet, vibrate: quiet ? [120] : [300, 120, 300, 120, 300], timestamp: Date.now(),
      data: { url: d.url || '/' }, lang: 'bn',
    });
    if (!repeat) await bumpBadge().catch(() => {});
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if (c.url.startsWith(self.location.origin) && 'focus' in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
