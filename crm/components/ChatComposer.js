'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { postMessage } from '@/app/support/actions';

// চ্যাটের নিচের লেখার জায়গা: অর্ডার উল্লেখ (📦), লেখা বড় হলে নিজে থেকে বাড়ে, গোল পাঠানোর বোতাম
export default function ChatComposer({ ticketId, orders = [], closed, initialOrder = '' }) {
  const [s, act, busy] = useActionState(postMessage, null);
  const router = useRouter();
  const form = useRef(null);
  const ta = useRef(null);
  const [text, setText] = useState('');
  const [order, setOrder] = useState(orders.some((o) => o.id === initialOrder) ? initialOrder : '');
  const [pick, setPick] = useState(false);
  const sel = orders.find((o) => o.id === order);

  useEffect(() => {
    if (s?.ok) { setText(''); setOrder(''); router.refresh(); if (ta.current) ta.current.style.height = ''; }
  }, [s]); // eslint-disable-line

  const grow = (el) => { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight, 140) + 'px'; };
  const onKey = (e) => {
    // কম্পিউটারে Enter চাপলে পাঠায় (Shift+Enter নতুন লাইন); ফোনে Enter নতুন লাইন
    if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) {
      e.preventDefault();
      if (text.trim() && !busy) form.current?.requestSubmit();
    }
  };

  return (
    <form action={act} ref={form} className="chat-compose">
      {s?.err && <div className="chat-err">{s.err}</div>}
      {closed && <div className="chat-note">এই আলোচনা বন্ধ করা আছে — নতুন বার্তা পাঠালে আবার চালু হবে।</div>}
      {sel && (
        <div className="chat-attach">
          <span>📦 অর্ডার #{sel.order_no}{sel.service_name ? ` · ${sel.service_name}` : ''}</span>
          <button type="button" onClick={() => setOrder('')} aria-label="বাদ দিন">✕</button>
        </div>
      )}
      {pick && (
        <div className="chat-pick">
          <div className="chat-pick-h">কোন অর্ডার উল্লেখ করবেন?<button type="button" onClick={() => setPick(false)} aria-label="বন্ধ">✕</button></div>
          {!orders.length && <p className="muted" style={{ margin: 8 }}>কোনো অর্ডার নেই।</p>}
          {orders.map((o) => (
            <button type="button" key={o.id} className={order === o.id ? 'on' : ''} onClick={() => { setOrder(o.id); setPick(false); ta.current?.focus(); }}>
              <b>#{o.order_no}</b> <span>{o.service_name}</span>
            </button>
          ))}
        </div>
      )}
      <input type="hidden" name="ticket_id" value={ticketId} />
      <input type="hidden" name="order_id" value={order} />
      <div className="chat-bar">
        {orders.length > 0 && (
          <button type="button" className={`chat-ico ${order ? 'on' : ''}`} onClick={() => setPick((v) => !v)} aria-label="অর্ডার উল্লেখ করুন" title="অর্ডার উল্লেখ করুন">📦</button>
        )}
        <textarea ref={ta} name="body" rows={1} value={text} placeholder="বার্তা লিখুন…"
          onChange={(e) => { setText(e.target.value); grow(e.target); }} onKeyDown={onKey} />
        <button className="chat-send" disabled={busy || !text.trim()} aria-label="পাঠান" title="পাঠান">
          {busy ? <span className="chat-spin" /> : (
            <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6l-.01 6.53L15 12 3.39 13.87z" /></svg>
          )}
        </button>
      </div>
    </form>
  );
}
