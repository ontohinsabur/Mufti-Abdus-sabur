import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { norm, normQ } from '@/lib/search';
import TopBar from '@/components/TopBar';
import { rankByOrders } from '@/lib/rankCustomers';
import { bnNum } from '@/lib/format';
import Rates from '../customers/[id]/rates';

export const metadata = { title: 'কাস্টম রেট' };
const tk = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

// Which customers have their own price, per service; tap a name to change or remove their rates right here.
export default async function CustomRates({ searchParams }) {
  const { supabase, profile } = await requireAdmin('rates');
  const q = normQ((await searchParams)?.q);
  const [{ data: custRaw }, { data: services }, { data: rates }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone').eq('role', 'customer').eq('status', 'approved'),
    supabase.from('services').select('id, name, pricing_type, rate_bdt_per_usd, fixed_price_bdt').order('sort'),
    supabase.from('customer_rates').select('*').eq('active', true),
  ]);
  const svc = Object.fromEntries((services || []).map((s) => [s.id, s]));
  const by = {}; (rates || []).forEach((r) => { if (Number(r.rate_bdt_per_usd) > 0 || Number(r.fixed_price_bdt) > 0) (by[r.customer_id] ||= []).push(r); });
  let list = await rankByOrders(supabase, custRaw);
  if (q) list = list.filter((c) => norm(`${c.full_name || ''} ${c.email || ''} ${c.phone || ''}`).includes(q));
  const withRate = list.filter((c) => by[c.id]?.length);
  const without = list.filter((c) => !by[c.id]?.length);
  const mine = (id) => (rates || []).filter((r) => r.customer_id === id);
  const editor = (c) => <div className="cr-edit"><Rates compact customerId={c.id} services={services || []} rates={mine(c.id)} /><Link href={`/admin/customers/${c.id}`} className="cr-prof">কাস্টমারের প্রোফাইল দেখুন ›</Link></div>;
  const show = (r) => {
    const s = svc[r.service_id] || {};
    if (Number(r.rate_bdt_per_usd) > 0) return `${tk(r.rate_bdt_per_usd)} / $1${s.rate_bdt_per_usd ? ` (সাধারণ ${tk(s.rate_bdt_per_usd)})` : ''}`;
    return `${tk(r.fixed_price_bdt)}${s.fixed_price_bdt ? ` (সাধারণ ${tk(s.fixed_price_bdt)})` : ''}`;
  };
  return (
    <>
      <TopBar profile={profile} active="/admin/rates" />
      <main className="wrap narrow">
        <h1>🏷 কাস্টম রেট</h1>
        <p className="muted" style={{ marginTop: -6 }}>কোন কাস্টমারের জন্য কোন সেবায় আলাদা দাম ঠিক করা আছে। বদলাতে, বাতিল করতে বা নতুন রেট দিতে কাস্টমারের নামে চাপুন — এখানেই খুলবে।</p>
        <form className="cr-search"><input name="q" defaultValue={q} placeholder="নাম, ইমেইল বা মোবাইল দিয়ে খুঁজুন" /><button className="btn sm">খুঁজুন</button></form>
        <section className="panel">
          <div className="panel-h"><h2>যাদের আলাদা রেট আছে</h2><span className="t-link">{bnNum(withRate.length)} জন</span></div>
          {!withRate.length ? <p className="panel-empty">কারো জন্য আলাদা রেট নেই — সবাই সার্ভিসের সাধারণ দামে অর্ডার করছেন।</p> : (
            <div className="cr-list">
              {withRate.map((c) => (
                <details key={c.id} className="cr-det"><summary className="cr-item">
                  <span className="cr-who"><b>{c.full_name || c.email}</b><small>{bnNum(c.order_count)}টি অর্ডার · <span className="cr-tap">✏ বদলান</span></small></span>
                  <span className="cr-rates">{by[c.id].map((r) => <em key={r.service_id}><i>{svc[r.service_id]?.name || r.service_id}</i>{show(r)}</em>)}</span>
                </summary>{editor(c)}</details>
              ))}
            </div>
          )}
        </section>
        <section className="panel">
          <div className="panel-h"><h2>বাকি কাস্টমার (সাধারণ দাম)</h2><span className="t-link">{bnNum(without.length)} জন</span></div>
          <div className="cr-list">
            {without.map((c) => (
              <details key={c.id} className="cr-det"><summary className="cr-item slim">
                <span className="cr-who"><b>{c.full_name || c.email}</b><small>{bnNum(c.order_count)}টি অর্ডার</small></span>
                <span className="cr-add">+ রেট দিন</span>
              </summary>{editor(c)}</details>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
