import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import AutoSelect from '@/components/AutoSelect';
import { ROLE_LABEL } from '@/lib/perms';
import { bnNum } from '@/lib/format';
import SettingsTabs from '@/components/SettingsTabs';
import Pager, { paginate } from '@/components/Pager';

export const metadata = { title: 'কার্যকলাপ | MAS CRM' };
const ICON = { order: '📦', payment: '💳', wallet: '👛', team: '👥', approval: '🛡' };
const KIND = [['all', 'সব কাজ'], ['order', 'অর্ডার'], ['payment', 'পেমেন্ট'], ['wallet', 'ব্যালেন্স'], ['team', 'টিম'], ['approval', 'অনুমোদন']];
const ACT = { staff_role: 'টিমে যুক্ত', staff_invite: 'আমন্ত্রণ', staff_update: 'পদ/এক্সেস বদল', assign_customer: 'কাস্টমারের দায়িত্ব', customer_status: 'কাস্টমার স্ট্যাটাস', customer_edit: 'কাস্টমার এডিট', page_edit: 'পেজ এডিট' };
const time = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });
const dayKey = (d) => new Date(d).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });
function pretty(r) {
  if (r.kind !== 'team') return r.text;
  const [a, ...rest] = r.text.split(' ');
  let d = {}; try { d = JSON.parse(rest.join(' ')); } catch {}
  const who = d.name || d.email || '';
  return `${ACT[a] || a}${who ? ': ' + who : ''}${d.to ? ' → ' + (ROLE_LABEL[d.to] || d.to) : d.role ? ' · ' + (ROLE_LABEL[d.role] || d.role) : ''}${d.active === false ? ' · এক্সেস বন্ধ' : ''}${d.status ? ' · ' + d.status : ''}`;
}

export default async function Activity({ searchParams }) {
  const { supabase, profile } = await requireAdmin('team');
  const sp = (await searchParams) || {};
  const days = Math.min(90, Math.max(1, Number(sp.d) || 7));
  const kind = KIND.some(([k]) => k === sp.k) ? sp.k : 'all';
  const [{ data: rows }, { data: team }] = await Promise.all([
    supabase.rpc('activity_log', { p_from: new Date(Date.now() - days * 864e5).toISOString(), p_to: new Date(Date.now() + 6e4).toISOString(), p_actor: sp.u || null }),
    supabase.from('profiles').select('id, full_name, email, role').in('role', ['admin', 'manager', 'assistant']),
  ]);
  const by = Object.fromEntries((team || []).map((m) => [m.id, m]));
  const list = (rows || []).filter((r) => kind === 'all' || r.kind === kind);
  const pg = paginate(list, sp, 40);
  let last = '';
  return (
    <>
      <TopBar profile={profile} active="/admin/settings" />
      <main className="wrap">
        <SettingsTabs active="activity" />
        <form className="searchbar act-f">
          <AutoSelect name="u" value={sp.u || ''} options={[['', 'সবাই'], ...(team || []).map((m) => [m.id, `${m.full_name || m.email} (${ROLE_LABEL[m.role]})`])]} />
          <AutoSelect name="k" value={kind} options={KIND} />
          <AutoSelect name="d" value={String(days)} options={[['1', 'আজ'], ['7', '৭ দিন'], ['30', '৩০ দিন'], ['90', '৯০ দিন']]} />
        </form>
        {list.length === 0 ? <div className="panel"><p className="panel-empty">এই সময়ে কোনো কাজ পাওয়া যায়নি।</p></div> : (
          <div className="panel act-list">
            {pg.rows.map((r, i) => {
              const k = dayKey(r.at); const head = k !== last; last = k;
              const m = by[r.actor];
              return (
                <div key={i}>
                  {head && <h4 className="act-day">{k}</h4>}
                  <Link href={r.url || '#'} className="act-row">
                    <span className="act-ic">{ICON[r.kind] || '•'}</span>
                    <span className="act-t"><b>{pretty(r)}</b><small>{m ? `${m.full_name || m.email} · ${ROLE_LABEL[m.role]}` : 'সিস্টেম'}</small></span>
                    <em>{time(r.at)}</em>
                  </Link>
                </div>
              );
            })}
          </div>
        )}
        <Pager page={pg.page} pages={pg.pages} base="/admin/activity" sp={sp} />
        <p className="muted" style={{ textAlign: 'center' }}>সর্বোচ্চ ৫০০টি সাম্প্রতিক কাজ দেখানো হয়</p>
      </main>
    </>
  );
}
