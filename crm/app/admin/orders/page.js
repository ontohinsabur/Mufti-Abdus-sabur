import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import OrderCard from '@/components/OrderCard';
import AutoSelect from '@/components/AutoSelect';
import Pager, { paginate } from '@/components/Pager';
import { staffList } from '@/lib/staff';
import { can } from '@/lib/perms';
import { bnNum } from '@/lib/format';

export const metadata = { title: 'অর্ডার | MAS CRM' };
const CHIPS = [['all', 'সব', null], ['active', 'চলমান', null], ['pending', 'অপেক্ষমাণ', '#f59e0b'], ['accepted', 'গৃহীত', '#3b82f6'], ['running', 'এড রানিং', '#22c55e'],
  ['off', 'অফ', '#94a3b8'], ['completed', 'সম্পন্ন', '#6366f1'], ['cancelled', 'বাতিল', '#ef4444'], ['due', 'বাকি', '#ef4444']];
const SORTS = [['new', 'নতুন আগে'], ['urgent', 'জরুরি আগে'], ['old', 'পুরনো আগে'], ['due', 'বাকি বেশি আগে']];
const ACTIVE = ['pending', 'accepted', 'running', 'off'];
const isDue = (o) => !['off', 'cancelled'].includes(o.status) && o.payment_status !== 'paid' && o.total_bdt != null;
const ago = (d) => { const h = Math.floor((Date.now() - new Date(d)) / 36e5); return h < 1 ? `${bnNum(Math.max(1, Math.round((Date.now() - new Date(d)) / 6e4)))} মিনিট` : h < 24 ? `${bnNum(h)} ঘণ্টা` : `${bnNum(Math.floor(h / 24))} দিন`; };

export default async function AdminOrders({ searchParams }) {
  const { supabase, profile } = await requireAdmin('orders.view');
  const sp = (await searchParams) || {};
  const st = CHIPS.some(([k]) => k === sp.status) ? sp.status : 'all';
  const sort = SORTS.some(([k]) => k === sp.sort) ? sp.sort : 'new';
  const wt = ['legal', 'health'].includes(sp.wt) ? sp.wt : '';
  const q = (sp.q || '').trim().slice(0, 80);
  let query = supabase.from('orders').select('*, profiles!orders_customer_id_fkey(full_name, email, phone, whatsapp, status, role), order_reviews(rating, comment)').order('created_at', { ascending: false }).limit(400);
  if (st === 'active') query = query.in('status', ACTIVE);
  else if (st === 'due') query = query.not('status', 'in', '(off,cancelled)').neq('payment_status', 'paid').not('total_bdt', 'is', null);
  else if (st !== 'all') query = query.eq('status', st);
  if (wt) query = query.eq('work_type', wt);
  let liteQ = supabase.from('orders').select('status, payment_status, total_bdt, created_at, run_end, paused_at').limit(5000);
  if (wt) liteQ = liteQ.eq('work_type', wt);
  const [{ data }, { data: lite }, staff] = await Promise.all([
    query,
    liteQ,
    staffList(supabase),
  ]);
  const cnt = { all: (lite || []).length, active: 0, due: 0 };
  (lite || []).forEach((o) => { cnt[o.status] = (cnt[o.status] || 0) + 1; if (ACTIVE.includes(o.status)) cnt.active++; if (isDue(o)) cnt.due++; });
  const pend = (lite || []).filter((o) => o.status === 'pending');
  const oldest = pend.reduce((a, o) => (!a || o.created_at < a ? o.created_at : a), null);
  const dayEnd = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }) + 'T23:59:59+06:00');
  const endToday = (lite || []).filter((o) => o.status === 'running' && !o.paused_at && o.run_end && new Date(o.run_end) <= dayEnd && new Date(o.run_end) > new Date()).length;
  const today = (lite || []).filter((o) => new Date(o.created_at) >= new Date(dayEnd.getTime() - 864e5 + 1000)).length;

  const k = q.toLowerCase().replace(/^#/, '');
  const digits = k.replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
  let orders = (data || []).filter((o) => !k || String(o.order_no) === digits || [o.profiles?.full_name, o.profiles?.email, o.profiles?.phone, o.profiles?.whatsapp, o.post_url, o.customer_note, o.admin_note, o.page_name, o.service_name, o.invoice_no]
    .some((x) => (x || '').toLowerCase().includes(k)));
  const dueOf = (o) => (o.status === 'cancelled' ? 0 : Math.max(0, Number(o.total_bdt || 0) - Number(o.paid_amount || 0)));
  const urg = (o) => (o.status === 'pending' ? 0 : o.status === 'running' && o.run_end ? 1 : o.status === 'accepted' ? 2 : 3);
  if (sort === 'old') orders = [...orders].reverse();
  else if (sort === 'due') orders = [...orders].sort((a, b) => dueOf(b) - dueOf(a));
  else if (sort === 'urgent') orders = [...orders].sort((a, b) => urg(a) - urg(b) || (urg(a) === 1 ? new Date(a.run_end) - new Date(b.run_end) : new Date(a.created_at) - new Date(b.created_at)));
  const pg = paginate(orders, sp, 12);
  const sname = Object.fromEntries(staff.map((s) => [s.id, s.full_name || s.email]));
  const link = (x) => '/admin/orders?' + new URLSearchParams(Object.entries({ status: st, sort, q, wt, ...x }).filter(([kk, v]) => v && !(kk === 'status' && v === 'all') && !(kk === 'sort' && v === 'new'))).toString();
  const canSt = can(profile, 'orders.status');

  return (
    <>
      <TopBar profile={profile} active="/admin/orders" />
      <main className="wrap pp">
        {sp.deleted && <div className="alert ok">অর্ডারটি ডিলিট হয়েছে।</div>}
        <div className="pp-head">
          <div><h1>অর্ডার</h1><p>মোট {bnNum(cnt.all)}টি{today ? ` · আজ নতুন ${bnNum(today)}টি` : ''}</p></div>
          {can(profile, 'orders.manage') && <Link href="/admin/orders/new" className="pp-new">＋ নতুন অর্ডার</Link>}
        </div>
        {(pend.length > 0 || endToday > 0) && (
          <Link href={pend.length ? link({ status: 'pending', sort: 'old' }) : link({ status: 'running', sort: 'urgent' })} className="ol-alert">
            <b>{bnNum(pend.length || endToday)}</b>
            <span><b>{pend.length ? `${bnNum(pend.length)}টি অর্ডার অপেক্ষায় আছে` : `${bnNum(endToday)}টি এড আজ শেষ হবে`}</b>
              <small>{[pend.length && oldest ? `সবচেয়ে পুরনোটি ${ago(oldest)} ধরে` : '', pend.length && endToday ? `${bnNum(endToday)}টি এড আজ শেষ হবে` : ''].filter(Boolean).join(' · ') || 'দেখে নিন'}</small></span>
            <span aria-hidden="true" style={{ flex: '0 0 auto' }}>›</span>
          </Link>
        )}
        <nav className="wt-tabs" aria-label="কাজের ধরন">{[['', 'সব'], ['legal', 'লিগ্যাল'], ['health', 'হেলথ']].map(([key, l]) => <Link key={key} href={link({ wt: key })} className={wt === key ? 'on' : ''}>{l}</Link>)}</nav>
        <form className="ph-search">
          {wt && <input type="hidden" name="wt" value={wt} />}
          {st !== 'all' && <input type="hidden" name="status" value={st} />}{sort !== 'new' && <input type="hidden" name="sort" value={sort} />}
          <label htmlFor="olq" className="sr-only">খুঁজুন</label>
          <input id="olq" name="q" defaultValue={q} placeholder="অর্ডার #, নাম, মোবাইল, পেজ, লিংক বা নোট" />
          <button className="btn">খুঁজুন</button>
        </form>
        <nav className="pp-chips ol-chips">
          {CHIPS.map(([key, l, dot]) => <Link key={key} href={link({ status: key })} className={st === key ? 'on' : ''}>{dot && <i style={{ background: dot }} />}{l}<small>{bnNum(cnt[key] || 0)}</small></Link>)}
        </nav>
        <form className="ol-bar">
          {wt && <input type="hidden" name="wt" value={wt} />}
          <span>{bnNum(orders.length)}টি অর্ডার{q ? ` · “${q}”` : ''}</span>
          {st !== 'all' && <input type="hidden" name="status" value={st} />}{q && <input type="hidden" name="q" value={q} />}
          <label>সাজানো: <AutoSelect name="sort" value={sort} options={SORTS} /></label>
        </form>
        {orders.length === 0 ? <div className="pp-empty"><b>∅</b><h2>কোনো অর্ডার পাওয়া যায়নি</h2><p>ফিল্টার বা খোঁজা বদলে দেখুন।</p></div>
          : <div className="oc-grid">{pg.rows.map((o) => <OrderCard key={o.id} o={o} staffName={sname[o.assigned_to]} canStatus={canSt} />)}</div>}
        <Pager page={pg.page} pages={pg.pages} base="/admin/orders" sp={sp} />
      </main>
    </>
  );
}
