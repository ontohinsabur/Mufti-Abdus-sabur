// অ্যাপের আইকনে না-পড়া নোটিফিকেশনের সংখ্যা। অ্যাপ বন্ধ থাকলে sw.js এই সংখ্যার সঙ্গে যোগ করে।
export function setBadge(n) {
  try { (n > 0 ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch?.(() => {}); } catch {}
  try { caches.open('mas-badge').then((c) => c.put('/__badge', new Response(String(n)))).catch(() => {}); } catch {}
}
