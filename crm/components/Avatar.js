'use client';
import { useState } from 'react';

// গ্রাহকের ছবি: Google দিয়ে লগইন করলে Google-এর ছবি (শুধু লিংক, ছবি আমাদের ডেটাবেসে থাকে না),
// না থাকলে বা লোড না হলে আগের মতো নামের অক্ষর।
export default function Avatar({ src, text, className = '', title }) {
  const [bad, setBad] = useState(false);
  const show = src && !bad;
  return (
    <span className={`${className}${show ? ' has-img' : ''}`} title={title}>
      {show ? <img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBad(true)} /> : text}
    </span>
  );
}
