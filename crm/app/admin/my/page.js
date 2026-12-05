import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import OrderCard from '@/components/OrderCard';
import { bnNum } from '@/lib/format';
import SettingsTabs from '@/components/SettingsTabs';
import { isSuper } from '@/lib/perms';
import Pager, { paginate } from '@/components/Pager';

export const metadata = { title: 'আমার কাজ | MAS CRM' };
const P = 'profiles!orders_customer_id_fkey(full_name, email, phone, whatsapp, status, role)';
const TABS = [['open', 'চলমান'], ['done', 'শেষ হয়েছে'], ['cust', 'আমার কাস্টমার']];

export default async function MyWork({ searchParams }) {
  const { supabase, profile } = await requireAdmin('orders.view');
  const sp = (await searchParams) || {};
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : 'open';
  const [{ data: open }, { data: done }, { data: custs }] = await Promise.all([
    supabase.from('orders').select(`*, ${P}`).eq('assigned_to', profile.id).in('status', ['pending', 'accepted', 'running', 'off']).order('created_at', { ascending: false }).limit(300),
    supabase.from('orders').select(`*, ${P}`).eq('assigned_to', profile.id).in('status', ['completed', 'cancelled']).order('updated_at', { ascending: false }).limit(200),
    supabase.from('profiles').select('id, full_name, email, phone, status').eq('assigned_staff', profile.id).order('full_name').limit(300),
  ]);
  const rows = tab === 'done' ? done || [] : open || [];
  const pg = paginate(rows, sp, 12);
  const cnt = { open: (open || []).length, done: (done || []).length, cust: (custs || []).length };
  return (
    <>
      <TopBar profile={profile} active={isSuper(profile) ? '/admin/settings' : '/admin/my'} />
      <main className="wrap">
        {isSuper(profile) ? <SettingsTabs active="my" /> : <div className="ph"><h1>আমার কাজ</h1><span>আপনার দায়িত্বে থাকা অর্ডার ও কাস্টমার</span></div>}
        <div className="cp-chips" style={{ marginBottom: 14 }}>
          {TABS.map(([k, l]) => <Link key={k} href={`/admin/my?tab=${k}`} className={tab === k ? 'on' : ''}>{l} · {bnNum(cnt[k])}</Link>)}
        </div>
        {tab === 'cust' ? (
          (custs || []).length === 0 ? <div className="panel"><p className="panel-empty">কোনো কাস্টমার আপনার দায়িত্বে দেওয়া হয়নি।</p></div> : (
            <div className="panel plist">
              {custs.map((c) => (
                <Link key={c.id} href={`/admin/customers/${c.id}`} className="pl-row">
                  <span><b>{c.full_name || c.email}</b><small>{c.phone || c.email}</small></span><em>›</em>
                </Link>
              ))}
            </div>
          )
        ) : rows.length === 0 ? <div className="panel"><p className="panel-empty">{tab === 'open' ? 'এখন আপনার দায়িত্বে কোনো চলমান অর্ডার নেই।' : 'এখনো কিছু শেষ হয়নি।'}</p></div>
          : <div className="oc-grid">{pg.rows.map((o) => <OrderCard key={o.id} o={o} />)}</div>}
        {tab !== 'cust' && <Pager page={pg.page} pages={pg.pages} base="/admin/my" sp={sp} />}
      </main>
    </>
  );
}
