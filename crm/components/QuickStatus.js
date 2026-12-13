'use client';
import { useActionState } from 'react';
import { changeStatus } from '@/app/admin/orders/actions';

// অর্ডার কার্ড থেকে এক চাপে পরের ধাপ (গ্রহণ / চালু)
export default function QuickStatus({ id, status, label, tone = 'ok' }) {
  const [s, act, busy] = useActionState(changeStatus, null);
  if (s?.ok) return <span className="ocx-b ok-done">✓ হয়েছে</span>;
  return (
    <form action={act} className="ocx-qs">
      <input type="hidden" name="id" value={id} /><input type="hidden" name="status" value={status} />
      <button className={`ocx-b ${tone}`} disabled={busy} title={s?.err || undefined}>{busy ? '…' : label}</button>
      {s?.err && <small className="ocx-err">{s.err}</small>}
    </form>
  );
}
