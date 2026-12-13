import Link from 'next/link';
import { bnNum } from '@/lib/format';

const tk = (x) => '৳' + bnNum(Math.round(Number(x || 0) * 100) / 100);
const day = (d) => new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' });

// একটা ইনভয়েসের কার্ড: নম্বর, কে/কী, টাকা, অবস্থা, পরিশোধের দাগ, বোতাম
export default function InvoiceCard({ o, who, extra }) {
  const total = Number(o.total_bdt || 0), paid = Math.min(Number(o.paid_amount || 0), total);
  const st = o.status === 'cancelled' ? ['বাতিল', 'x'] : o.due <= 0.009 ? ['পরিশোধিত', 'ok'] : paid > 0 ? ['আংশিক', 'warn'] : ['বাকি', 'bad'];
  const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
  return (
    <article className="ivl-card">
      <Link href={`/invoice/${o.id}`} className="ivl-top">
        <span className="ivl-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 2h9l5 5v15H6z" /><path d="M14 2v6h6M9 13h7M9 17h5" /></svg></span>
        <span className="ivl-info"><b className="ivl-no">{o.invoice_no || `#${o.order_no}`}</b><b>{who}</b><small>{o.service_name}{o.page_name ? ` · ${o.page_name}` : ''} · {day(o.created_at)}</small></span>
        <span className="ivl-amt"><b>{tk(total)}</b><em className={st[1]}>{st[0]}</em></span>
      </Link>
      {o.status !== 'cancelled' && <div className="ivl-prog"><span><i className={st[1]} style={{ width: `${pct}%` }} /></span><small>{o.due > 0.009 ? `বাকি ${tk(o.due)}` : `পরিশোধ ${tk(paid)}`}</small></div>}
      <div className="ivl-acts">
        <Link href={`/invoice/${o.id}`}>দেখুন</Link>
        <Link href={`/invoice/${o.id}?download=1`}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>PDF</Link>
        {extra}
      </div>
    </article>
  );
}
