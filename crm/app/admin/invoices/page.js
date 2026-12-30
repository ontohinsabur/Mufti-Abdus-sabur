import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { exactFirst, hit, normQ } from '@/lib/search';
import TopBar from '@/components/TopBar';
import InvoiceCard from '@/components/InvoiceCard';
import WaButton from '@/components/WaButton';
import WaIcon from '@/components/WaIcon';
import Pager, { paginate } from '@/components/Pager';
import { waInvoice } from '@/lib/waText';
import { can } from '@/lib/perms';
import { bnNum } from '@/lib/format';

export const metadata = { title: 'ইনভয়েস | MAS CRM' };
const tk = (x) => '৳' + bnNum(Math.round(Number(x || 0)));

export default async function Invoices({ searchParams }) {
  const { supabase, profile } = await requireAdmin('orders.view');
  const sp = (await searchParams) || {};
  const tab = ['due', 'part', 'paid'].includes(sp.tab) ? sp.tab : 'all';
  const month = sp.m === '1';
  const q = normQ(sp.q);
  const { data } = await supabase.from('orders')
    .select('id, order_no, invoice_no, service_name, page_name, total_bdt, paid_amount, status, created_at, customer_id, profiles!orders_customer_id_fkey(full_name, email, phone, whatsapp)')
    .not('total_bdt', 'is', null).order('created_at', { ascending: false }).limit(1000);
  const monthStart = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).slice(0, 8) + '01T00:00:00+06:00');
  const all = (data || []).map((o) => ({ ...o, due: o.status === 'cancelled' || o.status === 'off' ? 0 : Math.max(0, Number(o.total_bdt) - Number(o.paid_amount)) }));
  const live = all.filter((o) => o.status !== 'cancelled');
  const thisMonth = live.filter((o) => new Date(o.created_at) >= monthStart);
  const billM = thisMonth.reduce((a, o) => a + Number(o.total_bdt), 0);
  const paidM = thisMonth.reduce((a, o) => a + Math.min(Number(o.paid_amount), Number(o.total_bdt)), 0);
  const dueAll = live.filter((o) => o.due > 0.009);
  const kind = (o) => (o.status === 'cancelled' ? 'x' : o.due <= 0.009 ? 'paid' : Number(o.paid_amount) > 0 ? 'part' : 'due');
  const found = exactFirst(all.filter((o) => (!month || new Date(o.created_at) >= monthStart) && hit(q, o.order_no, [o.invoice_no, o.profiles?.full_name, o.profiles?.email, o.profiles?.phone, o.profiles?.whatsapp, o.page_name])), q, 'order_no');
  const cnt = { all: found.length, due: 0, part: 0, paid: 0 };
  found.forEach((o) => { const k = kind(o); if (cnt[k] != null) cnt[k]++; });
  const rows = found.filter((o) => tab === 'all' || kind(o) === tab);
  const pg = paginate(rows, sp, 12);
  const link = (x) => '/admin/invoices?' + new URLSearchParams(Object.entries({ tab, q: sp.q || '', m: month ? '1' : '', ...x }).filter(([, v]) => v && v !== 'all')).toString();
  const contact = can(profile, 'customers.contact');
  return (
    <>
      <TopBar profile={profile} active="/admin/invoices" />
      <main className="wrap pp">
        <div className="pp-head"><div><h1>ইনভয়েস</h1><p>সব অর্ডারের বিল ও আদায়</p></div>
          {can(profile, 'reports') && <Link href="/admin/reports" className="ivl-rep">রিপোর্ট</Link>}</div>
        <section className="pp-stats ivl-stats">
          <div className="pp-stat"><small>এই মাসে বিল</small><b>{tk(billM)}</b><em>{bnNum(thisMonth.length)}টি ইনভয়েস</em></div>
          <div className="pp-stat ok"><small>এই মাসে আদায়</small><b>{tk(paidM)}</b><em>{billM > 0 ? `${bnNum(Math.round((paidM / billM) * 100))}% আদায়` : '—'}</em></div>
          <Link href={link({ tab: 'due', m: '' })} className="pp-stat bad ivl-wide"><small>বাকি আছে {bnNum(dueAll.length)}টি ইনভয়েসে</small><b>{tk(dueAll.reduce((a, o) => a + o.due, 0))}</b></Link>
        </section>
        <form className="ph-search">
          <input type="hidden" name="tab" value={tab} />{month && <input type="hidden" name="m" value="1" />}
          <label htmlFor="ivq" className="sr-only">খুঁজুন</label>
          <input id="ivq" name="q" defaultValue={sp.q || ''} placeholder="ইনভয়েস নম্বর, অর্ডার #, কাস্টমার বা পেজ" />
          <button className="btn">খুঁজুন</button>
        </form>
        <nav className="pp-chips">
          {[['all', 'সব'], ['due', 'বাকি'], ['part', 'আংশিক'], ['paid', 'পরিশোধিত']].map(([k, l]) => <Link key={k} href={link({ tab: k })} className={tab === k ? 'on' : ''}>{l} {bnNum(cnt[k])}</Link>)}
          <Link href={link({ m: month ? '' : '1' })} className={month ? 'on' : ''}>এই মাস</Link>
        </nav>
        {!rows.length ? <div className="pp-empty"><b>∅</b><h2>কোনো ইনভয়েস পাওয়া যায়নি</h2><p>ফিল্টার বা খোঁজা বদলে দেখুন।</p></div> : (
          <div className="ivl-grid">
            {pg.rows.map((o) => {
              const c = o.profiles || {}; const n = contact && (c.whatsapp || c.phone);
              return <InvoiceCard key={o.id} o={o} who={c.full_name || c.email}
                extra={n ? <WaButton number={n} text={waInvoice(o, c)} className="ivl-wa" title="হোয়াটসঅ্যাপে ইনভয়েস পাঠান"><WaIcon size={18} />পাঠান</WaButton> : <Link href={`/admin/orders/${o.id}`}>অর্ডার</Link>} />;
            })}
          </div>
        )}
        <Pager page={pg.page} pages={pg.pages} base="/admin/invoices" sp={sp} />
      </main>
    </>
  );
}
