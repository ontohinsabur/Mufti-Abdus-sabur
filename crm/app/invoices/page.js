import { isStaff } from '@/lib/perms';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import Icon from '@/components/Icon';
import Pager, { paginate } from '@/components/Pager';
import { bnNum } from '@/lib/format';
import { myInvoices, money, invDate } from '@/lib/invoiceList';

export const metadata = { title: 'আমার ইনভয়েস | MAS CRM' };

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
  const pg = paginate(rows, sp, 10);
  const qs = sp.q ? `&q=${encodeURIComponent(sp.q)}` : '';

  return (
    <>
      <TopBar profile={profile} active="/invoices" />
      <main className="wrap" style={{ maxWidth: 900 }}>
        <div className="ph col"><h1>ইনভয়েস</h1><span>আপনার সব অর্ডারের ইনভয়েস — দেখুন, ডাউনলোড করুন, শেয়ার করুন</span></div>

        <div className="inv-sum">
          <div><small>মোট ইনভয়েস</small><b>{bnNum(live.length)}টি</b></div>
          <div><small>মোট বিল</small><b>{money(total)}</b></div>
          <div><small>পরিশোধিত</small><b className="t-ok">{money(paid)}</b></div>
          <div><small>বকেয়া</small><b className={due > 0.009 ? 't-bad' : ''}>{money(due)}</b></div>
        </div>
        {due > 0.009 && <div className="alert warn" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span>আপনার মোট বকেয়া {money(due)}।</span><Link href="/payments" className="btn sm">💳 বকেয়া পরিশোধ</Link></div>}

        <form className="searchbar">
          <Icon name="search" />
          <input type="hidden" name="tab" value={tab} />
          <input name="q" defaultValue={sp.q || ''} placeholder="ইনভয়েস নম্বর, অর্ডার # বা পেজ" />
        </form>
        <div className="inv-bar">
          <div className="chips">{[['all', 'সব'], ['due', 'বকেয়া'], ['paid', 'পরিশোধিত']].map(([k, l]) => <Link key={k} href={`/invoices?tab=${k}${qs}`} className={`chip ${tab === k ? 'on' : ''}`}>{l}</Link>)}</div>
          {all.length > 0 && <Link href="/invoices/statement" className="btn sm ghost">📄 স্টেটমেন্ট</Link>}
        </div>

        {rows.length === 0 ? <div className="chat-empty">🧾<p>{q ? 'কিছু পাওয়া যায়নি।' : 'এখনো কোনো ইনভয়েস নেই।'}</p></div> : (
          <div className="inv-list">
            {pg.rows.map((o) => {
              const st = o.status === 'cancelled' ? ['বাতিল', 'mute'] : o.due > 0.009 ? [`বকেয়া ${money(o.due)}`, 'bad'] : ['পরিশোধিত', 'ok'];
              return (
                <article key={o.id} className="inv-card">
                  <Link href={`/invoice/${o.id}`} className="inv-card-main">
                    <span className="inv-ic">🧾</span>
                    <span className="inv-card-info">
                      <b className="mono">{o.invoice_no || `#${o.order_no}`}</b>
                      <small>{o.service_name}{o.page_name ? ` · ${o.page_name}` : ''}</small>
                      <small>অর্ডার #{bnNum(o.order_no)} · {invDate(o.created_at)}</small>
                    </span>
                    <span className="inv-card-amt"><b>{money(o.total_bdt)}</b><em className={`inv-st ${st[1]}`}>{st[0]}</em></span>
                  </Link>
                  <div className="inv-card-acts">
                    <Link href={`/invoice/${o.id}`}>👁 দেখুন</Link>
                    <Link href={`/invoice/${o.id}?download=1`}>⬇ PDF ডাউনলোড</Link>
                    {o.due > 0.009 && <Link href={`/orders/${o.id}#pay`} className="hot">💳 পরিশোধ</Link>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <Pager page={pg.page} pages={pg.pages} base="/invoices" sp={sp} />
      </main>
    </>
  );
}
