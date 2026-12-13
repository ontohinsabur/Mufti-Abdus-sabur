import WaIcon from '@/components/WaIcon';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import WaButton from '@/components/WaButton';
import { waDue } from '@/lib/waText';
import { can } from '@/lib/perms';
import TopBar from '@/components/TopBar';
import { PayLaterForm, GrantPayLaterForm } from '@/components/AdminMoney';
import { dueOrders } from '@/lib/money';
import { rankByOrders } from '@/lib/rankCustomers';
import { bnNum } from '@/lib/format';

// Pay Later (বাকি): who has credit, how much is used, and when each unpaid order must be paid.
// Kept apart from the payments page on purpose.
const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const DAY = 86400000;
const dLeft = (d) => Math.ceil((new Date(d).setHours(23, 59, 59) - Date.now()) / DAY);
const dd = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
function when(d) {
  if (!d) return ['শেষ তারিখ নেই', ''];
  const n = dLeft(d);
  if (n < 0) return [`${bnNum(-n)} দিন পার হয়েছে`, 'late'];
  if (n === 0) return ['আজ শেষ দিন', 'today'];
  if (n <= 2) return [`${bnNum(n)} দিন বাকি`, 'soon'];
  return [`${bnNum(n)} দিন বাকি`, 'ok'];
}

export default async function PayLater({ searchParams }) {
  const { supabase, profile } = await requireAdmin('reports');
  const sp = (await searchParams) || {};
  const [{ data: custRaw }, due] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, whatsapp, pay_later_enabled, pay_later_limit, pay_later_due_days').eq('role', 'customer').eq('status', 'approved'),
    dueOrders(supabase, null),
  ]);
  const customers = await rankByOrders(supabase, custRaw);
  const cmap = Object.fromEntries(customers.map((c) => [c.id, c]));
  const owed = {}; due.forEach((o) => { owed[o.customer_id] = (owed[o.customer_id] || 0) + o.remaining; });
  const later = due.filter((o) => o.pay_later).sort((a, b) => new Date(a.due_date || 8e15) - new Date(b.due_date || 8e15));
  const enabled = customers.filter((c) => c.pay_later_enabled)
    .sort((a, b) => (owed[b.id] || 0) - (owed[a.id] || 0) || b.order_count - a.order_count);
  const nextDue = {}; later.forEach((o) => { if (o.due_date && !nextDue[o.customer_id]) nextDue[o.customer_id] = o.due_date; });
  const lateRows = later.filter((o) => o.due_date && dLeft(o.due_date) < 0);
  const weekRows = later.filter((o) => o.due_date && dLeft(o.due_date) >= 0 && dLeft(o.due_date) <= 7);
  const total = later.reduce((a, o) => a + o.remaining, 0);
  const editId = sp.edit;

  return (
    <>
      <TopBar profile={profile} active="/admin/pay-later" />
      <main className="wrap pl">
        <h1>⏳ বাকি (Pay Later)</h1>
        <p className="muted" style={{ marginTop: -6 }}>কাকে কত বাকি দেওয়া আছে, কত ব্যবহার হয়েছে আর কবে শোধের শেষ তারিখ।</p>

        <div className="stats">
          <div className="stat"><span>👥 বাকি চালু</span><b>{bnNum(enabled.length)}</b><small>জন কাস্টমার</small></div>
          <div className="stat"><span>🧾 মোট বাকি</span><b className="bad">{money(total)}</b><small>{bnNum(later.length)}টি অর্ডার</small></div>
          <div className="stat"><span>⚠ সময় পার হয়েছে</span><b className={lateRows.length ? 'bad' : ''}>{money(lateRows.reduce((a, o) => a + o.remaining, 0))}</b><small>{bnNum(lateRows.length)}টি অর্ডার</small></div>
          <div className="stat"><span>📅 ৭ দিনের মধ্যে শেষ</span><b>{money(weekRows.reduce((a, o) => a + o.remaining, 0))}</b><small>{bnNum(weekRows.length)}টি অর্ডার</small></div>
        </div>

        <section className="panel">
          <div className="panel-h"><h2>শেষ তারিখ অনুযায়ী বাকি</h2><span className="t-link">{bnNum(later.length)}টি</span></div>
          {!later.length ? <p className="panel-empty">এখন কারো বাকিতে নেওয়া কোনো অর্ডারের টাকা বাকি নেই।</p> : (
            <div className="pl-list">
              {later.map((o) => {
                const [lbl, tone] = when(o.due_date);
                const c = cmap[o.customer_id] || {};
                return (
                  <div key={o.id} className={`pl-item ${tone}`}>
                    <Link href={`/admin/orders/${o.id}`} className="pl-main"><b>{c.full_name || c.email || '—'}</b><small>অর্ডার #{bnNum(o.order_no)} · {o.service_name}{o.page_name ? ` · ${o.page_name}` : ''}</small></Link>
                    <span className="pl-side"><b>{money(o.remaining)}</b><em>{o.due_date ? dd(o.due_date) : '—'} · {lbl}</em></span>
                    {can(profile, 'customers.contact') && (c.whatsapp || c.phone) && <WaButton number={c.whatsapp || c.phone} text={waDue(c, { amount: o.remaining, orders: [o], dueDate: o.due_date })} className="btn sm wa-mini" title="WhatsApp-এ রিমাইন্ডার"><WaIcon /></WaButton>}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-h"><h2>যাদের বাকি চালু আছে</h2><span className="t-link">{bnNum(enabled.length)} জন</span></div>
          {!enabled.length ? <p className="panel-empty">এখনো কাউকে বাকির সুবিধা দেওয়া হয়নি। নিচের ফর্ম থেকে দিন।</p> : (
            <div className="pl-cards">
              {enabled.map((c) => {
                const used = owed[c.id] || 0; const lim = Number(c.pay_later_limit || 0);
                const pct = lim > 0 ? Math.min(100, Math.round((used / lim) * 100)) : 0;
                const [lbl, tone] = nextDue[c.id] ? when(nextDue[c.id]) : ['', ''];
                return (
                  <div key={c.id} className="pl-card">
                    <div className="pl-card-h">
                      <span><b>{c.full_name || c.email}</b><small>{bnNum(c.order_count)}টি অর্ডার · {bnNum(c.pay_later_due_days)} দিনে শোধ</small></span>
                      <Link href={editId === c.id ? '/admin/pay-later' : `/admin/pay-later?edit=${c.id}#c-${c.id}`} id={`c-${c.id}`} className="btn sm ghost">{editId === c.id ? 'বন্ধ' : 'বদলান'}</Link>
                    </div>
                    <div className="pl-meter"><i style={{ width: `${pct}%` }} className={pct >= 90 ? 'full' : pct >= 60 ? 'mid' : ''} /></div>
                    <div className="pl-nums">
                      <span><small>লিমিট</small><b>{money(lim)}</b></span>
                      <span><small>বাকি আছে</small><b className={used > 0 ? 'bad' : ''}>{money(used)}</b></span>
                      <span><small>আরও নিতে পারবে</small><b className="ok">{money(Math.max(0, lim - used))}</b></span>
                    </div>
                    {nextDue[c.id] && <p className={`pl-next ${tone}`}>পরের শেষ তারিখ: {dd(nextDue[c.id])} · {lbl}</p>}
                    {editId === c.id && <div className="pl-edit"><PayLaterForm c={c} /></div>}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-h"><h2>➕ কাউকে বাকি দিন</h2></div>
          <p className="muted" style={{ marginTop: 0 }}>কাস্টমার বেছে লিমিট আর কতদিনে শোধ করবে লিখুন। আগে থেকে চালু থাকলে নতুন লিমিট বসে যাবে। বন্ধ করতে ওপরের তালিকায় "বদলান" চেপে টিক তুলে দিন।</p>
          <GrantPayLaterForm customers={customers} />
        </section>
      </main>
    </>
  );
}
