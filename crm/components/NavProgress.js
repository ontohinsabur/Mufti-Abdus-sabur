'use client';
// Thin blue bar at the top that starts the moment a link is tapped and finishes
// when the new page arrives, so a tap never looks like nothing happened.
// The current page (with its top bar and bottom nav) stays on screen meanwhile.
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState('idle'); // idle | run | done
  const timer = useRef(null);

  // a new page has arrived: finish the bar
  useEffect(() => {
    setState((s) => (s === 'run' ? 'done' : s));
  }, [pathname, search]);

  useEffect(() => {
    if (state !== 'done') return;
    timer.current = setTimeout(() => setState('idle'), 350);
    return () => clearTimeout(timer.current);
  }, [state]);

  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      let url;
      try { url = new URL(a.href, location.href); } catch { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return; // same page / hash
      clearTimeout(timer.current);
      setState('run');
    };
    const onPop = () => setState('run');
    document.addEventListener('click', onClick, true);
    window.addEventListener('popstate', onPop);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  // safety: never leave the bar stuck (e.g. navigation cancelled)
  useEffect(() => {
    if (state !== 'run') return;
    const t = setTimeout(() => setState('done'), 15000);
    return () => clearTimeout(t);
  }, [state]);

  if (state === 'idle') return null;
  return <div className={`nav-progress ${state}`} aria-hidden="true" />;
}
