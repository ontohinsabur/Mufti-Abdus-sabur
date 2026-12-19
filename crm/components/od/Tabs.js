'use client';
import { useEffect, useState } from 'react';

// অর্ডারের নিচের অংশের ট্যাব — #pay, #chat ইত্যাদি লিংকে সরাসরি সেই ট্যাব খোলে
export default function OdTabs({ tabs, initial }) {
  const keys = tabs.map((t) => t.key);
  const [on, setOn] = useState(initial && keys.includes(initial) ? initial : keys[0]);
  useEffect(() => {
    const read = (scroll) => {
      const h = window.location.hash.slice(1);
      if (!keys.includes(h)) return;
      setOn(h);
      if (scroll) setTimeout(() => document.querySelector('.odt')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    };
    read(true);
    const onHash = () => read(true);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []); // eslint-disable-line
  // মোবাইলে উপরের হেডারের আসল উচ্চতা মেপে ট্যাব-বার ঠিক তার নিচে বসানো (যাতে ঢেকে না যায়)
  useEffect(() => {
    const set = () => {
      const h = document.querySelector('.topactions');
      const px = h && getComputedStyle(h).position === 'sticky' ? Math.ceil(h.getBoundingClientRect().height) : 0;
      document.documentElement.style.setProperty('--hdr', px + 'px');
    };
    set();
    window.addEventListener('resize', set);
    return () => window.removeEventListener('resize', set);
  }, []);
  const pick = (k) => {
    setOn(k);
    try { history.replaceState(null, '', '#' + k); } catch {}
    // নিচে স্ক্রল করা অবস্থায় ট্যাব বদলালে নতুন ট্যাবের শুরু যেন দেখা যায়
    const el = document.querySelector('.odt');
    if (el && el.getBoundingClientRect().top < 0) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  return (
    <div className="odt">
      <div className="odt-bar" role="tablist">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={on === t.key} className={on === t.key ? 'on' : ''} onClick={() => pick(t.key)}>
            {t.label}{t.badge ? <i className={`odt-badge ${t.badgeTone || ''}`}>{t.badge}</i> : null}
          </button>
        ))}
      </div>
      {tabs.map((t) => <div key={t.key} className="odt-panel" hidden={on !== t.key}>{t.content}</div>)}
    </div>
  );
}
