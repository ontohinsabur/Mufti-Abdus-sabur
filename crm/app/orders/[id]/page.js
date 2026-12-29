import { ClearSentDraft } from '@/components/OrderDraft';
import WaIcon from '@/components/WaIcon';
import { isStaff } from '@/lib/perms';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import Icon from '@/components/Icon';
import RunBar from '@/components/RunBar';
import { CopyText, ShareLink, PostPreview } from '@/components/OrderBits';
import { METHOD } from '@/lib/methods';
import OrderPayments, { PAY_SELECT } from '@/components/OrderPayments';
import { WHATSAPP } from '@/lib/config';
import { PayTogether, WalletPay } from '@/components/PayForms';
import { dueOrders } from '@/lib/money';
import { STATUS, bnNum } from '@/lib/format';
import OdHero from '@/components/od/Hero';
import OdTabs from '@/components/od/Tabs';
import ReviewBox from '@/components/ReviewBox';
import PageLink from '@/components/PageLink';
import OdMenu from '@/components/od/Menu';
import OdTalk from '@/components/od/Talk';
import OdHistory from '@/components/od/History';
import OdNote from '@/components/od/Note';
import { orderTickets } from '@/lib/orderTalk';

const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
const STEPS = ['গ্রহণ', 'গৃহীত', 'এড রানিং', 'সম্পন্ন'];
function leftText(o) {
  const ms = new Date(o.run_end).getTime() - (o.paused_at ? new Date(o.paused_at).getTime() : Date.now());
  if (ms <= 0) return 'সময় শেষ';
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5);
  return `আর ${d ? bnNum(d) + ' দিন ' : ''}${bnNum(h)} ঘণ্টা বাকি`;
}
const STEP = { pending: 0, accepted: 1, running: 2, off: 2, completed: 3 };

export default async function OrderPage({ params, searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { id } = await params; const sp = await searchParams;
  if (isStaff(profile)) redirect(`/admin/orders/${id}`);
  const { data: o } = await supabase.from('orders').select('*').eq('id', id).maybeSingle();
  if (!o) notFound();
  const [{ data: events }, due, { data: pay }, { data: sum }, { data: allocs }, { data: payRows }, tickets, { data: review }] = await Promise.all([
    supabase.from('order_events').select('*').eq('order_id', id).order('created_at'),
    dueOrders(supabase, user.id),
    supabase.from('settings').select('value').eq('key', 'payment').maybeSingle(),
    supabase.rpc('customer_summary').single(),
    supabase.from('payment_allocations').select('amount, payments!inner(method, status, created_at)').eq('order_id', id),
    supabase.from('payment_allocations').select(PAY_SELECT).eq('order_id', id),
    orderTickets(supabase, id),
    supabase.from('order_reviews').select('rating, comment').eq('order_id', id).maybeSingle(),
  ]);
  const mine = due.filter((d) => d.id === o.id);
  const total = Number(o.total_bdt || 0), paid = Number(o.paid_amount || 0);
  const left = o.status === 'cancelled' ? 0 : Math.max(0, total - paid);
  const waiting = (allocs || []).some((a) => a.payments.status === 'submitted');
  const lastPay = (allocs || []).filter((a) => a.payments.status === 'verified').sort((a, b) => (a.payments.created_at < b.payments.created_at ? 1 : -1))[0]?.payments;
  const step = STEP[o.status] ?? -1;
  const live = (o.status === 'running' || o.status === 'off') && o.run_start && o.run_end;
  const editable = o.status === 'pending'; // গৃহীত হওয়ার আগ পর্যন্ত
  const ad = o.pricing_type === 'per_usd';
  const unreadTalk = tickets.filter((t) => t.last_sender && t.last_sender !== user.id && (!t.customer_read_at || new Date(t.customer_read_at) < new Date(t.last_message_at))).length;

  // "এখন কী হচ্ছে / কী করতে হবে"
  let next;
  if (o.status === 'cancelled') next = { tone: 'bad', icon: '✕', title: 'অর্ডারটি বাতিল হয়েছে', text: 'কোনো প্রশ্ন থাকলে সাপোর্টে লিখুন।' };
  else if (o.quote_status === 'pending' || o.total_bdt == null) next = { tone: 'info', icon: '⏳', title: 'দাম ঠিক করা হচ্ছে', text: 'আমরা দাম ঠিক করে নোটিফিকেশনে জানাব, তারপর পেমেন্ট করবেন।' };
  else if (left > 0.009 && waiting) next = { tone: 'warn', icon: '🔍', title: 'পেমেন্ট যাচাইয়ের অপেক্ষায়', text: 'আপনার পাঠানো টাকা মিলিয়ে দেখা হচ্ছে — SMS মিললে নিজে থেকেই যাচাই হয়ে যাবে।', link: editable && [`/orders/${o.id}/edit`, 'TrxID ভুল হলে ঠিক করুন'] };
  else if (left > 0.009 && o.pay_later) next = { tone: 'warn', icon: '🗓', title: `বাকিতে আছে · ${money(left)}`, text: o.due_date ? `পরিশোধের শেষ তারিখ ${day(o.due_date)}।` : 'সুবিধামতো সময়ে পরিশোধ করুন।', link: ['#pay', 'এখনই পরিশোধ করুন'] };
  else if (left > 0.009) next = { tone: 'warn', icon: '💳', title: `পেমেন্ট করুন · ${money(left)}`, text: 'পেমেন্ট যাচাই হলেই কাজ শুরু হবে।', link: ['#pay', 'পেমেন্ট করুন'] };
  else if (o.status === 'pending' || o.status === 'accepted') next = { tone: 'ok', icon: '✓', title: o.status === 'pending' ? 'অর্ডার পেয়েছি' : 'অর্ডার গৃহীত হয়েছে', text: ad ? 'শিগগিরই এড চালু করা হবে। চালু হলে নোটিফিকেশন পাবেন।' : 'শিগগিরই কাজ শুরু হবে।', link: editable && [`/orders/${o.id}/edit`, 'কিছু বদলাতে চাইলে এডিট করুন'] };
  else if (o.status === 'running') next = { tone: 'live', icon: '▶', title: ad ? 'এড চলছে' : 'কাজ চলছে', text: o.run_end ? `${leftText(o)} · শেষ হবে ${when(o.run_end)}` : '' };
  else if (o.status === 'off') next = { tone: 'info', icon: '⏸', title: 'এড এখন থেমে আছে', text: 'আবার চালু হলে বাকি সময় থেকে চলবে।' };
  else next = { tone: 'ok', icon: '🎉', title: 'অর্ডার সম্পন্ন হয়েছে', text: 'আমাদের সাথে থাকার জন্য ধন্যবাদ!', link: [`/orders/new?from=${o.id}`, '🔃 আবার অর্ডার করুন'] };

  const details = (
    <>
      <section className="od-card">
        <h2>অর্ডারের তথ্য</h2>
        <dl className="od-kv">
          <dt>সার্ভিস</dt><dd>{o.service_name}</dd>
          {o.budget_usd != null && <><dt>ডলার বাজেট</dt><dd>${+Number(o.budget_usd).toFixed(2)}{Number(o.rate_bdt_per_usd) > 0 && <> / ৳{Math.round(Number(o.budget_usd) * Number(o.rate_bdt_per_usd)).toLocaleString('en-US')}</>}{o.spent_usd != null ? ` (খরচ $${Number(o.spent_usd).toFixed(2)})` : ''}</dd></>}
          {o.budget_usd != null && Number(o.duration_days) > 0 && <><dt>দৈনিক বাজেট</dt><dd>${+(Number(o.budget_usd) / Number(o.duration_days)).toFixed(2)} / দিন{Number(o.rate_bdt_per_usd) > 0 && <> · ৳{Math.round(Number(o.budget_usd) * Number(o.rate_bdt_per_usd) / Number(o.duration_days)).toLocaleString('en-US')}</>}</dd></>}
          {o.rate_bdt_per_usd != null && <><dt>রেট</dt><dd>{money(o.rate_bdt_per_usd)} / ডলার</dd></>}
          {o.duration_days != null && <><dt>সময়কাল</dt><dd>{bnNum(o.duration_days)} দিন</dd></>}
          {o.page_name && <><dt>ফেসবুক পেজ</dt><dd><PageLink name={o.page_name} url={o.page_url} /></dd></>}
          {o.post_url && <><dt>লিংক</dt><dd className="od-links"><a href={o.post_url} target="_blank" rel="noopener noreferrer">খুলুন</a><CopyText text={o.post_url} /></dd></>}
        </dl>
        <OdNote label="আপনার নোট" text={o.customer_note} />
        <OdNote label="অ্যাডমিনের নোট" text={o.admin_note} tone="admin" />
      </section>
      {o.post_url && <section className="od-card"><h2>ফেসবুক পোস্টের প্রিভিউ</h2><PostPreview url={o.post_url} /></section>}
    </>
  );

  const payments = (
    <>
      <section className="od-card" id="pay-card">
        <h2>পেমেন্ট</h2>
        <dl className="od-kv">
          <dt>মোট</dt><dd>{o.total_bdt == null ? 'কোটেশন বাকি' : money(total)}</dd>
          <dt>পরিশোধিত</dt><dd>{money(paid)}</dd>
          <dt>বকেয়া</dt><dd className={left > 0.009 ? 't-bad' : ''}>{money(left)}</dd>
          <dt>মাধ্যম</dt><dd>{lastPay ? METHOD[lastPay.method] || lastPay.method : o.pay_later ? 'বাকি (Pay Later)' : '—'}</dd>
          {o.pay_later && o.due_date && <><dt>পরিশোধের শেষ তারিখ</dt><dd>{day(o.due_date)}</dd></>}
        </dl>
        <OrderPayments rows={payRows} />
        {mine.length > 0 && (
          <div style={{ marginTop: 16 }}>
            <PayTogether orders={mine} pay={pay?.value} single />
            {Number(sum?.wallet) > 0 && <WalletPay orderId={o.id} balance={Number(sum.wallet)} />}
          </div>
        )}
      </section>
      {o.total_bdt != null && (
        <section className="od-card">
          <div className="panel-h" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>ইনভয়েস</h2><span className="mono muted">{o.invoice_no}</span></div>
          <div className="od-btnrow">
            <a className="od-btn" href={`/invoice/${o.id}`}><Icon name="print" size={18} />দেখুন / প্রিন্ট</a>
            <ShareLink url={`/invoice/${o.id}`} title={`ইনভয়েস ${o.invoice_no || ''}`} />
          </div>
        </section>
      )}
    </>
  );

  return (
    <>
      <TopBar profile={profile} active="/orders" />
      <main className="wrap od">
        <OdHero o={o} back="/orders" backLabel="আমার অর্ডার" />

        <div className="oda">
          {editable ? <Link href={`/orders/${o.id}/edit`} className="oda-b"><span>✏</span>এডিট</Link> : <span className="oda-b dim" title="অর্ডার গৃহীত হওয়ায় আর এডিট করা যায় না"><span>🔒</span>এডিট</span>}
          <Link href={`/support/new?o=${o.id}`} className="oda-b"><span>💬</span>সাপোর্ট</Link>
          {left > 0.009 && !waiting && o.total_bdt != null ? <a href="#pay" className="oda-b hot"><span>💳</span>পেমেন্ট</a>
            : o.total_bdt != null ? <a href={`/invoice/${o.id}`} className="oda-b"><span>🧾</span>ইনভয়েস</a> : <span className="oda-b dim"><span>🧾</span>ইনভয়েস</span>}
          <Link href={`/orders/new?from=${o.id}`} className="oda-b"><span>🔃</span>আবার</Link>
          <OdMenu>
            <a href={WHATSAPP} target="_blank" rel="noopener noreferrer"><WaIcon size={18} /> WhatsApp-এ জিজ্ঞেস করুন</a>
            {o.total_bdt != null && <a href={`/invoice/${o.id}`}>🧾 ইনভয়েস দেখুন</a>}
            {o.total_bdt != null && <ShareLink url={`/invoice/${o.id}`} title={`ইনভয়েস ${o.invoice_no || ''}`} className="" />}
          </OdMenu>
        </div>

        {sp?.new && <ClearSentDraft />}
        {sp?.new && <div className="alert ok">অর্ডার সফল হয়েছে! অর্ডার নম্বর #{bnNum(o.order_no)}।</div>}
        {sp?.edited && <div className="alert ok">অর্ডারের পরিবর্তন সেভ হয়েছে।</div>}

        <section className={`od-card odn ${next.tone}`}>
          <div className="odn-ic">{next.icon}</div>
          <div className="odn-body">
            <b>{next.title}</b>
            {next.text && <p>{next.text}</p>}
            {next.link && <a href={next.link[0]} className="odn-link">{next.link[1]} ›</a>}
          </div>
        </section>

        {['completed', 'off'].includes(o.status) && <ReviewBox orderId={o.id} review={review} />}

        {o.status !== 'cancelled' && (
          <section className="od-card">
            <div className="oc-steps big">
              {STEPS.map((s, i) => {
                const isLive = i === 2 && live;
                return <span key={s} className={`${i < step || (i === step && !isLive) ? 'done' : ''} ${i === step ? 'cur' : ''}`}>{isLive ? <RunBar start={o.run_start} end={o.run_end} paused={o.status === 'off' ? o.paused_at : null} /> : <i />}{s}</span>;
              })}
            </div>
          </section>
        )}

        <OdTabs initial={sp?.tab} tabs={[
          { key: 'info', label: 'বিবরণ', content: details },
          { key: 'pay', label: 'পেমেন্ট', badge: left > 0.009 && !waiting && o.total_bdt != null ? 'বাকি' : waiting ? '!' : null, badgeTone: 'warn', content: payments },
          { key: 'chat', label: 'আলোচনা', badge: unreadTalk || (tickets.length ? String(tickets.length) : null), badgeTone: unreadTalk ? 'hot' : '', content: <OdTalk orderId={o.id} tickets={tickets} me={user.id} newHref={`/support/new?o=${o.id}`} /> },
          { key: 'log', label: 'ইতিহাস', content: <OdHistory events={events} /> },
        ]} />
      </main>
    </>
  );
}
