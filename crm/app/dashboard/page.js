import { isStaff } from '@/lib/perms';
import { hasValidPhone } from '@/lib/contact';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import Tile from '@/components/Tile';
import OrderCard from '@/components/OrderCard';
import { WHATSAPP } from '@/lib/config';
import VerifiedBadge from '@/components/VerifiedBadge';
import Icon from '@/components/Icon';
import WaIcon from '@/components/WaIcon';
import RunBar from '@/components/RunBar';
import { left } from '@/components/OrderCard';
import { STATUS, bnNum } from '@/lib/format';

const ST_TONE = { pending: 'warn', accepted: 'info', running: 'ok', off: 'mute', completed: 'done', cancelled: 'bad' };

const n = (x) => (x || 0).toLocaleString('bn-BD');
const tk = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export default async function Dashboard() {
  const { user, profile, supabase } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin');
  if (profile && ['manager', 'assistant'].includes(profile.role)) redirect('/suspended');
  if (profile && !hasValidPhone(profile)) redirect('/profile?edit=1&need=phone'); // সঠিক মোবাইল নম্বর বাধ্যতামূলক
  if (profile?.status !== 'approved') redirect('/pending');
  const [{ count: pages }, { count: running }, { data: sum }, { data: notices }, { data: recent }] = await Promise.all([
    supabase.from('facebook_pages').select('*', { count: 'exact', head: true }).eq('archived', false),
    supabase.from('orders').select('*', { count: 'exact', head: true }).eq('status', 'running'),
    supabase.rpc('customer_summary').single(),
    supabase.from('notices').select('*').eq('active', true).order('created_at', { ascending: false }).limit(10),
    supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(4),
  ]);
  const [{ data: live }, { data: dueRows }] = await Promise.all([
    supabase.from('orders').select('id, order_no, service_name, page_name, budget_usd, duration_days, run_start, run_end, paused_at, status').in('status', ['running', 'off']).not('run_end', 'is', null).order('run_end').limit(4),
    supabase.from('orders').select('total_bdt, paid_amount').not('status', 'in', '(cancelled)'),
  ]);
  const dueOrders = (dueRows || []).filter((o) => Number(o.total_bdt || 0) - Number(o.paid_amount || 0) > 0.009).length;
  const due = Number(sum?.due || 0); const wallet = Number(sum?.wallet || 0);
  const date = new Date().toLocaleDateString('bn-BD', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Dhaka' });
  const TILES = [
    ['/orders', 'আমার অর্ডার', 'orders', 'navy'],
    ['/payments', due > 0 ? 'বকেয়া পরিশোধ' : 'পেমেন্ট', 'pay', 'green'],
    ['/invoices', 'ইনভয়েস', 'invoice', 'sky'],
    ['/ledger', 'হিসাবের খাতা', 'book', 'teal'],
    ['/wallet', 'ব্যালেন্স', 'wallet', 'violet'],
    ['/support', 'সাপোর্ট', 'chat', 'rose'],
    ['/notifications', 'নোটিফিকেশন', 'bell', 'amber'],
    ['/profile', 'প্রোফাইল ও পেজ', 'user', 'slate'],
  ];
  return (
    <>
      <TopBar profile={profile} active="/dashboard" />
      <main className="wrap">
        <div className="dh-hi">
          <p>{date}</p>
          <h1>আসসালামু আলাইকুম, {profile.full_name || 'গ্রাহক'}<VerifiedBadge profile={profile} size={20} /></h1>
        </div>

        <section className={`dh-hero ${due > 0 ? '' : 'clear'}`}>
          {due > 0 ? (<>
            <small>মোট বকেয়া</small>
            <b className="dh-big">{tk(due)}</b>
            <small>{dueOrders > 0 ? `${n(dueOrders)}টি অর্ডারে বাকি` : 'পরিশোধ করে দিন'}</small>
            <div className="dh-hero-act">
              <Link href="/payments" className="dh-b1"><Icon name="pay" size={18} />এখনই পরিশোধ</Link>
              <Link href="/invoices" className="dh-b2"><Icon name="invoice" size={18} />ইনভয়েস</Link>
            </div>
          </>) : (<>
            <small>কোনো বকেয়া নেই</small>
            <b className="dh-big">সব পরিশোধিত <Icon name="check" size={26} /></b>
            <small>ধন্যবাদ! নতুন এড চালাতে নিচের বাটন চাপুন।</small>
            <div className="dh-hero-act">
              <Link href="/orders/new" className="dh-b1"><Icon name="plus" size={18} />নতুন অর্ডার</Link>
              <Link href="/invoices" className="dh-b2"><Icon name="invoice" size={18} />ইনভয়েস</Link>
            </div>
          </>)}
        </section>

        <div className="dh-mini">
          <Link href="/orders?status=running" className="ok"><b>{n(running)}</b><small>এড চলছে</small></Link>
          <Link href="/wallet" className="vio"><b>{tk(wallet)}</b><small>ব্যালেন্স</small></Link>
          {sum?.pay_later_enabled
            ? <Link href="/payments" className="sky"><b>{tk(sum.available_credit)}</b><small>বাকির সীমা</small></Link>
            : <Link href="/profile" className="sky"><b>{n(pages)}</b><small>ফেসবুক পেজ</small></Link>}
        </div>

        {notices?.length > 0 && (
          <Link href="/notices" className="ntc" aria-label="বিজ্ঞপ্তি দেখুন">
            <span className="ntc-tag">📢 বিজ্ঞপ্তি</span>
            <span className="ntc-track">
              <span className="ntc-run" style={{ animationDuration: `${Math.max(12, notices.reduce((n, x) => n + x.title.length, 0) * 0.32)}s` }}>
                {[0, 1].map((k) => (
                  <span key={k} className="ntc-set" aria-hidden={k === 1}>
                    {notices.map((x) => <span key={x.id} className="ntc-item">{x.title}</span>)}
                  </span>
                ))}
              </span>
            </span>
            <span className="ntc-more">সব দেখুন ›</span>
          </Link>
        )}
        <Link href="/orders/new" className="dh-cta">
          <span className="dh-cta-i"><Icon name="plus" size={26} /></span>
          <span><b>নতুন অর্ডার দিন</b><small>বুস্ট, সেল, পেজ সেটআপ — ১ মিনিটে</small></span>
          <em aria-hidden="true">›</em>
        </Link>

        {(live || []).length > 0 && (
          <section className="dh-sec">
            <div className="dh-h"><h2>চলমান এড</h2><Link href="/orders?status=running">সব দেখুন ›</Link></div>
            <div className="dh-card">
              {live.map((o) => {
                const t = left(o, true);
                return (
                  <Link key={o.id} href={`/orders/${o.id}`} className="dh-run">
                    <span className="dh-run-t">
                      <span><b>{o.page_name || o.service_name}</b><small>#{bnNum(o.order_no)} · {o.service_name}{o.budget_usd ? ` · $${bnNum(o.budget_usd)}${o.duration_days ? ` × ${bnNum(o.duration_days)} দিন` : ''}` : ''}</small></span>
                      <em className={o.status === 'off' ? 'mute' : t?.soon ? 'warn' : 'ok'}>{o.status === 'off' ? 'থেমে আছে' : t ? t.text : 'চলছে'}</em>
                    </span>
                    <span className={`dh-bar ${t?.soon ? 'soon' : ''}`}><RunBar start={o.run_start} end={o.run_end} paused={o.status === 'off' ? o.paused_at : null} /></span>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <div className="dh-h"><h2>দ্রুত কাজ</h2></div>
        <div className="tiles">{TILES.map(([h, l, i, t, s]) => <Tile key={h} href={h} label={l} icon={i} tone={t} solid={s} />)}</div>

        <section className="dh-sec">
          <div className="dh-h"><h2>সাম্প্রতিক অর্ডার</h2><Link href="/orders">সব দেখুন ›</Link></div>
          {(recent || []).length === 0 ? <p className="panel-empty">এখনো কোনো অর্ডার নেই। <Link href="/orders/new">প্রথম অর্ডার দিন →</Link></p> : (
            <div className="dh-card">
              {recent.map((o) => {
                const rest = Math.max(0, Number(o.total_bdt || 0) - Number(o.paid_amount || 0));
                return (
                  <Link key={o.id} href={`/orders/${o.id}`} className="dh-row">
                    <span className={`dh-ic ${ST_TONE[o.status] || 'mute'}`}><Icon name={o.status === 'completed' ? 'check' : 'mega'} size={20} /></span>
                    <span className="dh-row-t"><b>#{bnNum(o.order_no)} · {o.service_name}</b><small>{[o.page_name, o.total_bdt != null ? (rest > 0.009 ? `${tk(rest)} বাকি` : tk(o.total_bdt)) : 'কোটেশন বাকি'].filter(Boolean).join(' · ')}</small></span>
                    <em className={`dh-pill ${ST_TONE[o.status] || 'mute'}`}>{STATUS[o.status]?.label || o.status}</em>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="dh-wa">
          <WaIcon size={40} />
          <span><b>কোনো প্রশ্ন আছে?</b><small>হোয়াটসঅ্যাপে সরাসরি কথা বলুন</small></span>
          <a href={WHATSAPP} target="_blank" rel="noopener noreferrer">মেসেজ</a>
        </section>
      </main>
    </>
  );
}
