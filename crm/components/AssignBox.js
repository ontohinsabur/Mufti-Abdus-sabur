'use client';
import { useActionState } from 'react';
import { assignOrder, assignCustomer } from '@/app/admin/team/actions';
import { ROLE_LABEL } from '@/lib/perms';

// কার দায়িত্বে: অর্ডার বা কাস্টমার
export default function AssignBox({ kind = 'order', id, current, staff, canEdit, title }) {
  const [s, act, busy] = useActionState(kind === 'order' ? assignOrder : assignCustomer, null);
  const cur = staff.find((x) => x.id === current);
  const name = (x) => x.full_name || x.email;
  return (
    <section className="od-card asg">
      <div className="asg-h">
        <span className="asg-ic">📌</span>
        <div><small>{title || 'দায়িত্বে'}</small><b>{cur ? `${name(cur)} · ${ROLE_LABEL[cur.role]}` : 'কাউকে দেওয়া হয়নি'}</b></div>
      </div>
      {canEdit && (
        <form action={act} className="asg-f">
          <input type="hidden" name="id" value={id} />
          <select name="staff" defaultValue={current || ''}>
            <option value="">— কেউ না —</option>
            {staff.filter((x) => kind === 'order' || x.role !== 'admin').map((x) => <option key={x.id} value={x.id}>{name(x)} ({ROLE_LABEL[x.role]})</option>)}
          </select>
          <button className="btn sm" disabled={busy}>{busy ? '...' : 'সেভ'}</button>
        </form>
      )}
      {s?.err && <div className="alert err">{s.err}</div>}{s?.ok && <div className="alert ok">{s.ok}</div>}
    </section>
  );
}
