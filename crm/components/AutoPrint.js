'use client';
import { useEffect } from 'react';
// ?download=1 দিয়ে খুললে পাতা লোড হওয়ার পর নিজে থেকে PDF/প্রিন্ট খোলে
export default function AutoPrint() {
  useEffect(() => { const t = setTimeout(() => { try { window.print(); } catch {} }, 900); return () => clearTimeout(t); }, []);
  return null;
}
