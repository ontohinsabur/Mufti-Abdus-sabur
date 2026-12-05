import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import { ROLE_LABEL, PERMS, PERM_LABEL } from '@/lib/perms';
import { presence } from '@/lib/chatTime';
import { bnNum } from '@/lib/format';
import { InviteForm, StaffRow, ApprovalCard } from './client';
import SettingsTabs from '@/components/SettingsTabs';
import { cancelInvite, saveSupportName } from './actions';

export const metadata = { title: 'টিম ও পদ | MAS CRM' };
const TABS = [['team', 'সদস্য'], ['approvals', 'অনুমোদন'], ['perf', 'পারফরম্যান্স'], ['devices', 'ডিভাইস'], ['perms', 'অনুমতি']];
const KIND = { cancel_order: 'অর্ডার বাতিল', refund_unused: 'অব্যবহৃত বাজেট নগদ ফেরত', wallet_payout: 'ব্যালেন্স থেকে টাকা পাঠানো' };
const when = (d) => (d ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' }) : '—');
const tk = (x) => '৳' + Math.round(Number(x || 0)).toLocaleString('en-US');
const nm = (p) => p?.full_name || p?.email || '—';
const ini = (p) => (nm(p).trim().slice(0, 2) || 'M').toUpperCase();
const RANGES = [['7', '৭ দিন'], ['30', '৩০ দিন'], ['90', '৯০ দিন']];
function device(ua = '') {
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iPhone' : /Windows/i.test(ua) ? 'Windows' : /Mac OS/i.test(ua) ? 'Mac' : /Linux/i.test(ua) ? 'Linux' : 'অজানা';
  const br = /MASCRM|; wv\)/i.test(ua) ? 'MAS অ্যাপ' : /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'ব্রাউজার';
  return `${os} · ${br}`;
}

export default async function Team({ searchParams }) {
  const { supabase, profile } = await requireAdmin('team');
  const sp = (await searchParams) || {};
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : 'team';
  const days = RANGES.some(([k]) => k === sp.d) ? Number(sp.d) : 30;
  const from = new Date(Date.now() - days * 864e5).toISOString(), to = new Date(Date.now() + 6e4).toISOString();
  const [{ data: members }, { data: invites }, { data: appr }, { data: devs }, { data: show }, stats, { data: pres }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, role, staff_active, created_at').in('role', ['admin', 'manager', 'assistant']).order('created_at'),
    supabase.from('staff_invites').select('*').order('created_at', { ascending: false }),
    supabase.from('approval_requests').select('*, requester:profiles!approval_requests_requested_by_fkey(full_name, email)').order('created_at', { ascending: false }).limit(60),
    supabase.from('staff_devices').select('*').order('last_seen', { ascending: false }).limit(100),
    supabase.from('settings').select('value').eq('key', 'support_show_staff').maybeSingle(),
    tab === 'perf' ? supabase.rpc('staff_stats', { p_from: from, p_to: to }) : Promise.resolve({ data: [] }),
    supabase.from('presence').select('user_id, last_seen_at'),
  ]);
  const team = members || [];
  const byId = Object.fromEntries(team.map((m) => [m.id, m]));
  const seen = Object.fromEntries((pres || []).map((p) => [p.user_id, p.last_seen_at]));
  const pending = (appr || []).filter((a) => a.status === 'pending');
  const showStaff = show?.value === true;
  const count = { team: team.length, approvals: pending.length, devices: (devs || []).length };

  // order targets for approvals
  const orderIds = (appr || []).filter((a) => a.kind !== 'wallet_payout').map((a) => a.target);
  const { data: ords } = orderIds.length ? await supabase.from('orders').select('id, order_no, service_name, page_name, total_bdt').in('id', orderIds) : { data: [] };
  const ordBy = Object.fromEntries((ords || []).map((o) => [o.id, o]));

  return (
    <>
      <TopBar profile={profile} active="/admin/settings" />
      <main className="wrap">
        <SettingsTabs active="team" />
        <nav className="chipnav">
          {TABS.map(([k, l]) => <Link key={k} href={`/admin/team?tab=${k}`} className={tab === k ? 'on' : ''}>{l}{count[k] ? <em className={k === 'approvals' && pending.length ? 'hot' : ''}>{bnNum(count[k])}</em> : null}</Link>)}
          <Link href="/admin/activity">কার্যকলাপ ↗</Link>
        </nav>

        {tab === 'team' && <>
          <section className="panel">
            <div className="panel-h"><h2>নতুন সদস্য যুক্ত করুন</h2></div>
            <p className="muted" style={{ marginTop: 0 }}>ইমেইল দিন। আগে থেকে একাউন্ট থাকলে সাথে সাথে যুক্ত হবে, না থাকলে ওই ইমেইলে একাউন্ট খুললেই টিমে যুক্ত হয়ে যাবে।</p>
            <InviteForm />
            {(invites || []).length > 0 && <div className="plist" style={{ marginTop: 12 }}>
              {invites.map((i) => (
                <div key={i.email} className="pl-row">
                  <span><b>{i.email}</b><small>আমন্ত্রিত · {ROLE_LABEL[i.role]} · {when(i.created_at)}</small></span>
                  <form action={cancelInvite}><input type="hidden" name="email" value={i.email} /><button className="btn sm ghost">বাতিল</button></form>
                </div>
              ))}
            </div>}
          </section>
          <section className="panel">
            <div className="panel-h"><h2>সদস্য</h2></div>
            <div className="tm-list">
              {team.map((m) => {
                const pr = presence(seen[m.id]);
                const head = (
                  <div className="tm-who">
                    <span className={`tm-av r-${m.role}`}>{ini(m)}{pr.online && <i />}</span>
                    <span><b>{nm(m)}{m.id === profile.id ? ' (আপনি)' : ''}</b><small>{m.email} · {pr.online ? 'অনলাইনে' : pr.text || 'অনলাইনে আসেননি'}</small></span>
                    <span className={`tm-role r-${m.role}`}>{ROLE_LABEL[m.role]}{m.staff_active === false && m.role !== 'admin' ? ' · বন্ধ' : ''}</span>
                  </div>
                );
                return m.role === 'admin' ? <div key={m.id} className="tm-row">{head}</div> : <StaffRow key={m.id} m={m}>{head}</StaffRow>;
              })}
            </div>
          </section>
          <section className="panel">
            <div className="panel-h"><h2>কাস্টমার চ্যাটে কী নাম দেখাবে</h2></div>
            <form action={saveSupportName} className="tm-radio">
              <button name="on" value="0" className={!showStaff ? 'on' : ''}>শুধু “MAS সাপোর্ট”</button>
              <button name="on" value="1" className={showStaff ? 'on' : ''}>স্টাফের নাম · MAS সাপোর্ট</button>
            </form>
          </section>
        </>}

        {tab === 'approvals' && <section className="panel">
          <div className="panel-h"><h2>অনুমোদনের অনুরোধ</h2></div>
          <p className="muted" style={{ marginTop: 0 }}>ম্যানেজার/সহকারী অর্ডার বাতিল, নগদ ফেরত বা ব্যালেন্সের টাকা পাঠাতে চাইলে এখানে আসে। আপনি অনুমোদন দিলে কাজটি হয়ে যায়।</p>
          {(appr || []).length === 0 ? <p className="panel-empty">কোনো অনুরোধ নেই।</p> : (appr || []).map((a) => {
            const o = ordBy[a.target];
            const body = (
              <div className="tm-appr-b">
                <b>{KIND[a.kind] || a.kind}{o ? ` · অর্ডার #${bnNum(o.order_no)}` : a.kind === 'wallet_payout' ? ` · অনুরোধ #${bnNum(a.target)}` : ''}</b>
                <small>{nm(a.requester)} · {when(a.created_at)}{o ? ` · ${o.page_name || o.service_name}` : ''}</small>
                {a.note && <p>“{a.note}”</p>}
                {o && <Link href={`/admin/orders/${o.id}`}>অর্ডার দেখুন →</Link>}
                {a.kind === 'wallet_payout' && <Link href="/admin/wallet">অনুরোধ দেখুন →</Link>}
              </div>
            );
            return a.status === 'pending' ? <ApprovalCard key={a.id} a={a}>{body}</ApprovalCard>
              : <div key={a.id} className={`tm-appr done ${a.status}`}>{body}<em>{a.status === 'approved' ? '✓ অনুমোদিত' : '✕ বাতিল'} · {when(a.decided_at)}</em></div>;
          })}
        </section>}

        {tab === 'perf' && <section className="panel">
          <div className="panel-h"><h2>স্টাফ পারফরম্যান্স</h2>
            <span className="chipnav sm">{RANGES.map(([k, l]) => <Link key={k} href={`/admin/team?tab=perf&d=${k}`} className={days === Number(k) ? 'on' : ''}>{l}</Link>)}</span></div>
          <div className="tm-perf">
            {(stats.data || []).map((r) => byId[r.user_id]).filter(Boolean).map((m) => {
              const r = stats.data.find((x) => x.user_id === m.id);
              return (
                <div key={m.id} className="tm-pc">
                  <div className="tm-who"><span className={`tm-av r-${m.role}`}>{ini(m)}</span><span><b>{nm(m)}</b><small>{ROLE_LABEL[m.role]}</small></span></div>
                  <dl>
                    <div><dt>অর্ডারের ধাপ বদল</dt><dd>{bnNum(r.order_actions)}</dd></div>
                    <div><dt>পেমেন্ট যাচাই</dt><dd>{bnNum(r.payments_verified)}<small>{tk(r.payments_amount)}</small></dd></div>
                    <div><dt>সাপোর্ট উত্তর</dt><dd>{bnNum(r.replies)}</dd></div>
                    <div><dt>গড় উত্তর সময়</dt><dd>{r.avg_reply_min == null ? '—' : Number(r.avg_reply_min) < 60 ? `${bnNum(Math.round(r.avg_reply_min))} মি.` : `${bnNum((r.avg_reply_min / 60).toFixed(1))} ঘ.`}</dd></div>
                  </dl>
                </div>
              );
            })}
          </div>
        </section>}

        {tab === 'devices' && <section className="panel">
          <div className="panel-h"><h2>লগইন করা ডিভাইস</h2></div>
          <p className="muted" style={{ marginTop: 0 }}>স্টাফ নতুন কোনো ডিভাইস থেকে লগইন করলে আপনি নোটিফিকেশন পাবেন। অচেনা হলে সাথে সাথে তার এক্সেস বন্ধ করুন।</p>
          {(devs || []).length === 0 ? <p className="panel-empty">এখনো কোনো ডিভাইস রেকর্ড হয়নি।</p> : <div className="plist">
            {devs.map((d) => (
              <div key={d.id} className="pl-row">
                <span><b>{nm(byId[d.user_id])} · {device(d.ua)}</b><small>প্রথম: {when(d.first_seen)} · শেষ: {when(d.last_seen)}</small></span>
                <em className="mute">{ROLE_LABEL[byId[d.user_id]?.role] || ''}</em>
              </div>
            ))}
          </div>}
        </section>}

        {tab === 'perms' && <section className="panel">
          <div className="panel-h"><h2>কোন পদে কী অনুমতি</h2></div>
          <div className="tm-perm">
            <div className="tm-perm-h"><span /><b>অ্যাডমিন</b><b>ম্যানেজার</b><b>সহকারী</b></div>
            {Object.entries(PERM_LABEL).map(([k, l]) => (
              <div key={k}><span>{l}</span><i>✓</i><i>{PERMS.manager.includes(k) ? '✓' : '—'}</i><i>{PERMS.assistant.includes(k) ? '✓' : '—'}</i></div>
            ))}
            {['অর্ডার বাতিল', 'নগদ ফেরত', 'ব্যালেন্স থেকে টাকা পাঠানো'].map((l) => <div key={l}><span>{l}</span><i>✓</i><i className="ap">অনুমোদন সাপেক্ষে</i><i className="ap">অনুমোদন সাপেক্ষে</i></div>)}
            {['ব্যালেন্স সমন্বয় ও Pay Later', 'সার্ভিস, দাম ও কাস্টম রেট', 'সেটিংস ও পেমেন্ট নম্বর', 'টিম, কার্যকলাপ ও অনুমোদন'].map((l) => <div key={l}><span>{l}</span><i>✓</i><i>—</i><i>—</i></div>)}
          </div>
        </section>}
      </main>
    </>
  );
}
