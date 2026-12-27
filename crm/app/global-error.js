'use client';
import './globals.css';
import ErrorCard from '@/components/ErrorCard';
export default function GlobalError({ error }) {
  return <html lang="bn" data-theme="dark"><body><ErrorCard error={error} /></body></html>;
}
