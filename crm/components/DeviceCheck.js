'use client';
import { useEffect } from 'react';
import { registerDevice } from '@/app/admin/team/actions';

// স্টাফের ডিভাইস চিনে রাখা (নতুন ডিভাইসে লগইন হলে অ্যাডমিন জানবেন)
export default function DeviceCheck() {
  useEffect(() => {
    try {
      let id = localStorage.getItem('mas_dev');
      if (!id) { id = (crypto.randomUUID?.() || String(Math.random()).slice(2)) ; localStorage.setItem('mas_dev', id); }
      const k = 'mas_dev_ping';
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
      registerDevice(id, navigator.userAgent).catch(() => {});
    } catch {}
  }, []);
  return null;
}
