'use client';
import { useState } from 'react';

// কাস্টমারের পেজগুলো ছোট চিপ হিসেবে; বেশি হলে "আরও N"
export default function CustPages({ pages }) {
  const [all, setAll] = useState(false);
  if (!pages.length) return <p className="muted" style={{ margin: 0 }}>কোনো পেজ যোগ হয়নি।</p>;
  const show = all ? pages : pages.slice(0, 6);
  return (
    <div className="cp-chips">
      {show.map((p) => <span key={p.id}>📘 {p.name}</span>)}
      {pages.length > 6 && <button type="button" onClick={() => setAll(!all)}>{all ? 'কম দেখুন' : `+ আরও ${pages.length - 6}টি`}</button>}
    </div>
  );
}
