import { isStaff } from '@/lib/perms';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import { PaySteps } from '@/components/PayForms';
import { MethodTile } from '@/lib/methodStyle';
import { dueOrders } from '@/lib/money';
import { bnNum } from '@/lib/format';

export const metadata = { title: 'পেমেন্ট | MAS CRM' };
const tk = (x) => '৳' + bnNum(Math.round(Number(x || 0) * 100) / 100);
const PS = { submitted: ['যাচাই চলছে', 'warn'], verified: ['যাচাই হয়েছে', 'ok'], rejected: ['বাতিল', 'bad'] };
const day = (d) => new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });

export default async function Payments({ searchParams }) {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin/payments');
  if (profile.status !== 'approved') redirect('/pending');
  const sp = (await searchParams) || {};
  const [due, { data: pays }, { data: pay }, { data: sum }] = await Promise.all([
    dueOrders(supabase, user.id),
    supabase.from('payments').select('*, payment_allocations(amount, orders(id, order_no))').eq('customer_id', user.id).order('created_at', { ascending: false }).limit(100),
    supabase.from('settings').select('value').eq('key', 'payment').maybeSingle(),
    supabase.rpc('customer_summary').single(),
  ]);
  const dueTotal = due.reduce((a, o) => a + o.remaining, 0);
  const pending = (pays || []).filter((p) => p.status === 'submitted');
  const pendTotal = pending.reduce((a, p) => a + Number(p.amount), 0);
  const all = sp.all === '1';
  const hist = all ? pays || [] : (pays || []).slice(0, 8);
  return (
    <>
      <TopBar profile={profile} active="/payments" />
      <main className="wrap narrow pp">
        <div className="pp-head"><div><h1>পেমেন্ট</h1><p>বকেয়া পরিশোধ ও পেমেন্টের হিসাব</p></div></div>

        <section className={`cpay-hero ${dueTotal > 0.009 ? '' : 'clear'}`}>
          <div className="cpay-top">
            <div><small>{dueTotal > 0.009 ? 'আপনার মোট বকেয়া' : 'বকেয়া'}</small><b className="cpay-due">{dueTotal > 0.009 ? tk(dueTotal) : '✓ সব পরিশোধিত'}</b>{dueTotal > 0.009 && <small>{bnNum(due.length)}টি অর্ডারে</small>}</div>
            <Link href="/wallet" className="cpay-bal"><small>ব্যালেন্স</small><b>{tk(sum?.wallet)}</b></Link>
          </div>
          {dueTotal > 0.009 && <a href="#pay" className="cpay-btn">এখনই পরিশোধ করুন</a>}
          {pendTotal > 0 && <small className="cpay-pend">⏳ যাচাই চলছে: {tk(pendTotal)} ({pending.map((p) => `পেমেন্ট #${bnNum(p.payment_no)}`).join(', ')})</small>}
          {dueTotal <= 0.009 && <small>নতুন অর্ডার দিলে বাকি থাকলে এখানে দেখাবে।</small>}
        </section>

        {due.length > 0 && <div id="pay"><PaySteps orders={due} pay={pay?.value} /></div>}

        <section className="ph-day cpay-hist">
          <div className="ph-day-h"><h2 style={{ color: 'var(--text)', fontSize: '1.05rem' }}>পেমেন্টের ইতিহাস</h2>{!all && (pays || []).length > 8 && <Link href="/payments?all=1">সব দেখুন</Link>}</div>
          {!hist.length ? <p className="muted" style={{ padding: '6px 4px' }}>এখনো কোনো পেমেন্ট নেই।</p> : hist.map((p) => {
            const [lbl, tone] = PS[p.status] || PS.submitted;
            const ords = (p.payment_allocations || []).filter((a) => a.orders);
            return (
              <div key={p.id} className="ph-row static">
                <div className="ph-sum">
                  <MethodTile m={p.method} size={42} />
                  <span className="ph-main"><b>{tk(p.amount)}</b><small>{day(p.created_at)}{ords.length ? ` · অর্ডার ${ords.map((a) => '#' + bnNum(a.orders.order_no)).join(', ')}` : ''}{p.status === 'rejected' && p.admin_note ? ` · ${p.admin_note}` : ''}</small></span>
                  <span className="ph-side"><em className={tone}>{lbl}</em>{p.status === 'verified' && ords[0] && <Link href={`/invoice/${ords[0].orders.id}`} className="cpay-rc">রসিদ ›</Link>}</span>
                </div>
              </div>
            );
          })}
        </section>
      </main>
    </>
  );
}
