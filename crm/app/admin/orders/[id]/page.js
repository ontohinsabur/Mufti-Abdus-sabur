import { ClearSentDraft } from '@/components/OrderDraft';
import WaIcon from '@/components/WaIcon';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import Icon from '@/components/Icon';
import WaButton from '@/components/WaButton';
import VerifiedBadge from '@/components/VerifiedBadge';
import RunBar from '@/components/RunBar';
import { CopyText, ShareLink, PostPreview } from '@/components/OrderBits';
import { METHOD } from '@/lib/methods';
import OrderPayments, { PAY_SELECT } from '@/components/OrderPayments';
import { orderText } from '@/lib/orderText';
import { waOrder, waRenew, waInvoice, waDue } from '@/lib/waText';
import { StatusPanel, UnusedPanel } from './controls';
import OdHero from '@/components/od/Hero';
import OdTabs from '@/components/od/Tabs';
import OdMenu from '@/components/od/Menu';
import OdTalk from '@/components/od/Talk';
import OdHistory from '@/components/od/History';
import OdNote from '@/components/od/Note';
import AdminNote from '@/components/od/AdminNote';
import { orderTickets } from '@/lib/orderTalk';
import { presence } from '@/lib/chatTime';
import { STATUS, bnNum } from '@/lib/format';
import { can } from '@/lib/perms';
import { staffList } from '@/lib/staff';
import AssignBox from '@/components/AssignBox';
import ReviewBox from '@/components/ReviewBox';
import PageLink, { PageLinkEdit } from '@/components/PageLink';

const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const when = (d) => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
function left(o) {
  const ms = new Date(o.run_end).getTime() - (o.paused_at ? new Date(o.paused_at).getTime() : Date.now());
  if (ms <= 0) return 'সময় শেষ';
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5), m = Math.floor((ms % 36e5) / 6e4);
  return `বাকি ${d ? bnNum(d) + ' দিন ' : ''}${bnNum(h)} ঘণ্টা ${bnNum(m)} মিনিট`;
}

export default async function AdminOrder({ params, searchParams }) {
  const { supabase, user, profile } = await requireAdmin('orders.view');
  const { id } = await params; const sp = await searchParams;
  const { data: o } = await supabase.from('orders').select('*, profiles!orders_customer_id_fkey(id, full_name, email, phone, whatsapp, status, role)').eq('id', id).maybeSingle();
  if (!o) notFound();
  const [{ data: events }, { data: allocs }, { data: payRows }, tickets, { data: pres }, staff, { data: pendCancel }, { data: review }] = await Promise.all([
    supabase.from('order_events').select('*').eq('order_id', id).order('created_at'),
    supabase.from('payment_allocations').select('amount, payments!inner(method, status, created_at)').eq('order_id', id).eq('payments.status', 'verified'),
    supabase.from('payment_allocations').select(PAY_SELECT).eq('order_id', id),
    orderTickets(supabase, id),
    supabase.from('presence').select('last_seen_at').eq('user_id', o.customer_id).maybeSingle(),
    staffList(supabase),
    supabase.from('approval_requests').select('id').eq('kind', 'cancel_order').eq('target', id).eq('status', 'pending').maybeSingle(),
    supabase.from('order_reviews').select('rating, comment').eq('order_id', id).maybeSingle(),
  ]);
  const c = o.profiles || {};
  const phone = can(profile, 'customers.contact') ? c.whatsapp || c.phone : null;
  const manage = can(profile, 'orders.manage');
  const total = Number(o.total_bdt || 0), paid = Number(o.paid_amount || 0);
  const due = o.status === 'cancelled' ? 0 : Math.max(0, total - paid);
  const lastPay = [...(allocs || [])].sort((a, b) => (a.payments.created_at < b.payments.created_at ? 1 : -1))[0]?.payments;
  const method = lastPay ? METHOD[lastPay.method] || lastPay.method : o.pay_later ? 'বাকি (Pay Later)' : due > 0 ? 'এখনো পেমেন্ট হয়নি' : '—';
  const running = (o.status === 'running' || o.status === 'off') && o.run_end;
  const verifiedPays = (payRows || []).map((r) => r.payments).filter((p) => p?.status === 'verified');
  const waiting = (payRows || []).some((r) => r.payments?.status === 'submitted');
  const copyText = orderText(o, c, { pays: verifiedPays });
  const sendText = waOrder(o, c, { pays: verifiedPays });
  const invUrl = `/invoice/${o.id}`;
  const unreadTalk = tickets.filter((t) => t.last_sender && t.last_sender !== user.id && (!t.admin_read_at || new Date(t.admin_read_at) < new Date(t.last_message_at))).length;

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
          {o.page_name && <><dt>ফেসবুক পেজ</dt><dd><PageLink name={o.page_name} url={o.page_url} />{!o.page_url && o.page_id && can(profile, 'customers.edit') && <PageLinkEdit id={o.page_id} />}</dd></>}
          {o.post_url && <><dt>লিংক</dt><dd className="od-links"><a href={o.post_url} target="_blank" rel="noopener noreferrer">খুলুন</a><CopyText text={o.post_url} /></dd></>}
        </dl>
        <OdNote label="কাস্টমারের নোট" text={o.customer_note} />
        {manage ? <AdminNote id={o.id} text={o.admin_note} /> : <OdNote label="অ্যাডমিন নোট" text={o.admin_note} tone="admin" />}
      </section>
      <details className="od-card od-fold">
        <summary><h2>কাস্টমার</h2><span className="od-fold-name">{c.full_name || c.email}</span><span className="od-fold-ar" aria-hidden="true">⌄</span></summary>
        <dl className="od-kv">
          <dt>নাম</dt><dd>{c.full_name || '—'}<VerifiedBadge profile={c} /></dd>
          <dt>মোবাইল</dt><dd>{phone ? <a href={`tel:${phone}`}>{phone}</a> : '—'}</dd>
          <dt>ইমেইল</dt><dd>{c.email}</dd>
        </dl>
        <Link href={`/admin/customers/${o.customer_id}`} className="od-fold-link">কাস্টমারের প্রোফাইল দেখুন ›</Link>
      </details>
      {o.post_url && <section className="od-card"><h2>ফেসবুক পোস্টের প্রিভিউ</h2><PostPreview url={o.post_url} /></section>}
    </>
  );

  const payments = (
    <>
      <section className="od-card">
        <h2>পেমেন্ট</h2>
        <dl className="od-kv">
          <dt>মোট</dt><dd>{o.total_bdt == null ? 'কোটেশন বাকি' : money(total)}</dd>
          <dt>পরিশোধিত</dt><dd>{money(paid)}</dd>
          <dt>বকেয়া</dt><dd className={due > 0.009 ? 't-bad' : ''}>{money(due)}</dd>
          <dt>মাধ্যম</dt><dd>{method}</dd>
          {o.pay_later && o.due_date && <><dt>Pay Later শেষ তারিখ</dt><dd>{day(o.due_date)}</dd></>}
        </dl>
        {due > 0.009 && can(profile, 'pay.record') && <div className="od-btnrow" style={{ marginTop: 12 }}><Link href={`/admin/payments?tab=record&customer=${o.customer_id}`} className="btn sm">＋ পেমেন্ট রেকর্ড করুন</Link></div>}
        <OrderPayments rows={payRows} admin />
      </section>
      {o.pricing_type === 'per_usd' && can(profile, 'orders.unused') && <UnusedPanel o={o} />}
      {o.total_bdt != null && (
        <section className="od-card">
          <div className="panel-h" style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>ইনভয়েস</h2><span className="mono muted">{o.invoice_no}</span></div>
          <div className="od-btnrow">
            <a className="od-btn" href={invUrl}><Icon name="print" size={18} />দেখুন / প্রিন্ট</a>
            {phone && <WaButton number={phone} className="od-btn" title="WhatsApp"
              text={waInvoice(o, c)}><Icon name="bubble" size={18} />WhatsApp-এ পাঠান</WaButton>}
            <ShareLink url={invUrl} title={`ইনভয়েস ${o.invoice_no || ''}`} />
          </div>
        </section>
      )}
    </>
  );

  return (
    <>
      <TopBar profile={profile} active="/admin/orders" />
      <main className="wrap od">
        <OdHero o={o} customer={c} online={presence(pres?.last_seen_at).online} admin back="/admin/orders" backLabel="সব অর্ডার" />

        <div className="oda">
          {manage ? <Link href={`/admin/orders/${o.id}/edit`} className="oda-b"><span>✏</span>এডিট</Link> : <span className="oda-b dim"><span>✏</span>এডিট</span>}
          <Link href={`/admin/support/new?c=${o.customer_id}&o=${o.id}`} className="oda-b"><span>💬</span>মেসেজ</Link>
          {phone ? <WaButton number={phone} text={sendText} className="oda-b wa" title="WhatsApp"><span><WaIcon size={26} /></span>WhatsApp</WaButton> : <span className="oda-b dim"><span><WaIcon size={26} /></span>WhatsApp</span>}
          {o.total_bdt != null ? <a href={invUrl} className="oda-b"><span>🧾</span>ইনভয়েস</a> : <span className="oda-b dim"><span>🧾</span>ইনভয়েস</span>}
          <OdMenu>
            <CopyText text={copyText} label="📋 বিস্তারিত কপি" className="" />
            {manage && <Link href={`/admin/orders/new?from=${o.id}`}>🔃 আবার অর্ডার</Link>}
            {phone && <a href={`tel:${phone}`}>📞 কল করুন</a>}
            {phone && o.status === 'running' && <WaButton number={phone} text={waRenew(o, c)} className="">⏳ রিনিউয়ের মেসেজ</WaButton>}
            {phone && due > 0.009 && <WaButton number={phone} text={waDue(c, { amount: due, orders: [o], dueDate: o.due_date })} className="">💰 বাকির রিমাইন্ডার</WaButton>}
            <Link href={`/admin/customers/${o.customer_id}`}>👤 কাস্টমারের প্রোফাইল</Link>
            {o.total_bdt != null && <ShareLink url={invUrl} title={`ইনভয়েস ${o.invoice_no || ''}`} className="" />}
          </OdMenu>
        </div>

        {pendCancel && <div className="alert warn">🛡 এই অর্ডার বাতিলের অনুরোধ অ্যাডমিনের অনুমোদনের অপেক্ষায় আছে।</div>}
        {sp?.new && <ClearSentDraft />}
        {sp?.new && <div className="alert ok">অর্ডার তৈরি হয়েছে।</div>}
        {sp?.split && <div className="alert ok">বাকি বাজেট দিয়ে এই নতুন অর্ডার তৈরি হয়েছে।</div>}
        {sp?.edited && <div className="alert ok">অর্ডারের পরিবর্তন সেভ হয়েছে।</div>}
        {waiting && <div className="alert warn">একটি পেমেন্ট যাচাইয়ের অপেক্ষায় আছে — <Link href="/admin/payments?tab=submitted">যাচাই করুন</Link>।</div>}
        {o.split_parent && <div className="alert warn">এটা একটা আগের অর্ডারের বাকি অংশ। <Link href={`/admin/orders/${o.split_parent}`}>আগের অর্ডার দেখুন →</Link></div>}
        {o.split_child && <div className="alert warn">এই অর্ডারের বাকি অংশ নতুন অর্ডারে গেছে। <Link href={`/admin/orders/${o.split_child}`}>নতুন অর্ডার দেখুন →</Link></div>}

        <StatusPanel o={o}>
          {running && (
            <div className="od-run">
              <b>{o.status === 'off' ? 'এড থেমে আছে' : 'এড চলছে'} · শেষ হবে <span>{when(o.run_end)}</span> ({left(o)})</b>
              <small>{o.run_start ? `শুরু: ${when(o.run_start)}` : ''}</small>
              {o.run_start && <div className="od-runbar"><RunBar start={o.run_start} end={o.run_end} paused={o.status === 'off' ? o.paused_at : null} /></div>}
            </div>
          )}
        </StatusPanel>

        <ReviewBox review={review} admin />
        <AssignBox id={o.id} current={o.assigned_to} staff={staff} canEdit={manage} />

        <OdTabs initial={sp?.tab} tabs={[
          { key: 'info', label: 'বিবরণ', content: details },
          { key: 'pay', label: 'পেমেন্ট', badge: due > 0.009 ? 'বাকি' : waiting ? '!' : null, badgeTone: 'warn', content: payments },
          { key: 'chat', label: 'আলোচনা', badge: unreadTalk || (tickets.length ? String(tickets.length) : null), badgeTone: unreadTalk ? 'hot' : '', content: <OdTalk orderId={o.id} tickets={tickets} admin me={user.id} newHref={`/admin/support/new?c=${o.customer_id}&o=${o.id}`} /> },
          { key: 'log', label: 'ইতিহাস', content: <OdHistory events={events} /> },
        ]} />
      </main>
    </>
  );
}
