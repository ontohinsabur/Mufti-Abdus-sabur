'use client';
// Reorder the admin sidebar: drag an item by its handle (works with finger or mouse), or use ▲ ▼.
import { useRef, useState, useTransition } from 'react';
import Icon from '@/components/Icon';
import { saveMenuOrder } from './actions';

export default function MenuOrder({ items, defaults, kind = 'admin_menu', title, hint }) {
  const [list, setList] = useState(items);
  const [drag, setDrag] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, start] = useTransition();
  const box = useRef(null);
  const dirty = list.map((x) => x[0]).join('|') !== items.map((x) => x[0]).join('|');

  const move = (from, to) => setList((l) => {
    if (to < 0 || to >= l.length || from === to) return l;
    const n = [...l]; const [x] = n.splice(from, 1); n.splice(to, 0, x); return n;
  });
  const onDown = (i) => (e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); setDrag(i); setMsg(null); };
  const onMove = (e) => {
    if (drag === null || !box.current) return;
    const rows = [...box.current.querySelectorAll('[data-row]')];
    const y = e.clientY;
    let to = rows.findIndex((r) => { const b = r.getBoundingClientRect(); return y < b.top + b.height / 2; });
    if (to === -1) to = rows.length - 1;
    if (to !== drag) { move(drag, to); setDrag(to); }
  };
  const onUp = () => setDrag(null);
  const save = (order) => start(async () => { const r = await saveMenuOrder(order, kind); setMsg(r); });

  return (
    <section className="card mo">
      {title && <h2 style={{ marginTop: 0 }}>{title}</h2>}
      <p className="muted" style={{ marginTop: 0 }}>{hint || 'বাম পাশের ⠿ চিহ্ন ধরে ওপরে-নিচে টেনে আনুন, অথবা ▲ ▼ চাপুন। যেগুলো বেশি দরকার সেগুলো ওপরে রাখুন, তারপর সংরক্ষণ করুন।'}</p>
      <div ref={box} className="mo-list" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        {list.map(([href, label, icon], i) => (
          <div key={href} data-row className={`mo-row ${drag === i ? 'drag' : ''}`}>
            <button type="button" className="mo-grip" aria-label="টেনে সরান" onPointerDown={onDown(i)}>⠿</button>
            <Icon name={icon} />
            <span className="mo-label">{label}</span>
            <span className="mo-arrows">
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="ওপরে">▲</button>
              <button type="button" onClick={() => move(i, i + 1)} disabled={i === list.length - 1} aria-label="নিচে">▼</button>
            </span>
          </div>
        ))}
      </div>
      {msg?.err && <div className="alert err">{msg.err}</div>}
      {msg?.ok && <div className="alert ok">{msg.ok}</div>}
      <div className="mo-actions">
        <button type="button" className="btn" disabled={busy || !dirty} onClick={() => save(list.map((x) => x[0]))}>{busy ? 'সংরক্ষণ হচ্ছে…' : 'সংরক্ষণ করুন'}</button>
        <button type="button" className="btn ghost" disabled={busy} onClick={() => { setList(defaults); save(null); }}>আগের মতো করুন</button>
      </div>
    </section>
  );
}
