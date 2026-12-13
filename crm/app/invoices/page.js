import { isStaff } from '@/lib/perms';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import InvoiceCard from '@/components/InvoiceCard';
import Pager, { paginate } from '@/components/Pager';
import { bnNum } from '@/lib/format';
import { myInvoices } from '@/lib/invoiceList';

export const metadata = { title: 'আমার ইনভয়েস | MAS CRM' };
const tk = (x) => '৳' + bnNum(Math.round(Number(x || 0)));

export default async function MyInvoices({ searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin/invoices');
  const sp = (await searchParams) || {};
  const tab = ['due', 'paid'].includes(sp.tab) ? sp.tab : 'all';
  const q = (sp.q || '').trim().toLowerCase().replace(/^#/, '');
  const all = await myInvoices(supabase);
  const found = all.filter((o) => !q || String(o.order_no) === q || [o.invoice_no, o.service_name, o.page_name].some((x) => (x || '').toLowerCase().includes(q)));
  const rows = found.filter((o) => tab === 'all' || (tab === 'due' ? o.due > 0.009 : o.due <= 0.009));
  const live = all.filter((o) => o.status !== 'cancelled');
  const total = live.reduce((a, o) => a + Number(o.total_bdt || 0), 0);
  const paid = live.reduce((a, o) => a + Math.min(Number(o.paid_amount || 0), Number(o.total_bdt || 0)), 0);
  const due = all.reduce((a, o) => a + o.due, 0);
  const pct = total > 0 ? Math.round((paid / total) * 100) : 0;
  const pg = paginate(rows, sp, 10);
  const qs = sp.q ? `&q=${encodeURIComponent(sp.q)}` : '';
  const cnt = { all: found.length, due: found.filter((o) => o.due > 0.009).length };
  cnt.paid = cnt.all - cnt.due;

  return (
    <>
      <TopBar profile={profile} active="/invoices" />
      <main className="wrap narrow pp">
        <div className="pp-head"><div><h1>ইনভয়েস</h1><p>আপনার সব অর্ডারের বিল ও রসিদ</p></div></div>
        <section className="cpay-hero ivc-hero">
          <div className="ivc-three">
            <div><small>মোট বিল</small><b>{tk(total)}</b></div>
            <div><small>পরিশোধ</small><b className="t-ok">{tk(paid)}</b></div>
            <div><small>বাকি</small><b className={due > 0.009 ? 't-bad' : ''}>{tk(due)}</b></div>
          </div>
          <div className="ivl-prog big"><span><i className="ok" style={{ width: `${pct}%` }} /></span></div>
          <div className="ivc-btns">
            {due > 0.009 ? <Link href="/payments" className="cpay-btn">বাকি পরিশোধ করুন</Link> : <span className="ivc-ok">✓ সব পরিশোধিত</span>}
            {all.length > 0 && <Link href="/invoices/statement" className="ivc-stm">হিসাব বিবরণী</Link>}
          </div>
        </section>
        <form className="ph-search">
          <input type="hidden" name="tab" value={tab} />
          <label htmlFor="ivq" className="sr-only">খুঁজুন</label>
          <input id="ivq" name="q" defaultValue={sp.q || ''} placeholder="ইনভয়েস নম্বর, অর্ডার # বা পেজ" />
          <button className="btn">খুঁজুন</button>
        </form>
        <nav className="pp-chips">{[['all', 'সব'], ['due', 'বাকি'], ['paid', 'পরিশোধিত']].map(([k, l]) => <Link key={k} href={`/invoices?tab=${k}${qs}`} className={tab === k ? 'on' : ''}>{l} {bnNum(cnt[k])}</Link>)}</nav>
        {!rows.length ? <div className="pp-empty"><b>∅</b><h2>{q ? 'কিছু পাওয়া যায়নি' : 'এখনো কোনো ইনভয়েস নেই'}</h2><p>অর্ডারের দাম ঠিক হলে ইনভয়েস এখানে আসবে।</p></div> : (
          <div className="ivl-grid one">
            {pg.rows.map((o) => <InvoiceCard key={o.id} o={o} who={`অর্ডার #${bnNum(o.order_no)}`}
              extra={o.due > 0.009 ? <Link href="/payments" className="ivl-pay">{tk(o.due)} দিন</Link> : null} />)}
          </div>
        )}
        <Pager page={pg.page} pages={pg.pages} base="/invoices" sp={sp} />
      </main>
    </>
  );
}
