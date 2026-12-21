import WaIcon from '@/components/WaIcon';
import { rankByOrders } from '@/lib/rankCustomers';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import WaButton from '@/components/WaButton';
import { waWallet } from '@/lib/waText';
import { WithdrawButtons, AdjustForm } from '@/components/AdminMoney';
import { bnNum, bnDate } from '@/lib/format';

export default async function AdminWallet() {
  const { supabase, profile } = await requireAdmin('wallet');
  const [{ data: reqs }, { data: custRaw }, { data: tx }] = await Promise.all([
    supabase.from('wallet_requests').select('*').order('created_at', { ascending: false }).limit(100),
    supabase.from('profiles').select('id, full_name, email, phone, whatsapp').eq('role', 'customer').order('full_name'),
    supabase.from('wallet_tx').select('customer_id, amount'),
  ]);
  const customers = await rankByOrders(supabase, custRaw);
  const cname = Object.fromEntries((customers || []).map((c) => [c.id, c.full_name || c.email]));
  const bal = {}; (tx || []).forEach((t) => { bal[t.customer_id] = (bal[t.customer_id] || 0) + Number(t.amount); });
  const pending = (reqs || []).filter((r) => r.status === 'pending');
  const cby = Object.fromEntries((custRaw || []).map((c) => [c.id, c]));
  return (
    <>
      <TopBar profile={profile} active="/admin/wallet" />
      <main className="wrap narrow">
        <h1>ওয়ালেট</h1>
        <div className="card"><h2>টাকা তোলার অনুরোধ ({bnNum(pending.length)})</h2>
          {!pending.length ? <p className="muted">নতুন কোনো অনুরোধ নেই।</p> : <div className="list">{pending.map((r) => (
            <div className="row" key={r.id}><div><b>৳{bnNum(r.amount)}</b>{Number(r.rate_cut) > 0 ? <small className="muted"> (ওয়ালেট থেকে কাটবে ৳{bnNum(r.wallet_deduct)}, ছাড় সমন্বয় ৳{bnNum(r.rate_cut)})</small> : null} · {cname[r.customer_id]} · {r.method} <b>{r.account}</b><div className="muted">{bnDate(r.created_at)}{r.note ? ` · ${r.note}` : ''} · ওয়ালেটে আছে ৳{bnNum(bal[r.customer_id] || 0)}</div></div>
              <span className="pl-acts">{(cby[r.customer_id]?.whatsapp || cby[r.customer_id]?.phone) && <WaButton number={cby[r.customer_id].whatsapp || cby[r.customer_id].phone} text={waWallet(r, cby[r.customer_id])} className="btn sm wa-mini" title="WhatsApp"><WaIcon /></WaButton>}<WithdrawButtons id={r.id} /></span></div>
          ))}</div>}
        </div>
        <div className="card"><h2>যাদের ওয়ালেটে টাকা আছে</h2>
          {Object.entries(bal).filter(([, v]) => Math.abs(v) > 0.009).length === 0 ? <p className="muted">কারো ওয়ালেটে টাকা নেই।</p> :
            <table className="t"><tbody>{Object.entries(bal).filter(([, v]) => Math.abs(v) > 0.009).map(([id, v]) => <tr key={id}><td><Link href={`/admin/customers/${id}`}>{cname[id]}</Link></td><td>৳{bnNum(v)}</td></tr>)}</tbody></table>}
        </div>
        <div className="card"><h2>ওয়ালেট সমন্বয়</h2><AdjustForm customers={customers || []} /></div>
      </main>
    </>
  );
}
