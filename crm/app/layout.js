import './globals.css';
import { Suspense } from 'react';
import Splash, { splashScript } from '../components/Splash';
import NavProgress from '../components/NavProgress';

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
        {/* Bangla font: linked straight from <head> (not @import inside CSS) so it starts downloading at once */}
        <link rel="preconnect" href="https://fonts.maateen.me" />
        <link rel="preconnect" href="https://fonts.maateen.me" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.maateen.me/solaiman-lipi/font.css" />
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}" }} />
        <script dangerouslySetInnerHTML={{ __html: splashScript }} />
      </head>
      <body>
        <Splash />
        <Suspense fallback={null}><NavProgress /></Suspense>
        {children}
      </body>
    </html>
  );
}
