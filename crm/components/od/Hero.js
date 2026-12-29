import Link from 'next/link';
import PostThumb from '@/components/PostThumb';
import VerifiedBadge from '@/components/VerifiedBadge';
import CopyButton from '@/components/CopyButton';
import PageLink from '@/components/PageLink';
import { STATUS, bnNum } from '@/lib/format';

const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });

// ওপরের সারসংক্ষেপ: অর্ডার নম্বর, সার্ভিস, অবস্থা, কাস্টমার/পেজ, টাকার হিসাব, পোস্টের ছবি
export default function OdHero({ o, customer, online, admin, back, backLabel }) {
  const total = Number(o.total_bdt || 0), paid = Number(o.paid_amount || 0);
  const due = o.status === 'cancelled' ? 0 : Math.max(0, total - paid);
  const quote = o.total_bdt == null;
  return (
    <section className="odh">
      <div className="odh-top">
        <Link href={back} className="odh-back" aria-label="ফিরে যান">‹ {backLabel}</Link>
        <small>{when(o.created_at)}</small>
      </div>
      <div className="odh-main">
        {o.post_url && <div className="odh-thumb"><PostThumb url={o.post_url} /></div>}
        <div className="odh-info">
          <div className="odh-no">অর্ডার <span className="en-no">#{o.order_no}</span><CopyButton text={`#${o.order_no}`} className="odh-copy" title="অর্ডার নম্বর কপি" /></div>
          <h1>{o.service_name}</h1>
          <div className="od-pills">
            <em className={`s-${o.status}`}>● {STATUS[o.status]?.label}</em>
            {!quote && (due > 0.009 ? <em className="due">● বাকি</em> : <em className="paid">● পরিশোধিত</em>)}
            {admin && o.work_type === 'health' && <em className="wt-pill health">হেলথ</em>}
            {o.pay_later && due > 0.009 && <em className="due">Pay Later</em>}
          </div>
        </div>
      </div>
      {((admin && customer) || o.page_name) && (
        <div className="odh-meta">
          {admin && customer && (
            <Link href={`/admin/customers/${customer.id}`} className="odh-cust">
              <span className={`odh-dot ${online ? 'on' : ''}`} />{customer.full_name || customer.email}<VerifiedBadge profile={customer} size={14} />
            </Link>
          )}
          {o.page_name && <div className="odh-page">📘 <PageLink name={o.page_name} url={o.page_url} />{o.budget_usd != null && <> · <b>${Number(o.budget_usd).toFixed(2)}</b> × {bnNum(o.duration_days)} দিন</>}</div>}
        </div>
      )}
      <div className="odh-money">
        <div><small>মোট</small><b>{quote ? 'কোটেশন বাকি' : money(total)}</b></div>
        <div><small>পরিশোধিত</small><b className="t-ok">{money(paid)}</b></div>
        <div><small>বকেয়া</small><b className={due > 0.009 ? 't-bad' : ''}>{money(due)}</b></div>
      </div>
    </section>
  );
}
