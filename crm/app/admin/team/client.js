'use client';
import { useActionState } from 'react';
import { inviteStaff, setStaff, decideApproval } from './actions';

const Msg = ({ s }) => (s?.err ? <div className="alert err">{s.err}</div> : s?.ok ? <div className="alert ok">{s.ok}</div> : null);

export function InviteForm() {
  const [s, act, busy] = useActionState(inviteStaff, null);
  return (
    <form action={act} className="tm-inv">
      <input name="email" type="email" required placeholder="স্টাফের ইমেইল" />
      <select name="role" defaultValue="assistant"><option value="manager">ম্যানেজার</option><option value="assistant">সহকারী</option></select>
      <button className="btn" disabled={busy}>{busy ? '...' : '＋ যুক্ত করুন'}</button>
      <Msg s={s} />
    </form>
  );
}

export function StaffRow({ m, children }) {
  const [s, act, busy] = useActionState(setStaff, null);
  const off = m.staff_active === false;
  return (
    <div className={`tm-row${off ? ' off' : ''}`}>
      {children}
      <form action={act} className="tm-ctl">
        <input type="hidden" name="id" value={m.id} />
        <input type="hidden" name="active" value={off ? '0' : '1'} />
        <select name="role" defaultValue={m.role} onChange={(e) => e.target.form.requestSubmit()} disabled={busy}>
          <option value="manager">ম্যানেজার</option><option value="assistant">সহকারী</option><option value="customer">টিম থেকে সরান</option>
        </select>
      </form>
      <form action={act}>
        <input type="hidden" name="id" value={m.id} /><input type="hidden" name="role" value={m.role} />
        <input type="hidden" name="active" value={off ? '1' : '0'} />
        <button className={`btn sm ${off ? '' : 'ghost'}`} disabled={busy}>{off ? '▶ চালু করুন' : '⏸ এক্সেস বন্ধ'}</button>
      </form>
      <Msg s={s} />
    </div>
  );
}

export function ApprovalCard({ a, children }) {
  const [s, act, busy] = useActionState(decideApproval, null);
  if (s?.ok) return <div className="alert ok">{s.ok}</div>;
  return (
    <div className="tm-appr">
      {children}
      <form action={act} className="tm-appr-f">
        <input type="hidden" name="id" value={a.id} />
        <input name="note" placeholder="নোট (ঐচ্ছিক)" />
        <button name="ok" value="1" className="btn sm" disabled={busy}>✓ অনুমোদন</button>
        <button name="ok" value="0" className="btn sm ghost" disabled={busy}>✕ বাতিল</button>
      </form>
      <Msg s={s} />
    </div>
  );
}
