'use client';
import { useEffect, useRef, useState } from 'react';

// Post picture from the Facebook link (via our link-preview route), with a play mark like the old CRM.
// ছবি না পাওয়া গেলে ফাঁকা ঘরের বদলে ফেসবুকের চিহ্ন
export default function PostThumb({ url }) {
  const [bad, setBad] = useState(!url);
  const ref = useRef(null);
  // the picture may fail before React is ready to hear it
  useEffect(() => { const i = ref.current; if (i && i.complete && i.src && !i.naturalWidth) setBad(true); }, []);
  if (bad) return <span className="oc-thumb none"><b aria-hidden="true">f</b><small>ছবি নেই</small></span>;
  return (
    <span className="oc-thumb">
      <img ref={ref} src={`/api/link-preview?img=1&v=2&url=${encodeURIComponent(url)}`} alt="" loading="lazy" onError={() => setBad(true)} />
      <i className="oc-play" aria-hidden="true" />
    </span>
  );
}
