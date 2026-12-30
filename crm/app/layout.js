import './globals.css';
import { Suspense } from 'react';
import Splash, { splashScript } from '../components/Splash';
import { themeScript } from '../lib/themeColor';
import NavProgress from '../components/NavProgress';
import LiveSearch from '../components/LiveSearch';
import AppLife from '../components/AppLife';

export const metadata = {
  title: 'Mufti Abdus Sabur CRM',
  description: 'ফেসবুক বুস্টিং ও অ্যাড সেবার কাস্টমার পোর্টাল',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
};
// উপরের বারের রং (theme-color) lib/themeColor.js থিম দেখে বসায়
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }) {
  return (
    <html lang="bn" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Bangla font from this site: starts downloading with the page */}
        <link rel="preload" href="/fonts/SolaimanLipi.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      <body>
        <Splash />
        <Suspense fallback={null}><NavProgress /><LiveSearch /></Suspense>
        {children}
        <AppLife />
      </body>
    </html>
  );
}
