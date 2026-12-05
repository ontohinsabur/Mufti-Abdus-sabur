'use client';
import { useActionState, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { postMessage } from '@/app/support/actions';
import { saveReply, deleteReply } from '@/app/admin/support/reply-actions';

// চ্যাটের নিচের লেখার জায়গা: অর্ডার উল্লেখ (📦), লেখা বড় হলে নিজে থেকে বাড়ে, গোল পাঠানোর বোতাম
export default function ChatComposer({ ticketId, orders = [], closed, initialOrder = '', replies: initReplies, customerName = '' }) {
  const [replies, setReplies] = useState(initReplies || null);
  const [qr, setQr] = useState(false);
  const [qrEdit, setQrEdit] = useState(false);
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
      {qr && replies && (
        <div className="chat-pick qr-pick">
          <div className="chat-pick-h">⚡ রেডিমেড উত্তর
            <span>
              <button type="button" className="qr-edit" onClick={() => setQrEdit((v) => !v)}>{qrEdit ? 'শেষ' : 'সাজান'}</button>
              <button type="button" onClick={() => setQr(false)} aria-label="বন্ধ">✕</button>
            </span>
          </div>
          {!replies.length && <p className="muted" style={{ margin: 8 }}>এখনো কোনো উত্তর সেভ করা নেই।</p>}
          {replies.map((r) => (
            <div key={r.id} className="qr-row">
              <button type="button" onClick={() => { const v = r.body.replaceAll('{নাম}', customerName); setText((t) => (t.trim() ? t + '\n' : '') + v); setQr(false); setTimeout(() => { if (ta.current) { grow(ta.current); ta.current.focus(); } }, 0); }}>
                <b>{r.title}</b><span>{r.body}</span>
              </button>
              {qrEdit && <button type="button" className="qr-del" aria-label="মুছুন" onClick={async () => { await deleteReply(r.id); setReplies((l) => l.filter((x) => x.id !== r.id)); }}>🗑</button>}
            </div>
          ))}
          <button type="button" className="qr-add" disabled={!text.trim()} onClick={async () => {
            const t = window.prompt('এই উত্তরের ছোট নাম দিন (যেমন: পেমেন্ট পেয়েছি)', text.trim().slice(0, 24));
            if (t === null) return;
            const r = await saveReply(t, text);
            if (r?.row) setReplies((l) => [...l, r.row]);
          }}>＋ লেখা বার্তাটি রেডিমেড হিসেবে সেভ করুন</button>
        </div>
      )}
      <input type="hidden" name="ticket_id" value={ticketId} />
      <input type="hidden" name="order_id" value={order} />
      <div className="chat-bar">
        {replies && <button type="button" className={`chat-ico ${qr ? 'on' : ''}`} onClick={() => { setQr((v) => !v); setPick(false); }} aria-label="রেডিমেড উত্তর" title="রেডিমেড উত্তর">⚡</button>}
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
