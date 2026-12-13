import { isStaff } from '@/lib/perms';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import OrderCard from '@/components/OrderCard';
import Pager, { paginate } from '@/components/Pager';
import { bnNum } from '@/lib/format';

export const metadata = { title: 'আমার অর্ডার | MAS CRM' };
const CHIPS = [['all', 'সব', null], ['active', 'চলমান', '#22c55e'], ['pending', 'অপেক্ষমাণ', '#f59e0b'], ['due', 'বাকি', '#ef4444'], ['completed', 'সম্পন্ন', '#6366f1'], ['cancelled', 'বাতিল', '#ef4444']];
const ACTIVE = ['pending', 'accepted', 'running', 'off'];
const tk = (x) => '৳' + bnNum(Math.round(Number(x || 0)));

export default async function Orders({ searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin/orders');
  if (profile.status !== 'approved') redirect('/pending');
  const sp = (await searchParams) || {};
  // পুরনো লিংক (?status=running ইত্যাদি) কাজ করবে
  const st = CHIPS.some(([k]) => k === sp.status) ? sp.status : ['accepted', 'running', 'off'].includes(sp.status) ? sp.status : 'all';
  const k = (sp.q || '').trim().toLowerCase().replace(/^#/, '').replace(/[০-৯]/g, (d) => '০১২৩৪৫৬৭৮৯'.indexOf(d));
  const { data } = await supabase.from('orders').select('*, order_reviews(rating, comment)').eq('customer_id', user.id).order('created_at', { ascending: false }).limit(400);
  const all = data || [];
  const due = (o) => (o.status === 'cancelled' || o.status === 'off' || o.total_bdt == null ? 0 : Math.max(0, Number(o.total_bdt) - Number(o.paid_amount)));
  const cnt = { all: all.length, active: 0, due: 0 };
  all.forEach((o) => { cnt[o.status] = (cnt[o.status] || 0) + 1; if (ACTIVE.includes(o.status)) cnt.active++; if (due(o) > 0.009) cnt.due++; });
  const running = all.filter((o) => o.status === 'running').length;
  const dueSum = all.reduce((a, o) => a + due(o), 0);
  const list = all.filter((o) => (st === 'all' || (st === 'active' ? ACTIVE.includes(o.status) : st === 'due' ? due(o) > 0.009 : o.status === st))
    && (!k || String(o.order_no) === k || [o.page_name, o.service_name, o.post_url, o.customer_note, o.invoice_no].some((x) => (x || '').toLowerCase().includes(k))));
  const { rows, page, pages } = paginate(list, sp, 12);
  const link = (x) => '/orders?' + new URLSearchParams(Object.entries({ status: st, q: sp.q || '', ...x }).filter(([kk, v]) => v && !(kk === 'status' && v === 'all'))).toString();
  return (
    <>
      <TopBar profile={profile} active="/orders" />
      <main className="wrap pp">
        <div className="pp-head"><div><h1>আমার অর্ডার</h1><p>মোট {bnNum(all.length)}টি অর্ডার</p></div><Link href="/orders/new" className="pp-new">＋ অর্ডার করুন</Link></div>
        <section className="ol-mini">
          <Link href={link({ status: 'running' })} className="ok"><b>{bnNum(running)}</b><small>এড চলছে</small></Link>
          <Link href={link({ status: 'pending' })} className="warn"><b>{bnNum(cnt.pending || 0)}</b><small>অপেক্ষায়</small></Link>
          <Link href={dueSum > 0.009 ? '/payments' : link({ status: 'due' })} className={dueSum > 0.009 ? 'bad' : ''}><b>{dueSum > 0.009 ? tk(dueSum) : '✓'}</b><small>{dueSum > 0.009 ? 'বাকি · দিন ›' : 'কোনো বাকি নেই'}</small></Link>
        </section>
        <form className="ph-search">
          {st !== 'all' && <input type="hidden" name="status" value={st} />}
          <label htmlFor="coq" className="sr-only">খুঁজুন</label>
          <input id="coq" name="q" defaultValue={sp.q || ''} placeholder="অর্ডার #, পেজ, লিংক বা নোট" />
          <button className="btn">খুঁজুন</button>
        </form>
        <nav className="pp-chips ol-chips">
          {CHIPS.map(([key, l, dot]) => <Link key={key} href={link({ status: key })} className={st === key ? 'on' : ''}>{dot && <i style={{ background: dot }} />}{l}<small>{bnNum(cnt[key] || 0)}</small></Link>)}
        </nav>
        {rows.length === 0 ? <div className="pp-empty"><b>∅</b><h2>{all.length ? 'কোনো অর্ডার পাওয়া যায়নি' : 'এখনো কোনো অর্ডার নেই'}</h2><p>{all.length ? 'ফিল্টার বা খোঁজা বদলে দেখুন।' : 'প্রথম অর্ডারটি দিন — উপরের "অর্ডার করুন" বোতামে চাপুন।'}</p></div>
          : <div className="oc-grid">{rows.map((o) => <OrderCard key={o.id} o={o} admin={false} />)}</div>}
        <Pager page={page} pages={pages} base="/orders" sp={sp} />
      </main>
    </>
  );
}
