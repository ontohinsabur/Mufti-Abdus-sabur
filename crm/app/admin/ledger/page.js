import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { norm, normQ } from '@/lib/search';
import TopBar from '@/components/TopBar';
import { rankByOrders } from '@/lib/rankCustomers';
import { bnNum } from '@/lib/format';
import { heldOf } from '@/lib/money';

export const metadata = { title: 'হিসাবের খাতা' };
const tk = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

// Every customer's account at a glance (billed, paid, due, balance); open one for the full ledger.
export default async function Ledgers({ searchParams }) {
  const { supabase, profile } = await requireAdmin('reports');
  const sp = (await searchParams) || {};
  const q = normQ(sp.q);
  const sort = sp.sort === 'due' ? 'due' : 'orders';
  const [{ data: custRaw }, { data: orders }, { data: pays }, { data: wallet }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone').eq('role', 'customer').eq('status', 'approved'),
    supabase.from('orders').select('customer_id, total_bdt, paid_amount, status').neq('status', 'cancelled').not('total_bdt', 'is', null),
    supabase.from('payments').select('customer_id, amount, method').eq('status', 'verified'),
    supabase.from('wallet_tx').select('customer_id, amount'),
  ]);
  const acc = {};
  const a = (id) => (acc[id] ||= { billed: 0, paid: 0, due: 0, held: 0, cash: 0, wallet: 0 });
  (orders || []).forEach((o) => { const x = a(o.customer_id), h = heldOf(o); x.held += h; x.billed += Number(o.total_bdt || 0) - h; x.paid += Number(o.paid_amount || 0); x.due += Math.max(0, Number(o.total_bdt || 0) - h - Number(o.paid_amount || 0)); });
  (pays || []).forEach((p) => { if (p.method !== 'wallet') a(p.customer_id).cash += Number(p.amount || 0); });
  (wallet || []).forEach((w) => { a(w.customer_id).wallet += Number(w.amount || 0); });
  let list = (await rankByOrders(supabase, custRaw)).map((c) => ({ ...c, ...a(c.id) }));
  if (q) list = list.filter((c) => norm(`${c.full_name || ''} ${c.email || ''} ${c.phone || ''}`).includes(q));
  if (sort === 'due') list.sort((x, y) => y.due - x.due);
  const sum = list.reduce((s, c) => ({ billed: s.billed + c.billed, cash: s.cash + c.cash, due: s.due + c.due, held: s.held + c.held, wallet: s.wallet + c.wallet }), { billed: 0, cash: 0, due: 0, held: 0, wallet: 0 });
  return (
    <>
      <TopBar profile={profile} active="/admin/ledger" />
      <main className="wrap narrow">
        <h1>📒 হিসাবের খাতা</h1>
        <p className="muted" style={{ marginTop: -6 }}>প্রতিজন কাস্টমারের মোট বিল, পরিশোধ, বকেয়া আর ব্যালেন্স। পুরো খাতা দেখতে নামে চাপুন।</p>
        <div className="stats">
          <div className="stat"><span>🧾 মোট বিল</span><b>{tk(sum.billed)}</b></div>
          <div className="stat"><span>✅ মোট আদায়</span><b className="ok">{tk(sum.cash)}</b></div>
          <div className="stat"><span>⏳ মোট বকেয়া</span><b className={sum.due > 0 ? 'bad' : ''}>{tk(sum.due)}</b></div>
        </div>
        {sum.held > 0.009 && <p className="lg-held">⏸ অফ অর্ডার: <b>{tk(sum.held)}</b>, হিসাব মেলানো বাকি (বকেয়ায় ধরা হয়নি)</p>}
        <form className="cr-search"><input name="q" defaultValue={q} placeholder="নাম, ইমেইল বা মোবাইল দিয়ে খুঁজুন" />{sort === 'due' && <input type="hidden" name="sort" value="due" />}<button className="btn sm">খুঁজুন</button></form>
        <div className="tabs">
          <Link href={`/admin/ledger${q ? `?q=${encodeURIComponent(q)}` : ''}`} className={sort === 'orders' ? 'active' : ''}>বেশি অর্ডার আগে</Link>
          <Link href={`/admin/ledger?sort=due${q ? `&q=${encodeURIComponent(q)}` : ''}`} className={sort === 'due' ? 'active' : ''}>বেশি বকেয়া আগে</Link>
        </div>
        <div className="lg-list">
          {list.map((c) => (
            <Link key={c.id} href={`/admin/customers/${c.id}#ledger`} className="lg-item">
              <div className="lg-h"><b>{c.full_name || c.email}</b><small>{bnNum(c.order_count)}টি অর্ডার</small></div>
              <div className="lg-nums">
                <span><small>মোট বিল</small><b>{tk(c.billed)}</b></span>
                <span><small>পরিশোধ</small><b className="ok">{tk(c.paid)}</b></span>
                <span><small>বকেয়া</small><b className={c.due > 0.009 ? 'bad' : ''}>{tk(c.due)}</b></span>
                <span><small>ব্যালেন্স</small><b>{tk(c.wallet)}</b></span>
              </div>
              {c.held > 0.009 && <p className="lg-held">⏸ অফ অর্ডার: <b>{tk(c.held)}</b>, হিসাব মেলানো বাকি</p>}
            </Link>
          ))}
          {!list.length && <p className="panel-empty">কোনো কাস্টমার পাওয়া যায়নি।</p>}
        </div>
      </main>
    </>
  );
}
