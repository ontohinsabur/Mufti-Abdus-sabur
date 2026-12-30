import Link from 'next/link';
import Icon from './Icon';
import PostThumb from './PostThumb';
import CopyButton from './CopyButton';
import WaButton from './WaButton';
import WaIcon from './WaIcon';
import RunBar from './RunBar';
import VerifiedBadge from './VerifiedBadge';
import QuickStatus from './QuickStatus';
import { bnNum } from '@/lib/format';
import { orderText } from '@/lib/orderText';
import { waOrder, waRenew } from '@/lib/waText';

const STEPS = ['গ্রহণ', 'গৃহীত', 'এড রানিং', 'সম্পন্ন'];
const STEP = { pending: 0, accepted: 1, running: 2, off: 2, completed: 4 };
const STL = { pending: 'অপেক্ষমাণ', accepted: 'গৃহীত', running: 'এড রানিং', off: 'অফ', completed: 'সম্পন্ন', cancelled: 'বাতিল' };
export const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const short = (d) => new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'short', timeZone: 'Asia/Dhaka' });
const stamp = (d) => {
  const t = new Date(d), today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  const same = t.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }) === today;
  return same ? t.toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : short(d);
};
const since = (d) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4));
  if (m < 60) return `${bnNum(m)} মিনিট`;
  const h = Math.floor(m / 60); if (h < 24) return `${bnNum(h)} ঘণ্টা`;
  return `${bnNum(Math.floor(h / 24))} দিন`;
};

export function left(o, withMin = false) {
  if (!o.run_end) return null;
  const ms = new Date(o.run_end).getTime() - (o.paused_at ? new Date(o.paused_at).getTime() : Date.now());
  if (ms <= 0) return { text: 'সময় শেষ', soon: true };
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  const text = d ? `আর ${bnNum(d)} দিন ${bnNum(h)} ঘণ্টা` : `আর ${bnNum(h)} ঘণ্টা${withMin ? ` ${bnNum(m)} মি.` : ''}`;
  return { text, soon: ms < 864e5 };
}

// অর্ডার কার্ড — অ্যাডমিন ও কাস্টমার দুই জায়গাতেই
// inProfile: এডমিনের কাস্টমার-প্রোফাইল পাতা — কাস্টমারের নাম বারবার না দেখিয়ে পেজের নাম শিরোনামে, সঙ্গে রেট/বাকির তথ্য
export default function OrderCard({ o, admin = true, staffName, canStatus = true, inProfile = false }) {
  const base = admin ? '/admin/orders' : '/orders';
  const step = STEP[o.status] ?? -1;
  const cancelled = o.status === 'cancelled';
  const quote = o.total_bdt == null;
  const due = cancelled ? 0 : Math.max(0, Number(o.total_bdt || 0) - Number(o.paid_amount || 0));
  const live = (o.status === 'running' || o.status === 'off') && o.run_start && o.run_end;
  const t = live ? left(o) : null;
  const c = o.profiles || {};
  const rv = Array.isArray(o.order_reviews) ? o.order_reviews[0] : o.order_reviews;
  const budget = o.budget_usd != null ? `$${bnNum(Number(o.budget_usd))}${o.duration_days ? ` × ${bnNum(o.duration_days)} দিন` : ''}` : null;

  let note = null;
  if (cancelled) note = ['এই অর্ডার বাতিল করা হয়েছে', 'bad'];
  else if (o.status === 'pending') note = admin
    ? [`${since(o.created_at)} ধরে অপেক্ষায় · ${quote ? 'দাম ঠিক করা বাকি' : 'দাম ঠিক আছে'} · ${Number(o.paid_amount) > 0 ? 'পেমেন্ট এসেছে' : 'পেমেন্ট আসেনি'}`, 'warn']
    : ['গ্রহণের আগ পর্যন্ত অর্ডার এডিট করতে পারবেন', 'mute'];
  else if (o.status === 'accepted') note = admin ? [staffName ? `দায়িত্বে: ${staffName}` : 'গৃহীত · এখনো কারও দায়িত্বে দেওয়া হয়নি', 'mute'] : ['অর্ডার গৃহীত হয়েছে · শিগগির চালু হবে', 'mute'];
  else if (t) note = [`${t.text}${o.paused_at ? ' (থেমে আছে)' : ''} · শেষ ${short(o.run_end)}`, t.soon ? 'warn' : 'ok'];
  else if (o.status === 'completed') note = rv ? [`${'★'.repeat(rv.rating)}${'☆'.repeat(5 - rv.rating)}${rv.comment ? ` “${rv.comment}”` : ''}`, 'star'] : admin ? ['সম্পন্ন · রিভিউ আসেনি', 'mute'] : null;

  let primary;
  if (admin && canStatus && o.status === 'pending') primary = <QuickStatus id={o.id} status="accepted" label="গ্রহণ" icon="check" />;
  else if (admin && canStatus && o.status === 'accepted' && !quote) primary = <QuickStatus id={o.id} status="running" label="চালু" icon="play" tone="pri" />;
  else if (!admin && !cancelled && !quote && due > 0.009) primary = <Link href="/payments" className="ocx-b pri">{money(due)} দিন</Link>;
  else if (!admin && o.status === 'pending') primary = <Link href={`/orders/${o.id}/edit`} className="ocx-b pri">এডিট করুন</Link>;
  else primary = <Link href={`${base}/${o.id}`} className="ocx-b pri"><Icon name="eye" size={18} />বিস্তারিত</Link>;

  return (
    <article className={`ocx st-${o.status}`}>
      <div className="ocx-head">
        <Link href={`${base}/${o.id}`} className="ocx-pic" aria-label={`অর্ডার #${o.order_no}`}><PostThumb url={o.post_url} /></Link>
        <Link href={`${base}/${o.id}`} className="ocx-who">
          {inProfile ? (<>
            <span className="ocx-name">{o.page_name && <i className="ocx-fb">f</i>}<b>{o.page_name || o.service_name}</b></span>
            <small>{o.service_name} · <span className="ocx-no">#{o.order_no}<CopyButton text={`#${o.order_no}`} className="ocx-cp" title="অর্ডার নম্বর কপি" size={13} /></span> · {stamp(o.created_at)}</small>
            {(budget || o.rate_bdt_per_usd || o.pay_later) && <small className="ocx-page">{budget}{budget && o.rate_bdt_per_usd && <em>·</em>}{o.rate_bdt_per_usd && `রেট ৳${bnNum(Number(o.rate_bdt_per_usd))}/$`}{o.pay_later && <span className="ocx-pl">বাকিতে</span>}</small>}
          </>) : (<>
          <span className="ocx-name"><b>{admin ? (c.full_name || c.email) : (o.page_name || o.service_name)}</b>{admin && <VerifiedBadge profile={c} size={16} />}</span>
          <small>{o.service_name} · <span className="ocx-no">#{o.order_no}<CopyButton text={`#${o.order_no}`} className="ocx-cp" title="অর্ডার নম্বর কপি" size={13} /></span> · {stamp(o.created_at)}</small>
          {(o.page_name && admin) || budget ? <small className="ocx-page">{o.page_name && admin && <><i>f</i>{o.page_name}</>}{o.page_name && admin && budget && <em>·</em>}{budget}</small> : null}
          </>)}
        </Link>
        <span className="ocx-tags"><span className={`ocx-st s-${o.status}`}>{STL[o.status]}</span>{admin && o.work_type === 'health' && <span className="wt-pill health">হেলথ</span>}{/^https?:\/\//i.test(o.post_url || '') && <a href={o.post_url} target="_blank" rel="noopener noreferrer" className="ocx-pg" aria-label={`অর্ডার #${o.order_no}-এর পোস্ট খুলুন`}>পোস্ট ↗</a>}</span>
      </div>

      {!cancelled && (
        <div className="ocx-steps">
          {STEPS.map((s, i) => {
            const isLive = i === 2 && live;
            const cls = i < step ? 'done' : i === step ? 'cur' : '';
            return <span key={s} className={cls}>{isLive ? <RunBar start={o.run_start} end={o.run_end} paused={o.status === 'off' ? o.paused_at : null} /> : <i />}{i === 2 && o.status === 'off' ? 'অফ' : s}</span>;
          })}
        </div>
      )}
      {note && <p className={`ocx-note ${note[1]}`}>{note[0]}{!admin && o.status === 'completed' && !rv && <Link href={`/orders/${o.id}#review`}>★ রিভিউ দিন ›</Link>}</p>}
      {!note && !admin && o.status === 'completed' && <p className="ocx-note star"><Link href={`/orders/${o.id}#review`}>★ কেমন হলো? রিভিউ দিন ›</Link></p>}

      <div className="ocx-money">
        <span>মোট <b className={cancelled ? 'cut' : ''}>{quote ? 'কোটেশন বাকি' : money(o.total_bdt)}</b></span>
        {cancelled ? <em className="void">বাতিল</em> : !quote && (due > 0.009
          ? <em className="due">বাকি {money(due)}{o.due_date ? ` · ${short(o.due_date)}` : ''}</em>
          : <em className="paid">✓ পরিশোধিত</em>)}
      </div>

      <div className={`ocx-acts ${admin ? 'adm' : 'cus'}`}>
        {primary}
        <Link href={`/invoice/${o.id}`} className="ocx-b"><Icon name="invoice" size={17} />ইনভয়েস</Link>
        {admin ? (<>
          <CopyButton text={orderText(o, c)} className="ocx-i" title="অর্ডারের বিস্তারিত কপি" />
          {(c.whatsapp || c.phone) && (
            <WaButton number={c.whatsapp || c.phone} className="ocx-i wa" title="হোয়াটসঅ্যাপ"
              text={o.status === 'running' && o.run_end && new Date(o.run_end) - Date.now() < 864e5 ? waRenew(o, c) : waOrder(o, c)}><WaIcon size={20} /></WaButton>
          )}
          <Link href={`${base}/new?from=${o.id}`} className="ocx-i" title="আবার অর্ডার" aria-label="আবার অর্ডার"><Icon name="refresh" size={18} /></Link>
        </>) : <Link href={`${base}/new?from=${o.id}`} className="ocx-b"><Icon name="refresh" size={17} />আবার</Link>}
      </div>
    </article>
  );
}
