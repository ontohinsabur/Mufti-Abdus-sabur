import { STATUS } from '@/lib/format';
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });

export default function OdHistory({ events }) {
  return (
    <div className="od-card">
      <h2>অর্ডারের ইতিহাস</h2>
      <ul className="timeline">
        {[...(events || [])].reverse().map((e) => (
          <li key={e.id}><b>{e.to_status ? STATUS[e.to_status]?.label : 'আপডেট'}</b> <span className="muted">{when(e.created_at)}</span>{e.note && <div className="muted">{e.note}</div>}</li>
        ))}
      </ul>
    </div>
  );
}
