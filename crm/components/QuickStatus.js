'use client';
import { useActionState } from 'react';
import { changeStatus } from '@/app/admin/orders/actions';

// অর্ডার কার্ড থেকে এক চাপে পরের ধাপ (গ্রহণ / চালু)
const ICON = {
  check: <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>,
  play: <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" /></svg>,
};

export default function QuickStatus({ id, status, label, icon, tone = 'ok' }) {
  const [s, act, busy] = useActionState(changeStatus, null);
  if (s?.ok) return <span className="ocx-b ok-done">{ICON.check}<span>হয়েছে</span></span>;
  return (
    <form action={act} className="ocx-qs">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} />
      <button className={`ocx-b ${tone}`} disabled={busy} title={s?.err || undefined}>{busy ? <span>হচ্ছে…</span> : <>{icon && ICON[icon]}<span>{label}</span></>}</button>
      {s?.err && <small className="ocx-err">{s.err}</small>}
    </form>
  );
}
