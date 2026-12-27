import './globals.css';
import { Suspense } from 'react';
import Splash, { splashScript } from '../components/Splash';
import NavProgress from '../components/NavProgress';
import AppLife from '../components/AppLife';

export const metadata = {
  title: 'Mufti Abdus Sabur CRM',
  description: 'ফেসবুক বুস্টিং ও অ্যাড সেবার কাস্টমার পোর্টাল',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
};
export const viewport = { themeColor: '#0B1220', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="bn" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Bangla font from this site: starts downloading with the page */}
        <link rel="preload" href="/fonts/SolaimanLipi.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}" }} />
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      <body>
        <Splash />
        <Suspense fallback={null}><NavProgress /></Suspense>
        {children}
        <AppLife />
      </body>
    </html>
  );
}
