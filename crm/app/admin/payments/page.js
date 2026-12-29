import Link from 'next/link';
import Avatar from '@/components/Avatar';
import { requireAdmin } from '@/lib/admin';
import { rankByOrders } from '@/lib/rankCustomers';
import TopBar from '@/components/TopBar';
import WaButton from '@/components/WaButton';
import WaIcon from '@/components/WaIcon';
import CopyButton from '@/components/CopyButton';
import Pager, { paginate } from '@/components/Pager';
import { ReviewBig } from '@/components/AdminMoney';
import { PayTogether } from '@/components/PayForms';
import { MethodTile } from '@/lib/methodStyle';
import { METHOD } from '@/lib/methods';
import { dueOrders } from '@/lib/money';
import { smsMatches } from '@/lib/sms';
import { waPayment, waDue } from '@/lib/waText';
import { can } from '@/lib/perms';
import { bnNum } from '@/lib/format';
import { initials } from '@/lib/chatTime';

export const metadata = { title: 'পেমেন্ট | MAS CRM' };
const tk = (x) => '৳' + bnNum(Math.round(Number(x || 0) * 100) / 100);
const TZ = 'Asia/Dhaka';
const dKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ });
const ago = (d) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 60000));
  if (m < 1) return 'এইমাত্র'; if (m < 60) return `${bnNum(m)} মিনিট আগে`;
  const h = Math.round(m / 60); if (h < 24) return `${bnNum(h)} ঘণ্টা আগে`;
  return `${bnNum(Math.round(h / 24))} দিন আগে`;
};
const clock = (d) => new Date(d).toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ });
const dayLabel = (k) => {
  const today = dKey(new Date()), y = dKey(new Date(Date.now() - 864e5));
  if (k === today) return 'আজ'; if (k === y) return 'গতকাল';
  return new Date(k + 'T12:00:00+06:00').toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', timeZone: TZ });
};
// পুরনো লিংকগুলো নতুন ট্যাবে
const OLD = { overview: 'verify', submitted: 'verify', verified: 'history', rejected: 'history' };

export default async function AdminPayments({ searchParams }) {
  const { supabase, profile } = await requireAdmin('pay.verify');
  const sp = (await searchParams) || {};
  const tab = ['verify', 'due', 'history', 'record'].includes(sp.tab) ? sp.tab : OLD[sp.tab] || 'verify';
  const stFilter = sp.tab === 'rejected' ? 'rejected' : sp.st;

  const now = new Date();
  const dayStart = new Date(dKey(now) + 'T00:00:00+06:00').toISOString();
  const monthStart = new Date(dKey(now).slice(0, 8) + '01T00:00:00+06:00').toISOString();
  const [{ data: custRaw }, { data: subs }, due, { data: monthPays }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, whatsapp, avatar_url').eq('role', 'customer').order('full_name'),
    supabase.from('payments').select('*, payment_allocations(amount, orders(id, order_no))').eq('status', 'submitted').order('created_at', { ascending: false }),
    dueOrders(supabase, null),
    supabase.from('payments').select('amount, verified_at, created_at').eq('status', 'verified').gte('verified_at', monthStart),
  ]);
  const cby = Object.fromEntries((custRaw || []).map((c) => [c.id, c]));
  const cname = (id) => cby[id]?.full_name || cby[id]?.email || '—';
  const contact = can(profile, 'customers.contact');
  const waNum = (id) => contact && (cby[id]?.whatsapp || cby[id]?.phone);

  const today = (monthPays || []).filter((p) => (p.verified_at || p.created_at) >= dayStart);
  const sum = (l, k = 'amount') => l.reduce((a, x) => a + Number(x[k] || 0), 0);
  const byCust = {};
  due.forEach((o) => {
    const b = (byCust[o.customer_id] ||= { total: 0, orders: [], oldest: o.created_at, dueDate: null, pl: false });
    b.total += o.remaining; b.orders.push(o);
    if (o.created_at < b.oldest) b.oldest = o.created_at;
    if (o.pay_later) { b.pl = true; if (o.due_date && (!b.dueDate || o.due_date < b.dueDate)) b.dueDate = o.due_date; }
  });
  const dueTotal = Object.values(byCust).reduce((a, b) => a + b.total, 0);
  const subsTotal = sum(subs || []);

  const tiles = (
    <section className="pp-stats">
      <Link href="/admin/payments?tab=history" className="pp-stat ok"><small>আজ আদায়</small><b>{tk(sum(today))}</b><em>{bnNum(today.length)}টি পেমেন্ট</em></Link>
      <Link href="/admin/payments?tab=history" className="pp-stat"><small>এই মাসে</small><b>{tk(sum(monthPays || []))}</b><em>{bnNum((monthPays || []).length)}টি পেমেন্ট</em></Link>
      <Link href="/admin/payments?tab=verify" className="pp-stat warn"><small>যাচাই বাকি</small><b>{tk(subsTotal)}</b><em>{bnNum((subs || []).length)}টি পেমেন্ট</em></Link>
      <Link href="/admin/payments?tab=due" className="pp-stat bad"><small>মোট বকেয়া</small><b>{tk(dueTotal)}</b><em>{bnNum(Object.keys(byCust).length)} জন কাস্টমার</em></Link>
    </section>
  );

  let body;
  if (tab === 'verify') {
    const sm = await smsMatches(supabase, subs);
    body = !subs?.length ? (
      <div className="pp-empty"><b>✓</b><h2>সব পেমেন্ট যাচাই হয়ে গেছে</h2><p>নতুন পেমেন্ট জমা পড়লে এখানে আসবে। SMS-এর সাথে মিলে গেলে নিজে থেকেই যাচাই হয়।</p></div>
    ) : (<>
      <p className="pp-hint">SMS-এর সাথে মিলে গেলে নিজে থেকেই যাচাই হয়। নিচেরগুলো মেলেনি — দেখে নিশ্চিত করুন।</p>
      <div className="pv-list">
        {subs.map((p) => {
          const m = sm[p.id];
          const badge = !m ? ['মাধ্যম: ' + (METHOD[p.method] || p.method), 'mute'] : m.state === 'ok' ? ['✓ SMS-এ মিলেছে', 'ok'] : m.state === 'amount' ? ['টাকা মেলেনি', 'warn'] : ['SMS আসেনি', 'mute'];
          const n = waNum(p.customer_id);
          return (
            <article key={p.id} className="pv-card">
              <div className="pv-top">
                <MethodTile m={p.method} />
                <div className="pv-amt"><b>{tk(p.amount)}</b><small>পেমেন্ট #{bnNum(p.payment_no)} · {ago(p.created_at)}</small></div>
                <span className={`pv-badge ${badge[1]}`}>{badge[0]}</span>
              </div>
              {p.trx_id && <div className="pv-trx"><span>TrxID <b>{p.trx_id}</b></span><CopyButton text={p.trx_id} className="pv-copy" title="TrxID কপি" /></div>}
              {m?.state === 'amount' && <p className="pv-warn">SMS-এ এসেছে {tk(m.sms?.amount)} — কাস্টমার লিখেছেন {tk(p.amount)}</p>}
              <div className="pv-chips">
                <Link href={`/admin/customers/${p.customer_id}`}>{cname(p.customer_id)}</Link>
                {p.sender && <span>প্রেরক {p.sender}</span>}
                {(p.payment_allocations || []).map((a) => a.orders && <Link key={a.orders.id} href={`/admin/orders/${a.orders.id}`} className="o">অর্ডার #{bnNum(a.orders.order_no)}</Link>)}
              </div>
              {p.customer_note && <p className="pv-note-t">“{p.customer_note}”</p>}
              <ReviewBig id={p.id}>
                {n && <WaButton number={n} text={waPayment(p, cby[p.customer_id])} className="pv-wa" title="হোয়াটসঅ্যাপে জানান"><WaIcon size={22} /></WaButton>}
              </ReviewBig>
            </article>
          );
        })}
      </div>
    </>);
  } else if (tab === 'due') {
    const s = ['amt', 'old', 'pl'].includes(sp.s) ? sp.s : 'amt';
    let rows = Object.entries(byCust);
    if (s === 'pl') rows = rows.filter(([, b]) => b.pl);
    rows.sort((a, b) => (s === 'old' ? (a[1].oldest < b[1].oldest ? -1 : 1) : b[1].total - a[1].total));
    const pg = paginate(rows, sp, 12);
    body = (<>
      <div className="pd-total"><span>{bnNum(Object.keys(byCust).length)} জন কাস্টমারের কাছে মোট</span><b>{tk(dueTotal)}</b></div>
      <nav className="pp-chips">{[['amt', 'বেশি টাকা আগে'], ['old', 'পুরনো আগে'], ['pl', 'Pay Later']].map(([k, l]) => <Link key={k} href={`/admin/payments?tab=due&s=${k}`} className={s === k ? 'on' : ''}>{l}</Link>)}</nav>
      {!rows.length ? <div className="pp-empty"><b>✓</b><h2>কোনো বকেয়া নেই</h2><p>সব কাস্টমারের হিসাব পরিশোধিত।</p></div> : (
        <div className="pv-list">
          {pg.rows.map(([id, b]) => {
            const c = cby[id] || {};
            const days = Math.floor((Date.now() - new Date(b.oldest)) / 864e5);
            const late = b.dueDate && new Date(b.dueDate) < now;
            const [age, tone] = late ? [`${bnNum(days)} দিন ধরে বাকি · তারিখ পেরিয়েছে`, 'bad']
              : b.dueDate ? [`Pay Later · শেষ তারিখ ${new Date(b.dueDate).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', timeZone: TZ })}`, 'mute']
              : days >= 3 ? [`${bnNum(days)} দিন ধরে বাকি`, 'warn'] : [days < 1 ? 'আজই অর্ডার হয়েছে' : `${bnNum(days)} দিন ধরে বাকি`, 'mute'];
            const n = waNum(id);
            return (
              <article key={id} className="pv-card">
                <div className="pv-top">
                  <Avatar src={c.avatar_url} text={initials(c.full_name || c.email || '?')} className="pd-av" />
                  <Link href={`/admin/customers/${id}`} className="pv-amt"><b className="pd-name">{c.full_name || c.email}</b><small>{bnNum(b.orders.length)}টি অর্ডারে বাকি</small></Link>
                  <b className="pd-amt">{tk(b.total)}</b>
                </div>
                <div className="pv-chips">
                  <span className={`pv-badge ${tone}`}>{age}</span>
                  {b.orders.map((o) => <Link key={o.id} href={`/admin/orders/${o.id}`} className="o">#{bnNum(o.order_no)}</Link>)}
                </div>
                <div className="pd-btns">
                  <Link href={`/admin/payments?tab=record&customer=${id}`} className="pd-pay">পেমেন্ট নিন</Link>
                  {n ? <WaButton number={n} text={waDue(c, { amount: b.total, orders: b.orders, dueDate: b.dueDate })} className="pd-wa" title="হোয়াটসঅ্যাপে বাকির তাগিদ"><WaIcon size={20} />বাকির তাগিদ</WaButton>
                    : <span className="pd-wa off"><WaIcon size={20} />নম্বর নেই</span>}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <Pager page={pg.page} pages={pg.pages} base="/admin/payments" sp={{ ...sp, tab: 'due' }} />
    </>);
  } else if (tab === 'history') {
    const mf = ['bkash', 'nagad', 'rocket', 'bank', 'cash', 'wallet'].includes(sp.m) ? sp.m : '';
    const st = stFilter === 'rejected' ? 'rejected' : 'verified';
    const range = ['month', '30', '90', 'all'].includes(sp.r) ? sp.r : 'month';
    const q = (sp.q || '').trim().toLowerCase().replace(/^#/, '');
    let qy = supabase.from('payments').select('*, payment_allocations(amount, orders(id, order_no))').eq('status', st).order('created_at', { ascending: false }).limit(1000);
    if (mf) qy = qy.eq('method', mf);
    if (range === 'month') qy = qy.gte('created_at', monthStart);
    else if (range !== 'all') qy = qy.gte('created_at', new Date(Date.now() - Number(range) * 864e5).toISOString());
    const { data: pays } = await qy;
    const list = (pays || []).filter((p) => !q || String(p.payment_no) === q || [cname(p.customer_id), p.trx_id, p.sender, ...(p.payment_allocations || []).map((a) => String(a.orders?.order_no))].some((x) => (x || '').toLowerCase().includes(q)));
    const pg = paginate(list, sp, 40);
    const groups = [];
    pg.rows.forEach((p) => { const k = dKey(p.created_at); const g = groups[groups.length - 1]; if (g && g.k === k) g.rows.push(p); else groups.push({ k, rows: [p] }); });
    const totalBy = {}; list.forEach((p) => { const k = dKey(p.created_at); totalBy[k] = (totalBy[k] || 0) + Number(p.amount); });
    const link = (o) => '/admin/payments?' + new URLSearchParams(Object.entries({ tab: 'history', m: mf, st: st === 'rejected' ? 'rejected' : '', r: range, q: sp.q || '', ...o }).filter(([, v]) => v)).toString();
    body = (<>
      <form className="ph-search">
        <input type="hidden" name="tab" value="history" />{mf && <input type="hidden" name="m" value={mf} />}{st === 'rejected' && <input type="hidden" name="st" value="rejected" />}<input type="hidden" name="r" value={range} />
        <label htmlFor="phq" className="sr-only">খুঁজুন</label>
        <input id="phq" name="q" defaultValue={sp.q || ''} placeholder="নাম, TrxID, নম্বর বা অর্ডার" />
        <button className="btn">খুঁজুন</button>
      </form>
      <nav className="pp-chips">
        <Link href={link({ m: '', st: '' })} className={!mf && st === 'verified' ? 'on' : ''}>সব</Link>
        {['bkash', 'nagad', 'rocket', 'cash', 'wallet'].map((k) => <Link key={k} href={link({ m: k })} className={mf === k ? 'on' : ''}>{k === 'wallet' ? 'ব্যালেন্স' : METHOD[k]}</Link>)}
        <Link href={link({ st: st === 'rejected' ? '' : 'rejected' })} className={st === 'rejected' ? 'on bad' : ''}>বাতিলগুলো</Link>
      </nav>
      <nav className="pp-chips sm">{[['month', 'এই মাস'], ['30', '৩০ দিন'], ['90', '৯০ দিন'], ['all', 'সব সময়']].map(([k, l]) => <Link key={k} href={link({ r: k })} className={range === k ? 'on' : ''}>{l}</Link>)}
        <span className="pp-sum">{bnNum(list.length)}টি · {tk(sum(list))}</span></nav>
      {!groups.length ? <div className="pp-empty"><b>∅</b><h2>কিছু পাওয়া যায়নি</h2><p>ফিল্টার বা সময় বদলে দেখুন।</p></div> : groups.map((g) => (
        <section key={g.k} className="ph-day">
          <div className="ph-day-h"><h2>{dayLabel(g.k)}</h2><small className={st === 'rejected' ? 't-bad' : 't-ok'}>{tk(totalBy[g.k])}</small></div>
          {g.rows.map((p) => {
            const ords = (p.payment_allocations || []).map((a) => a.orders && `#${bnNum(a.orders.order_no)}`).filter(Boolean).join(', ');
            const auto = p.status === 'verified' && !p.verified_by;
            return (
              <details key={p.id} className="ph-row">
                <summary>
                  <MethodTile m={p.method} size={42} />
                  <span className="ph-main"><b>{cname(p.customer_id)}</b><small>#{bnNum(p.payment_no)} · {clock(p.created_at)}{ords ? ` · অর্ডার ${ords}` : ''}</small></span>
                  <span className="ph-side"><b>{tk(p.amount)}</b><em className={p.status === 'rejected' ? 'bad' : 'ok'}>{p.status === 'rejected' ? 'বাতিল' : auto ? 'অটো যাচাই' : 'যাচাই'}</em></span>
                </summary>
                <dl className="ph-more">
                  <dt>মাধ্যম</dt><dd>{p.method === 'wallet' ? 'ব্যালেন্স' : METHOD[p.method] || p.method}{p.sender ? ` · ${p.sender}` : ''}</dd>
                  {p.trx_id && <><dt>TrxID</dt><dd className="mono">{p.trx_id}</dd></>}
                  <dt>অর্ডার</dt><dd>{(p.payment_allocations || []).map((a) => a.orders && <Link key={a.orders.id} href={`/admin/orders/${a.orders.id}`}>#{bnNum(a.orders.order_no)} ({tk(a.amount)}) </Link>)}</dd>
                  {p.customer_note && <><dt>কাস্টমারের নোট</dt><dd>{p.customer_note}</dd></>}
                  {p.admin_note && <><dt>অ্যাডমিন নোট</dt><dd>{p.admin_note}</dd></>}
                  <dt>সময়</dt><dd>{new Date(p.created_at).toLocaleString('bn-BD', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' })}</dd>
                </dl>
                <div className="ph-acts">
                  <Link href={`/admin/customers/${p.customer_id}`} className="btn sm ghost">কাস্টমার</Link>
                  {waNum(p.customer_id) && <WaButton number={waNum(p.customer_id)} text={waPayment(p, cby[p.customer_id])} className="btn sm wa-mini" title="হোয়াটসঅ্যাপে জানান"><WaIcon size={18} /> জানান</WaButton>}
                </div>
              </details>
            );
          })}
        </section>
      ))}
      <Pager page={pg.page} pages={pg.pages} base="/admin/payments" sp={{ ...sp, tab: 'history' }} />
    </>);
  } else {
    const customers = await rankByOrders(supabase, custRaw);
    const cust = sp.customer || '';
    const [cdue, { data: pay }, { data: csum }] = cust ? await Promise.all([dueOrders(supabase, cust), supabase.from('settings').select('value').eq('key', 'payment').maybeSingle(), supabase.rpc('customer_summary', { p_customer: cust }).single()]) : [[], { data: null }, { data: null }];
    const cbal = Math.max(0, Number(csum?.wallet || 0));
    body = (
      <section className="card pr-card">
        <h2>পেমেন্ট রেকর্ড করুন</h2>
        <p className="muted">হাতে পাওয়া বা সরাসরি আসা টাকা এখানে লিখে রাখুন — সাথে সাথে যাচাই হিসেবে জমা হবে।</p>
        <form className="pr-pick"><input type="hidden" name="tab" value="record" />
          <label htmlFor="prc">কাস্টমার</label>
          <div className="copy"><select id="prc" name="customer" defaultValue={cust}><option value="">— বেছে নিন (বেশি অর্ডার আগে) —</option>{(customers || []).map((c) => <option key={c.id} value={c.id}>{c.full_name || c.email}{byCust[c.id] ? ` · বাকি ${tk(byCust[c.id].total)}` : ''}</option>)}</select><button className="btn sm">দেখুন</button></div>
        </form>
        {cust && <div style={{ marginTop: 14 }}><div className="pr-bal"><span>কাস্টমারের ব্যালেন্স</span><b>{tk(cbal)}</b></div><PayTogether key={cust} orders={cdue} pay={pay?.value} balance={cbal} admin /></div>}
      </section>
    );
  }

  const tabs = [['verify', 'যাচাই করুন', (subs || []).length], ['due', 'বকেয়া', 0], ['history', 'ইতিহাস', 0]];
  return (
    <>
      <TopBar profile={profile} active="/admin/payments" />
      <main className="wrap pp">
        <div className="pp-head">
          <div><h1>পেমেন্ট</h1><p>যাচাই, বকেয়া ও আদায়</p></div>
          {can(profile, 'pay.record') && <Link href="/admin/payments?tab=record" className={`pp-new ${tab === 'record' ? 'on' : ''}`}>＋ পেমেন্ট নিন</Link>}
        </div>
        {tiles}
        <nav className="pp-tabs" aria-label="পেমেন্ট ট্যাব">
          {tabs.map(([k, l, c]) => <Link key={k} href={`/admin/payments?tab=${k}`} className={tab === k ? 'on' : ''}>{l}{c > 0 && <em>{bnNum(c)}</em>}</Link>)}
        </nav>
        {body}
      </main>
    </>
  );
}
