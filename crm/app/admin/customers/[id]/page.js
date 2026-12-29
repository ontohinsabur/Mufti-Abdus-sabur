import WaIcon from '@/components/WaIcon';
import Avatar from '@/components/Avatar';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import OrderCard from '@/components/OrderCard';
import Pager, { paginate } from '@/components/Pager';
import Rates from './rates';
import WaButton from '@/components/WaButton';
import LedgerView from '@/components/LedgerView';
import WalletView from '@/components/WalletView';
import { PayLaterForm, AdjustForm } from '@/components/AdminMoney';
import { buildLedger } from '@/lib/money';
import { bnNum } from '@/lib/format';
import VerifiedBadge from '@/components/VerifiedBadge';
import OdTabs from '@/components/od/Tabs';
import OdMenu from '@/components/od/Menu';
import CustPages from '@/components/CustPages';
import { initials, presence } from '@/lib/chatTime';
import { setStatus } from '../../actions';
import CustomerEdit from './edit';
import { waCustomer, waDue, waApproved } from '@/lib/waText';
import { can, isSuper } from '@/lib/perms';
import { staffList } from '@/lib/staff';
import AssignBox from '@/components/AssignBox';
import TagEditor from '@/components/TagEditor';
import { WorkTypeBox } from '@/components/WorkType';
import { contactFlags, emailProblem } from '@/lib/contact';

const tk = (x) => '৳' + Math.round(Number(x || 0)).toLocaleString('en-US');
const ST = { approved: ['অনুমোদিত', 'ok'], pending: ['অনুমোদনের অপেক্ষায়', 'warn'], rejected: ['বাতিল', 'bad'] };

export default async function Customer({ params, searchParams }) {
  const { supabase, profile } = await requireAdmin('customers.view');
  const { id } = await params; const sp = (await searchParams) || {};
  const { data: c } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle();
  if (!c) notFound();
  const [{ data: services }, { data: rates }, { data: pages }, { data: orders }, { count: orderCount }, { data: pres }] = await Promise.all([
    supabase.from('services').select('*').order('sort'),
    supabase.from('customer_rates').select('*').eq('customer_id', id),
    supabase.from('facebook_pages').select('*').eq('customer_id', id).eq('archived', false).order('name'),
    supabase.from('orders').select('*, profiles!orders_customer_id_fkey(full_name, email, phone, whatsapp, status, role)').eq('customer_id', id).order('created_at', { ascending: false }).limit(1000),
    supabase.from('orders').select('*', { count: 'exact', head: true }).eq('customer_id', id).neq('status', 'cancelled'),
    supabase.from('presence').select('last_seen_at').eq('user_id', id).maybeSingle(),
  ]);
  const [{ data: sum }, ledger, { data: tx }, { data: wreq }, staff, { data: tagRows }, { data: tagSet }] = await Promise.all([
    supabase.rpc('customer_summary', { p_customer: id }).single(),
    buildLedger(supabase, id),
    supabase.from('wallet_tx').select('*').eq('customer_id', id).order('created_at', { ascending: false }).limit(100),
    supabase.from('wallet_requests').select('*').eq('customer_id', id).order('created_at', { ascending: false }).limit(20),
    staffList(supabase),
    supabase.from('profiles').select('tags').eq('role', 'customer').neq('tags', '{}'),
    supabase.from('settings').select('value').eq('key', 'customer_tags').maybeSingle(),
  ]);
  const tagCount = {}; (tagRows || []).forEach((r) => (r.tags || []).forEach((t) => { tagCount[t] = (tagCount[t] || 0) + 1; }));
  const allTags = [...new Set([...(Array.isArray(tagSet?.value) ? tagSet.value : []), ...Object.keys(tagCount)])];
  const contact = can(profile, 'customers.contact'), approve = can(profile, 'customers.approve'), edit = can(profile, 'customers.edit'), sup = isSuper(profile);
  const name = c.full_name || c.email || '(নাম নেই)';
  const phone = can(profile, 'customers.contact') ? c.whatsapp || c.phone : null;
  const st = presence(pres?.last_seen_at);
  const [stLabel, stTone] = ST[c.status] || [c.status, ''];
  const joined = new Date(c.created_at).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });
  const due = Number(sum?.due || 0);
  // পেজ অনুযায়ী ফিল্টার (?fp=পেজের id): ওই পেজের সব এড, রানিংগুলো আগে, বাকিগুলো নতুন থেকে পুরনো
  const base = `/admin/customers/${c.id}`;
  const per = {};
  for (const o of orders || []) if (o.page_id) { const x = (per[o.page_id] ||= { total: 0, running: 0 }); x.total++; if (o.status === 'running') x.running++; }
  const pageOpts = (pages || []).map((p) => ({ id: p.id, name: p.name || '(নাম নেই)', url: p.url, total: per[p.id]?.total || 0, running: per[p.id]?.running || 0 }));
  const fp = pageOpts.find((p) => p.id === sp.fp) || null;
  const isRun = (o) => (o.status === 'running' ? 0 : 1);
  const list = fp ? (orders || []).filter((o) => o.page_id === fp.id).sort((a, b) => isRun(a) - isRun(b)) : orders || [];
  const opg = paginate(list, sp, 10);

  const statusForms = (cls = '') => [['approved', '✔ অনুমোদন দিন'], ['rejected', '✕ বাতিল করুন'], ['pending', '⏳ অপেক্ষমাণে রাখুন']]
    .filter(([to]) => to !== c.status)
    .map(([to, label]) => (
      <form key={to} action={setStatus}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value={to} />
        <button className={`${cls} ${to === 'rejected' ? 't-bad' : ''}`}>{label}</button></form>
    ));

  return (
    <>
      <TopBar profile={profile} active="/admin/customers" />
      <main className="wrap od" style={{ maxWidth: 900 }}>
        <section className="odh cph">
          <div className="odh-top">
            <Link href="/admin/customers" className="odh-back">‹ সব কাস্টমার</Link>
            <small>যোগ দিয়েছেন {joined}</small>
          </div>
          <div className="cph-main">
            <Avatar src={c.avatar_url} text={initials(name)} className={`chat-av cph-av ${st.online ? 'on' : 'off'}`} />
            <div className="cph-info">
              <h1>{name}<VerifiedBadge profile={c} size={20} /></h1>
              <div className="od-pills"><em className={`cph-st ${stTone}`}>● {stLabel}</em>{c.work_type === 'health' && <em className="wt-pill health">হেলথ</em>}{c.pay_later_enabled && <em className="due">Pay Later</em>}</div>
              <small className={st.online ? 'is-on cph-seen' : 'cph-seen'}>{st.text}</small>
              {contactFlags(c).length > 0 && <div className="tagrow">{contactFlags(c).map((f) => <span key={f} className="tag warn" title={f === 'ইমেইলে বানান ভুল' ? emailProblem(c.email)?.fix : undefined}>⚠ {f}</span>)}</div>}
            </div>
          </div>
          <div className="cph-contact">
            {contact && c.phone && <a href={`tel:${c.phone}`}>📞 {c.phone}</a>}
            {contact && c.whatsapp && c.whatsapp !== c.phone && <span><WaIcon size={16} /> {c.whatsapp}</span>}
            <span className="cph-mail">✉ {c.email}</span>
          </div>
          <div className="odh-money cph-money">
            <div><small>মোট অর্ডার</small><b>{bnNum(orderCount || 0)}টি</b></div>
            <div><small>বকেয়া</small><b className={due > 0.009 ? 't-bad' : ''}>{tk(due)}</b></div>
            <div><small>ব্যালেন্স</small><b className="t-ok">{tk(sum?.wallet)}</b></div>
            <div><small>যাচাই বাকি</small><b>{tk(sum?.pending_payments)}</b></div>
          </div>
        </section>

        <div className="oda">
          {can(profile, 'orders.manage') ? <Link href={`/admin/orders/new?customer=${c.id}`} className="oda-b hot"><span>＋</span>অর্ডার</Link> : <span className="oda-b dim"><span>＋</span>অর্ডার</span>}
          <Link href={`/admin/support/new?c=${c.id}`} className="oda-b"><span>💬</span>মেসেজ</Link>
          {phone ? <WaButton number={phone} text={waCustomer(c, { due, running: (orders || []).filter((x) => x.status === 'running').length })} className="oda-b wa" title="WhatsApp"><span><WaIcon size={26} /></span>WhatsApp</WaButton> : <span className="oda-b dim"><span><WaIcon size={26} /></span>WhatsApp</span>}
          {can(profile, 'pay.record') ? <Link href={`/admin/payments?tab=record&customer=${c.id}`} className="oda-b"><span>💳</span>পেমেন্ট</Link> : <span className="oda-b dim"><span>💳</span>পেমেন্ট</span>}
          <OdMenu>
            {edit && <a href="?tab=settings#settings">✏ তথ্য এডিট</a>}
            {phone && <a href={`tel:${phone}`}>📞 কল করুন</a>}
            {phone && due > 0.009 && <WaButton number={phone} text={waDue(c, { amount: due })} className="">💰 বাকির রিমাইন্ডার</WaButton>}
            {phone && c.status === 'approved' && <WaButton number={phone} text={waApproved(c)} className="">✅ অনুমোদনের খবর</WaButton>}
            {approve && <small className="odm-cap">অ্যাকাউন্টের অবস্থা</small>}
            {approve && statusForms()}
          </OdMenu>
        </div>

        {c.status !== 'approved' && (
          <section className={`od-card odn ${c.status === 'pending' ? 'warn' : 'bad'}`}>
            <div className="odn-ic">{c.status === 'pending' ? '⏳' : '✕'}</div>
            <div className="odn-body">
              <b>{c.status === 'pending' ? 'অনুমোদনের অপেক্ষায় আছে' : 'অ্যাকাউন্ট বাতিল করা হয়েছে'}</b>
              <p>অনুমোদন না দেওয়া পর্যন্ত এই কাস্টমার অর্ডার দিতে পারবেন না।</p>
              {approve && <div className="ods-acts">{statusForms('btn')}</div>}
            </div>
          </section>
        )}

        {(sup || c.assigned_staff) && <AssignBox kind="customer" id={c.id} current={c.assigned_staff} staff={staff} canEdit={sup} title="দায়িত্বপ্রাপ্ত স্টাফ (এই কাস্টমারের নোটিফিকেশন তাঁর কাছে যাবে)" />}

        {sup && <section className="od-card">
          <h2>কাজের ধরন</h2>
          <WorkTypeBox key={c.work_type} id={c.id} current={c.work_type} />
        </section>}

        <section className="od-card">
          <h2>🏷 ট্যাগ</h2>
          <TagEditor id={c.id} tags={c.tags || []} all={allTags} count={tagCount} canEdit={edit} />
        </section>

        <section className="od-card">
          <h2>ফেসবুক পেজ <span className="muted" style={{ fontSize: '.9rem' }}>({bnNum((pages || []).length)}টি)</span></h2>
          <CustPages pages={pageOpts} current={fp?.id || null} base={base} canEdit={edit} />
          {c.note && <div className="odnote admin" style={{ marginTop: 14 }}><small>অ্যাডমিন নোট</small><p>{c.note}</p></div>}
        </section>

        <OdTabs initial={sp.tab} tabs={[
          { key: 'orders', label: 'অর্ডার', badge: orderCount ? bnNum(orderCount) : null, content: (
            <>
              {fp && <div className="cpf"><div><b>📘 {fp.name}</b><small>মোট {bnNum(fp.total)}টি এড · রানিং {bnNum(fp.running)}টি</small></div><Link href={`${base}?tab=orders#orders`} scroll={false}>সব দেখুন</Link></div>}
              {!opg.rows.length ? <div className="chat-empty">📦<p>{fp ? 'এই পেজে এখনো কোনো এড নেই।' : 'এই কাস্টমারের এখনো কোনো অর্ডার নেই।'}</p></div> : (<>
              <div className="oc-grid">{opg.rows.map((o) => <OrderCard key={o.id} o={o} inProfile />)}</div>
              <Pager page={opg.page} pages={opg.pages} base={base} sp={{ ...sp, tab: 'orders' }} hash="orders" />
            </>)}</>
          ) },
          { key: 'ledger', label: 'হিসাব', badge: due > 0.009 ? 'বাকি' : null, badgeTone: 'warn', content: <LedgerView ledger={ledger} orderBase="/admin/orders" /> },
          { key: 'wallet', label: 'ব্যালেন্স', content: (<>{sup && <div className="card"><h2>ব্যালেন্স সমন্বয়</h2><AdjustForm customerId={c.id} /></div>}<WalletView tx={tx} requests={wreq} /></>) },
          (edit || approve) && { key: 'settings', label: 'সেটিংস', content: (
            <div id="settings">
              {edit && <CustomerEdit c={c} defaultOpen={sp.tab === 'settings'} />}
              {sup && <div className="card"><h2>Pay Later (বাকি)</h2><PayLaterForm c={c} /></div>}
              {sup && <div id="rates"><Rates customerId={c.id} services={services || []} rates={rates} /></div>}
              <div className="card">
                <h2>অ্যাকাউন্টের অবস্থা</h2>
                <p className="muted">{c.status === 'approved' ? 'অনুমোদিত — নামের পাশে নীল ব্যাজ দেখাচ্ছে, অর্ডার দিতে পারেন।' : c.status === 'pending' ? 'অনুমোদনের অপেক্ষায় আছে।' : 'বাতিল করা হয়েছে।'}</p>
                {approve && <div className="ods-acts">{statusForms('btn ghost')}</div>}
              </div>
            </div>
          ) },
        ].filter(Boolean)} />
      </main>
    </>
  );
}
