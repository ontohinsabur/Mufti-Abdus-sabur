export default function manifest() {
  return {
    name: 'Mufti Abdus Sabur CRM', short_name: 'MAS CRM',
    description: 'ফেসবুক বুস্টিং ও অ্যাড সেবার কাস্টমার পোর্টাল',
    id: '/', start_url: '/', scope: '/', display: 'standalone',
    // same colour as the in-app opening animation, so the phone's own splash flows straight into it
    background_color: '#0B1220', theme_color: '#0B1220',
    // আইকন চেপে ধরলে; অ্যাডমিন ও স্টাফকে এই পাতাগুলো নিজেই অ্যাডমিনের পাতায় পাঠায়
    shortcuts: [
      ['নতুন অর্ডার', '/orders/new', 'new'], ['অর্ডার', '/orders', 'orders'], ['পেমেন্ট', '/payments', 'pay'], ['সাপোর্ট', '/support', 'chat'],
    ].map(([name, url, i]) => ({ name, url, icons: [{ src: `/shortcut-${i}.png`, sizes: '192x192', type: 'image/png' }] })),
    // ফোনের Share মেনুতে MAS CRM: app/share/route.js
    share_target: { action: '/share', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } },
    // ইনস্টলের সময় দেখায়: নমুনা তথ্যের ছবি, আসল কোনো কাস্টমারের নয়
    screenshots: [
      ['home', '824x1784', 'narrow', 'হোম: বকেয়া, ব্যালেন্স ও চলমান এড'], ['order', '824x1784', 'narrow', 'নতুন অর্ডার'],
      ['wide', '1280x800', 'wide', 'কম্পিউটারে হোম'],
    ].map(([f, sizes, form_factor, label]) => ({ src: `/screens/${f}.jpg`, sizes, type: 'image/jpeg', form_factor, label })),
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
