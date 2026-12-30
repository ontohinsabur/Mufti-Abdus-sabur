'use client';
// Thin blue bar at the top that starts the moment a link is tapped and finishes
// when the new page arrives, so a tap never looks like nothing happened.
// If the new page takes a moment, its outline (skeleton) covers the old content;
// the top bar and bottom nav stay on screen.
import { useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

// downloads and hand-offs never bring a new page, so they get no skeleton
const NO_SKEL = /\/(export|api|auth|print)(\/|$)/;

export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState('idle'); // idle | run | done
  const [skel, setSkel] = useState(false);
  const timer = useRef(null);
  const skelTimer = useRef(null);

  // a new page has arrived: finish the bar
  useEffect(() => {
    clearTimeout(skelTimer.current); setSkel(false);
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
      clearTimeout(skelTimer.current); setSkel(false);
      // same page with another filter/tab keeps its content on screen
      if (url.pathname !== location.pathname && !NO_SKEL.test(url.pathname) && document.querySelector('.topactions')) {
        skelTimer.current = setTimeout(() => setSkel(true), 150);
      }
    };
    const onPop = () => { clearTimeout(skelTimer.current); setSkel(false); setState('run'); };
    const onLive = () => { clearTimeout(timer.current); setState('run'); }; // components/LiveSearch.js
    document.addEventListener('click', onClick, true);
    window.addEventListener('mas:nav', onLive);
    window.addEventListener('popstate', onPop);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('mas:nav', onLive);
    };
  }, []);

  // safety: never leave the bar stuck (e.g. navigation cancelled)
  useEffect(() => {
    if (state !== 'run') return;
    const t = setTimeout(() => { setState('done'); setSkel(false); }, 15000);
    return () => clearTimeout(t);
  }, [state]);

  if (state === 'idle') return null;
  return (
    <>
      <div className={`nav-progress ${state}`} aria-hidden="true" />
      {skel && state === 'run' && (
        <div className="nav-skel" role="status" aria-label="পাতা খুলছে">
          <i className="t" /><div className="g"><i /><i /><i /><i /></div><i className="c" /><i className="c" /><i className="c" />
        </div>
      )}
    </>
  );
}
