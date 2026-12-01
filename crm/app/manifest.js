export default function manifest() {
  return {
    name: 'Mufti Abdus Sabur CRM', short_name: 'MAS CRM',
    description: 'ফেসবুক বুস্টিং ও অ্যাড সেবার কাস্টমার পোর্টাল',
    id: '/', start_url: '/', scope: '/', display: 'standalone',
    // same colour as the in-app opening animation, so the phone's own splash flows straight into it
    background_color: '#0B1220', theme_color: '#0B1220',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
