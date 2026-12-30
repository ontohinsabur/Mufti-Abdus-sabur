import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import Tile from '@/components/Tile';
import { DESKTOP_ONLY, orderMenu } from '@/lib/adminMenu';
import OrderCard, { left } from '@/components/OrderCard';
import { bnNum } from '@/lib/format';
import { menuFor, can, isSuper, ROLE_LABEL } from '@/lib/perms';
import Icon from '@/components/Icon';
import RecentNotifs from '@/components/RecentNotifs';
import WaButton from '@/components/WaButton';
import WaIcon from '@/components/WaIcon';
import { waRenew } from '@/lib/waText';
import { STATUS } from '@/lib/format';

const ST_TONE = { pending: 'warn', accepted: 'info', running: 'ok', off: 'mute', completed: 'done', cancelled: 'bad' };
const DAYS = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];
const AV = ['#1877f2', '#7c3aed', '#db2777', '#0d9488', '#ea580c', '#4f46e5'];
const avColor = (s = '') => AV[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % AV.length];
const ago = (d) => { const m = Math.max(0, Math.round((Date.now() - new Date(d)) / 6e4)); return m < 60 ? `${bnNum(m)} মি` : m < 1440 ? `${bnNum(Math.round(m / 60))} ঘ` : `${bnNum(Math.round(m / 1440))} দিন`; };

const n = (x) => (x || 0).toLocaleString('bn-BD');
const tk0 = (x) => '৳' + Math.round(Number(x || 0)).toLocaleString('en-US');
const tk = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

// Start of today / this month in Dhaka (UTC+6), as ISO strings
function dhakaStarts() {
  const now = new Date(Date.now() + 6 * 3600e3);
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 6 * 3600e3);
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) - 6 * 3600e3);
  return { day: day.toISOString(), month: month.toISOString(), week: new Date(day.getTime() - 6 * 864e5).toISOString(), dayMs: day.getTime() };
}

// look and animation for each dashboard tile (the list itself comes from the menu, in the saved order)
const LOOK = {
  '/admin/orders/new': ['blue', 'turn', true], '/admin/orders': ['navy', 'bounce'], '/admin/payments': ['green', 'pulse'],
  '/admin/payments?tab=record': ['emerald', 'slide'], '/admin/customers': ['violet', 'wave'], '/admin/pay-later': ['rose', 'tick'],
  '/admin/invoices': ['amber', 'flip'], '/admin/rates': ['cyan', 'swing'], '/admin/ledger': ['indigo', 'open'], '/admin/wallet': ['lime', 'shake'],
  '/admin/support': ['sky', 'float'], '/admin/sms': ['sky', 'ring'], '/notifications': ['orange', 'ring'], '/admin/reports': ['teal', 'rise'],
  '/admin/services': ['pink', 'swing'], '/admin/notices': ['red', 'blast'], '/admin/settings': ['slate', 'spin'], '/admin/my': ['blue', 'tick'], '/admin/team': ['violet', 'wave'], '/admin/activity': ['indigo', 'rise'],
};

function gotTodayCalc(r) { return (r.data || []).reduce((s, p) => s + Number(p.amount || 0), 0); }

export default async function AdminHome({ searchParams }) {
  const sp = (await searchParams) || {};
  const { supabase, profile } = await requireAdmin();
  const money = can(profile, 'reports');
  const { day, month, week, dayMs } = dhakaStarts();
  const head = { count: 'exact', head: true };
  const P = 'profiles!orders_customer_id_fkey(full_name, email, phone, whatsapp, status, role)';
  const [today, waiting, verify, pendingCust, wreq, open, monthOrders, monthPays, recent, ending, tickets, running, todayPays, custs, openTk, menuSet, notifs] = await Promise.all([
    supabase.from('orders').select('*', head).gte('created_at', day),
    supabase.from('orders').select('*', head).eq('status', 'pending'),
    supabase.from('payments').select('*', head).eq('status', 'submitted'),
    supabase.from('profiles').select('*', head).eq('role', 'customer').eq('status', 'pending'),
    supabase.from('wallet_requests').select('*', head).eq('status', 'pending'),
    supabase.from('orders').select('total_bdt, paid_amount, customer_id').not('status', 'in', '(off,cancelled)'),
    supabase.from('orders').select('total_bdt').gte('created_at', month).neq('status', 'cancelled'),
    supabase.from('payments').select('amount').eq('status', 'verified').gte('created_at', month),
    supabase.from('orders').select(`*, ${P}`).order('created_at', { ascending: false }).limit(6),
    supabase.from('orders').select(`id, order_no, service_name, page_name, run_end, paused_at, customer_id, ${P}`).eq('status', 'running').not('run_end', 'is', null).order('run_end').limit(5),
    supabase.from('support_tickets').select('id, subject, status, last_message_at, profiles(full_name, email, status, role), support_messages(body, sender, created_at)').order('last_message_at', { ascending: false }).limit(5),
    supabase.from('orders').select('run_end').eq('status', 'running'),
    supabase.from('payments').select('amount').eq('status', 'verified').gte('created_at', day),
    supabase.from('profiles').select('*', head).eq('role', 'customer').eq('status', 'approved'),
    supabase.from('support_tickets').select('*', head).eq('status', 'open'),
    supabase.from('settings').select('key, value').eq('key', 'admin_menu'),
    supabase.from('notifications').select('id, kind, title, body, url, read_at, created_at').eq('user_id', profile.id).order('created_at', { ascending: false }).limit(5),
  ]);
  const [{ count: myCount }, { count: apprCount }, { data: weekPays }, { data: oldest }] = await Promise.all([
    supabase.from('orders').select('*', head).eq('assigned_to', profile.id).in('status', ['pending', 'accepted', 'running']),
    isSuper(profile) ? supabase.from('approval_requests').select('*', head).eq('status', 'pending') : Promise.resolve({ count: 0 }),
    money ? supabase.from('payments').select('amount, created_at').eq('status', 'verified').gte('created_at', week) : Promise.resolve({ data: [] }),
    supabase.from('orders').select('created_at').eq('status', 'pending').order('created_at').limit(1),
  ]);
  // last 7 days of collections (Dhaka days), for the small bar chart
  const bars = Array.from({ length: 7 }, (_, k) => ({ start: dayMs - (6 - k) * 864e5, sum: 0 }));
  for (const p of weekPays || []) { const t = new Date(p.created_at).getTime(); const b = bars.find((x) => t >= x.start && t < x.start + 864e5); if (b) b.sum += Number(p.amount || 0); }
  const maxBar = Math.max(1, ...bars.map((b) => b.sum));
  const yest = bars[5].sum;
  const diff = yest > 0 ? Math.round(((gotTodayCalc(todayPays) - yest) / yest) * 100) : null;
  const dueCust = new Set((open.data || []).filter((o) => Number(o.total_bdt || 0) - Number(o.paid_amount || 0) > 0.009).map((o) => o.customer_id)).size;
  const soon = (running.data || []).filter((o) => o.run_end && new Date(o.run_end) - Date.now() < 864e5).length;
  const gotToday = (todayPays.data || []).reduce((s, p) => s + Number(p.amount || 0), 0);
  const due = (open.data || []).reduce((s, o) => s + Math.max(0, Number(o.total_bdt || 0) - Number(o.paid_amount || 0)), 0);
  const sales = (monthOrders.data || []).reduce((s, o) => s + Number(o.total_bdt || 0), 0);
  const got = (monthPays.data || []).reduce((s, p) => s + Number(p.amount || 0), 0);
  const date = new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });
  const counts = { '/admin/payments': verify.count, '/admin/customers': pendingCust.count, '/admin/orders': waiting.count, '/admin/wallet': wreq.count, '/admin/support': openTk.count };
  const saved = Object.fromEntries((menuSet.data || []).map((r) => [r.key, r.value?.order]));
  counts['/admin/my'] = myCount; counts['/admin/team'] = apprCount;
  const tiles0 = menuFor(profile, orderMenu(saved.admin_menu)).filter(([h]) => !['/admin', '/notifications', '/admin/my', '/admin/team', '/admin/activity', ...DESKTOP_ONLY].includes(h));
  // সাপোর্ট নিচের মেনুতে আছে, তাই হোমের ঘরে তার জায়গায় SMS লেনদেন বসে
  const smsTile = tiles0.find(([h]) => h === '/admin/sms');
  // (নতুন করে সাজানো ক্রমে সাপোর্ট না থাকলে SMS যেখানে সাজানো সেখানেই থাকে)
  const savedTiles = saved.admin_menu; // হোমের ঘর সাইড মেনুর ক্রমই মানে
  const swap = smsTile && (!Array.isArray(savedTiles) || savedTiles.includes('/admin/support'));
  const tiles = tiles0.flatMap((t) => t[0] === '/admin/support' ? (swap ? [smsTile] : []) : t[0] === '/admin/sms' && swap ? [] : [t]);

  const tasks = [
    waiting.count > 0 && can(profile, 'orders.status') && ['orders', 'warn', 'অপেক্ষমাণ অর্ডার', oldest?.[0] ? `সবচেয়ে পুরনোটি ${ago(oldest[0].created_at)} আগে` : 'গ্রহণের অপেক্ষায়', 'গ্রহণ করুন', '/admin/orders?status=pending', waiting.count],
    verify.count > 0 && can(profile, 'pay.verify') && ['pay', 'ok', 'পেমেন্ট যাচাই বাকি', 'কাস্টমার টাকা পাঠিয়েছেন', 'যাচাই', '/admin/payments', verify.count],
    pendingCust.count > 0 && can(profile, 'customers.approve') && ['users', 'vio', 'নতুন গ্রাহক অনুমোদন', 'অ্যাকাউন্ট চালুর অপেক্ষায়', 'দেখুন', '/admin/customers?status=pending', pendingCust.count],
    wreq.count > 0 && can(profile, 'wallet') && ['wallet', 'rose', 'টাকা তোলার অনুরোধ', 'ব্যালেন্স থেকে ফেরত চান', 'দেখুন', '/admin/wallet', wreq.count],
    apprCount > 0 && ['shield', 'info', 'অনুমোদনের অনুরোধ', 'টিমের সদস্যরা অনুমতি চেয়েছেন', 'দেখুন', '/admin/team?tab=approvals', apprCount],
    !money && myCount > 0 && ['check', 'info', 'আমার কাজ', 'আপনাকে দেওয়া অর্ডার', 'দেখুন', '/admin/my', myCount],
  ].filter(Boolean);

  return (
    <>
      <TopBar profile={profile} active="/admin" />
      <main className="wrap">
        <div className="dh-hi">
          <p>{date}{profile.role !== 'admin' ? ` · ${ROLE_LABEL[profile.role]}` : ''}</p>
          <h1>আসসালামু আলাইকুম, {profile.full_name || 'অ্যাডমিন'}</h1>
        </div>
        {sp.denied && <div className="alert err">এই পাতাটি দেখার অনুমতি আপনার পদে নেই।</div>}

        {money ? (
          <section className="dh-hero adm">
            <div className="dh-hero-top">
              <span><small>আজ আদায়</small><b className="dh-big">{tk0(gotToday)}</b>
                {diff != null && <small className={diff >= 0 ? 'up' : 'down'}>{diff >= 0 ? '▲' : '▼'} গতকালের চেয়ে {bnNum(Math.abs(diff))}% {diff >= 0 ? 'বেশি' : 'কম'}</small>}</span>
              <Link href="/admin/reports" className="dh-chip">রিপোর্ট ›</Link>
            </div>
            <div className="dh-bars" aria-label="গত ৭ দিনের আদায়">
              {bars.map((b, k) => (
                <span key={k} title={tk0(b.sum)}><i style={{ height: `${Math.max(6, (b.sum / maxBar) * 44)}px` }} className={k === 6 ? 'on' : ''} /><small>{k === 6 ? 'আজ' : DAYS[new Date(b.start + 6 * 3600e3).getUTCDay()]}</small></span>
              ))}
            </div>
            <div className="dh-hero-3">
              <Link href="/admin/reports"><small>এ মাসে আদায়</small><b>{tk0(got)}</b></Link>
              <Link href="/admin/reports"><small>এ মাসে বিক্রি</small><b>{tk0(sales)}</b></Link>
              <Link href="/admin/payments?tab=due"><small className="bad">মোট বকেয়া</small><b>{tk0(due)}</b></Link>
            </div>
          </section>
        ) : (
          <section className="dh-hero adm">
            <div className="dh-hero-top">
              <span><small>আমার কাজ</small><b className="dh-big">{n(myCount)}টি অর্ডার</b><small>আপনার দায়িত্বে চলমান</small></span>
              <Link href="/admin/my" className="dh-chip">দেখুন ›</Link>
            </div>
          </section>
        )}

        <div className="dh-mini four">
          <Link href="/admin/orders?status=running" className="ok"><b>{n((running.data || []).length)}</b><small>এড চলছে</small></Link>
          <Link href="/admin/orders?status=running&sort=urgent" className="warn"><b>{n(soon)}</b><small>২৪ ঘণ্টায় শেষ</small></Link>
          {money ? <Link href="/admin/payments?tab=due" className="bad"><b>{n(dueCust)}</b><small>বকেয়া গ্রাহক</small></Link>
            : <Link href="/admin/orders?status=pending" className="bad"><b>{n(waiting.count)}</b><small>অপেক্ষমাণ</small></Link>}
          <Link href="/admin/support" className="sky"><b>{n(openTk.count)}</b><small>খোলা সাপোর্ট</small></Link>
        </div>

        {tasks.length > 0 && (
          <section className="dh-sec">
            <div className="dh-h"><h2>আজকের কাজ</h2></div>
            <div className="dh-card">
              {tasks.map(([icon, tone, title, sub, btn, href, c]) => (
                <div key={href} className="dh-task">
                  <span className={`dh-ic ${tone}`}><Icon name={icon} size={20} /><em>{n(c)}</em></span>
                  <span className="dh-row-t"><b>{title}</b><small>{sub}</small></span>
                  <Link href={href} className="dh-go">{btn}</Link>
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="dh-h"><h2>দ্রুত কাজ</h2></div>
        <div className="tiles">
          {tiles.map(([href, label, icon], i) => { const [tone, fx, solid] = LOOK[href] || ['slate', 'pop']; return <Tile key={href} href={href} label={label} icon={icon} tone={tone} solid={solid} fx={fx} i={i} count={counts[href]} />; })}
        </div>

        <section className="dh-sec">
          <div className="dh-h"><h2>এড শিগগির শেষ</h2><Link href="/admin/orders?status=running&sort=urgent">সব দেখুন ›</Link></div>
          {(ending.data || []).length === 0 ? <p className="panel-empty">এখন কোনো এড চলছে না।</p> : (
            <div className="dh-card">
              {ending.data.map((o) => {
                const t = left(o, true); const c = o.profiles || {};
                return (
                  <div key={o.id} className="dh-row">
                    <Link href={`/admin/orders/${o.id}`} className="dh-row-t"><b>{c.full_name || c.email} · #{bnNum(o.order_no)}</b><small>{o.page_name || o.service_name}</small></Link>
                    {t && <em className={`dh-pill ${t.soon ? 'bad' : 'info'}`}>{t.text}{o.paused_at ? ' (থেমে)' : ''}</em>}
                    {can(profile, 'customers.contact') && <WaButton number={c.whatsapp || c.phone} text={waRenew(o, c)} className="dh-wa-b" title="হোয়াটসঅ্যাপে জানান"><WaIcon size={20} /></WaButton>}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="dh-sec">
          <div className="dh-h"><h2>সাম্প্রতিক অর্ডার</h2><Link href="/admin/orders">সব দেখুন ›</Link></div>
          {(recent.data || []).length === 0 ? <p className="panel-empty">এখনো কোনো অর্ডার নেই।</p> : (
            <div className="dh-card">
              {recent.data.map((o) => {
                const c = o.profiles || {}; const nm = c.full_name || c.email || '?';
                const rest = Math.max(0, Number(o.total_bdt || 0) - Number(o.paid_amount || 0));
                return (
                  <Link key={o.id} href={`/admin/orders/${o.id}`} className="dh-row">
                    <span className="dh-av" style={{ background: avColor(nm) }}>{[...nm][0]}</span>
                    <span className="dh-row-t"><b>#{bnNum(o.order_no)} · {nm}</b><small>{[o.service_name, o.total_bdt != null ? (rest > 0.009 ? `${tk(rest)} বাকি` : tk(o.total_bdt)) : 'কোটেশন বাকি'].join(' · ')}</small></span>
                    <em className={`dh-pill ${ST_TONE[o.status] || 'mute'}`}>{STATUS[o.status]?.label || o.status}</em>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="dh-sec">
          <div className="dh-h"><h2>সাম্প্রতিক নোটিফিকেশন</h2><Link href="/notifications/all">সব দেখুন ›</Link></div>
          {(notifs.data || []).length === 0 ? <p className="panel-empty">এখনো কোনো নোটিফিকেশন নেই।</p>
            : <RecentNotifs list={notifs.data.map((x) => ({ ...x, when: ago(x.created_at) }))} />}
        </section>

        <section className="dh-sec">
          <div className="dh-h"><h2>সাপোর্ট</h2><Link href="/admin/support">সব দেখুন ›</Link></div>
          {(tickets.data || []).length === 0 ? <p className="panel-empty">এখনো কোনো মেসেজ আসেনি। কাস্টমার সাপোর্টে মেসেজ করলে এখানে দেখাবে।</p> : (
            <div className="dh-card">
              {tickets.data.map((t) => {
                const last = [...(t.support_messages || [])].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
                const nm = t.profiles?.full_name || t.profiles?.email || '?';
                const unread = t.status === 'open' && last && last.sender !== 'admin';
                return (
                  <Link key={t.id} href={`/admin/support/${t.id}`} className="dh-row">
                    <span className="dh-av" style={{ background: avColor(nm) }}>{[...nm][0]}</span>
                    <span className="dh-row-t"><b>{nm} · {t.subject}</b><small>{last ? `${last.sender === 'admin' ? 'আপনি: ' : ''}${last.body.slice(0, 90)}` : ''}</small></span>
                    <span className="dh-when"><small>{t.last_message_at ? ago(t.last_message_at) : ''}</small>{unread ? <i className="dot" /> : t.status !== 'open' ? <small>বন্ধ</small> : null}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
