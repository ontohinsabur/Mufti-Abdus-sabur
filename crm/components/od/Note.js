'use client';
import { useState } from 'react';

// নোট: বাঁ-দিকে সাজানো, লম্বা হলে ভাঁজ করা থাকে — "আরও দেখুন" চাপলে পুরোটা
export default function OdNote({ label, text, tone = '' }) {
  const long = String(text || '').length > 160 || String(text || '').split('\n').length > 4;
  const [open, setOpen] = useState(false);
  if (!text) return null;
  return (
    <div className={`odnote ${tone}`}>
      <small>{label}</small>
      <p className={long && !open ? 'clamp' : ''}>{text}</p>
      {long && <button type="button" onClick={() => setOpen(!open)}>{open ? 'কম দেখুন ▲' : 'আরও দেখুন ▼'}</button>}
    </div>
  );
}
