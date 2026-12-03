import Link from 'next/link';
import { bnDate } from '@/lib/format';

// orders: { [id]: { order_no, service_name } } — বার্তায় উল্লেখ করা অর্ডার দেখাতে
export default function SupportThread({ msgs, me, orders = {}, admin = false }) {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {!(msgs || []).length && <p className="muted">এখনো কোনো বার্তা নেই।</p>}
      {(msgs || []).map((m) => {
        const o = m.order_id && orders[m.order_id];
        return (
          <div key={m.id} className={`bubble ${m.sender === me ? 'me' : 'them'}`}>
            {!admin && m.sender !== me && <div className="bubble-who">অ্যাডমিন</div>}
            {o && <Link className="bubble-order" href={`${admin ? '/admin/orders' : '/orders'}/${m.order_id}`}>📦 অর্ডার #{o.order_no}{o.service_name ? ` · ${o.service_name}` : ''}</Link>}
            {m.body}
            <div style={{ fontSize: '.75rem', opacity: .75, marginTop: 4 }}>{bnDate(m.created_at)}</div>
          </div>
        );
      })}
    </div>
  );
}
