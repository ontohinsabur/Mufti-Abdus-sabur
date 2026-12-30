'use client';
// সব খোঁজার ঘরে লিখলেই ফল আসে: যে ফর্মে name="q" ঘর আছে, সেটা নিজে থেকেই লাইভ।
// নতুন পাতায় শুধু <form><input name="q" …/></form> রাখলেই চলবে, আলাদা কোড লাগে না।
import { useEffect, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

const BOX = 'input[name="q"]:not([type="hidden"])';
const WAIT = 300; // ms: টাইপ থামার এতক্ষণ পর খোঁজে
const formOf = (el) => {
  const f = el?.closest?.('form');
  return f && f.method === 'get' && !f.getAttribute('action') && f.querySelector(BOX) ? f : null;
};

export default function LiveSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const timer = useRef(null);
  const typed = useRef(false); // শেষ বদলটা কি টাইপ থেকে এসেছে?
  const first = useRef(true);

  useEffect(() => {
    const go = (form) => {
      clearTimeout(timer.current);
      if (!form.isConnected) return;
      const p = new URLSearchParams();
      new FormData(form).forEach((v, k) => { if (typeof v === 'string' && v.trim()) p.append(k, v.trim()); });
      const s = p.toString();
      if (s === new URLSearchParams(location.search).toString()) return;
      typed.current = true;
      window.dispatchEvent(new Event('mas:nav')); // উপরের নীল দাগ
      router.replace(location.pathname + (s ? `?${s}` : ''), { scroll: false });
    };
    const onInput = (e) => {
      if (!e.target.matches?.(BOX)) return;
      const f = formOf(e.target); if (!f) return;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => go(f), WAIT);
    };
    const onChange = (e) => { // একই ফর্মের ড্রপডাউন/তারিখ
      if (!e.target.matches?.('select, input[type="date"]')) return;
      const f = formOf(e.target); if (f) go(f);
    };
    const onSubmit = (e) => {
      const f = formOf(e.target); if (!f) return;
      e.preventDefault(); go(f);
      if (document.activeElement?.matches?.(BOX)) document.activeElement.blur(); // ফোনের কিবোর্ড নামে
    };
    // লিংক বা Back চাপলে জমে থাকা খোঁজা বাদ
    const leave = () => { clearTimeout(timer.current); typed.current = false; };
    const onClick = (e) => { if (e.target.closest?.('a[href]')) leave(); };
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', leave);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('input', onInput);
      document.removeEventListener('change', onChange);
      document.removeEventListener('submit', onSubmit);
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', leave);
    };
  }, [router]);

  // লিংক/ট্যাব/রিসেট দিয়ে এলে ঘরের লেখা নতুন ঠিকানার সাথে মেলানো; টাইপ করার সময় হাত দেওয়া হয় না
  useEffect(() => {
    if (first.current) { // পাতা পুরো চালু হওয়ার আগেই কেউ লিখে ফেললে সেটাই খোঁজে
      first.current = false;
      document.querySelectorAll(BOX).forEach((box) => { if (formOf(box) && box.value !== (search.get('q') || '')) box.dispatchEvent(new Event('input', { bubbles: true })); });
      return;
    }
    if (typed.current) return;
    document.querySelectorAll(BOX).forEach((box) => {
      const f = formOf(box); if (!f) return;
      box.value = search.get('q') || '';
      f.querySelectorAll('select, input[type="date"]').forEach((el) => { el.value = search.get(el.name) || ''; });
    });
  }, [pathname, search]);

  return null;
}
