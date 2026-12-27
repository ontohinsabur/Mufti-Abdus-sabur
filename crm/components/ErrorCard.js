'use client';
import { useEffect, useState } from 'react';

// কোনো পাতা খুলতে সমস্যা হলে বাংলায় বার্তা
export default function ErrorCard({ error }) {
  const [off, setOff] = useState(false);
  useEffect(() => { console.error(error); setOff(!navigator.onLine); }, [error]);
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 20, boxSizing: 'border-box' }}>
      <div className="card" style={{ maxWidth: 400, width: '100%', textAlign: 'center', padding: '32px 24px' }}>
        <h1 style={{ fontSize: '1.35rem' }}>{off ? 'ইন্টারনেট সংযোগ নেই' : 'পাতাটি খোলা যায়নি'}</h1>
        <p className="muted" style={{ margin: '0 0 20px' }}>{off ? 'সংযোগ ফিরলে আবার চেষ্টা করুন।' : 'সাময়িক সমস্যা হয়েছে। আবার চেষ্টা করুন।'} অর্ডার বা পেমেন্ট জমা দেওয়ার সময় এমন হলে, আবার দেওয়ার আগে তালিকায় দেখে নিন।</p>
        <button type="button" className="btn block" onClick={() => location.reload()}>আবার চেষ্টা করুন</button>
        <p style={{ margin: '14px 0 0' }}><a href="/">হোমে যান</a></p>
        {error?.digest && <small className="muted" style={{ display: 'block', marginTop: 12 }}>কোড: {error.digest}</small>}
      </div>
    </main>
  );
}
