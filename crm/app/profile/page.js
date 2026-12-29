import { accessKey } from '@/lib/access';
import PageLink from '@/components/PageLink';
import { isStaff } from '@/lib/perms';
import Avatar from '@/components/Avatar';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import StatusBadge from '@/components/StatusBadge';
import VerifiedBadge from '@/components/VerifiedBadge';
import CopyButton from '@/components/CopyButton';
import Icon from '@/components/Icon';
import TelegramCard from '@/components/TelegramCard';
import { STATUS, bnNum, bnDate, usd } from '@/lib/format';
import { ProfileForm, AddPageForm } from './forms';
import { archivePage } from './actions';

const tk = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const day = (d) => (d ? new Date(d).toLocaleDateString('bn-BD', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric' }) : '—');

export default async function Profile({ searchParams }) {
  const { user, profile, supabase } = await getSession();
  if (!user) redirect('/login');
  const sp = (await searchParams) || {};
  const edit = sp.edit === '1';
  const isAdmin = isStaff(profile);

  const [{ data: pages }, { data: orders }, { data: sum }, { data: accessSet }, { data: pays }, { data: tg }] = await Promise.all([
    supabase.from('facebook_pages').select('*').eq('customer_id', user.id).eq('archived', false).order('created_at'),
    isAdmin ? { data: [] } : supabase.from('orders').select('id, order_no, service_name, page_name, status, payment_status, total_bdt, paid_amount, budget_usd, spent_usd, created_at').eq('customer_id', user.id).order('created_at', { ascending: false }),
    isAdmin ? { data: null } : supabase.rpc('customer_summary').single(),
    supabase.from('settings').select('value').eq('key', accessKey(profile.work_type)).maybeSingle(),
    isAdmin ? { data: [] } : supabase.from('payments').select('amount, status, method').eq('customer_id', user.id),
    isAdmin ? { data: null } : supabase.rpc('tg_link_status'),
  ]);

  const list = orders || [];
  const count = (s) => list.filter((o) => o.status === s).length;
  const active = list.filter((o) => o.status !== 'cancelled');
  const spentBdt = active.reduce((a, o) => a + Number(o.total_bdt || 0), 0);
  const budgetUsd = active.reduce((a, o) => a + Number(o.budget_usd || 0), 0);
  const paidTotal = (pays || []).filter((p) => p.status === 'verified' && p.method !== 'wallet').reduce((a, p) => a + Number(p.amount || 0), 0);
  const monthKey = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).slice(0, 7);
  const thisMonth = list.filter((o) => new Date(o.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).slice(0, 7) === monthKey);
  const byService = Object.entries(active.reduce((m, o) => ((m[o.service_name] = (m[o.service_name] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
  const byPage = Object.entries(active.reduce((m, o) => (o.page_name ? ((m[o.page_name] = (m[o.page_name] || 0) + 1), m) : m), {})).sort((a, b) => b[1] - a[1]);
  const access = accessSet?.value || {};
  const initial = (profile.full_name || profile.email || '?').trim().charAt(0).toUpperCase();
  const steps = [['pending', '#f59e0b'], ['accepted', '#6366f1'], ['running', '#2563eb'], ['off', '#64748b'], ['completed', '#16a34a'], ['cancelled', '#dc2626']];

  return (
    <>
      <TopBar profile={profile} active="/profile" />
      <main className="wrap narrow pf">
        {/* ── profile card ── */}
        <section className="card pf-head">
          <div className="pf-top">
            <Avatar src={profile.avatar_url} text={initial} className="pf-av" />
            <div className="pf-who">
              <h1>{profile.full_name || 'নাম যোগ করুন'} <VerifiedBadge profile={profile} size={20} /></h1>
              <small>{isAdmin ? 'অ্যাডমিন' : 'কাস্টমার'} · সদস্য {day(profile.created_at)} থেকে</small>
              <div><StatusBadge status={profile.status} /></div>
            </div>
            <Link href={edit ? '/profile' : '/profile?edit=1'} className={`btn sm ${edit ? 'ghost' : ''} pf-edit`}>
              <Icon name={edit ? 'x' : 'edit'} size={16} />{edit ? 'বাতিল' : 'এডিট করুন'}
            </Link>
          </div>
          {sp.saved === '1' && !edit && <div className="alert ok">✔ প্রোফাইল সংরক্ষণ হয়েছে।</div>}
          {sp.need === 'phone' && edit && <div className="alert warn">📱 এগিয়ে যেতে আপনার সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)। জরুরি প্রয়োজনে আমরা এই নম্বরে যোগাযোগ করবো।</div>}
          {edit ? <ProfileForm profile={profile} /> : (
            <ul className="pf-info">
              <li><i>✉️</i><span><small>ইমেইল</small>{profile.email}</span></li>
              <li><i>📱</i><span><small>মোবাইল</small>{profile.phone || <em>যোগ করা হয়নি</em>}</span></li>
              <li><i>💬</i><span><small>হোয়াটসঅ্যাপ</small>{profile.whatsapp || <em>যোগ করা হয়নি</em>}</span></li>
              {!isAdmin && <li><i>⏳</i><span><small>বাকিতে অর্ডার (Pay Later)</small>{sum?.pay_later_enabled ? `চালু · লিমিট ${tk(sum.pay_later_limit)}` : 'চালু নেই'}</span></li>}
            </ul>
          )}
        </section>

        {!isAdmin && <>
          {/* ── money & order numbers ── */}
          <h3 className="sec-h">হিসাবের সারসংক্ষেপ</h3>
          <div className="stats">
            <Link href="/wallet" className="stat"><span>💰 ব্যালেন্স</span><b className="ok">{tk(sum?.wallet)}</b></Link>
            <Link href="/payments" className="stat"><span>🧾 মোট বকেয়া</span><b className={Number(sum?.due) > 0 ? 'bad' : ''}>{tk(sum?.due)}</b></Link>
            <Link href="/payments" className="stat"><span>✅ মোট পরিশোধ</span><b>{tk(paidTotal)}</b></Link>
            <Link href="/orders" className="stat"><span>📦 মোট অর্ডার</span><b>{bnNum(list.length)}</b><small>এ মাসে {bnNum(thisMonth.length)}টি</small></Link>
            <Link href="/orders" className="stat"><span>🟢 এড চলছে</span><b>{bnNum(count('running'))}</b></Link>
            <div className="stat"><span>💵 মোট বাজেট</span><b>{usd(budgetUsd)}</b><small>{tk(spentBdt)}</small></div>
            {sum?.pay_later_enabled && <div className="stat"><span>⏳ আরও বাকি নেওয়া যাবে</span><b>{tk(sum.available_credit)}</b></div>}
            {Number(sum?.pending_payments) > 0 && <Link href="/payments" className="stat"><span>🔎 যাচাই হচ্ছে</span><b>{tk(sum.pending_payments)}</b></Link>}
          </div>

          {/* ── where to send page access ── */}
          {(access.link || access.business_portfolio_id) && (
            <section className="card pf-access">
              <h2>🔑 পেজের এক্সেস যেখানে পাঠাবেন</h2>
              <p className="muted">এড চালাতে আপনার ফেসবুক পেজে নিচের আইডিতে এক্সেস দিন। এক্সেস দেওয়া থাকলে এড দ্রুত চালু করা যায়।</p>
              {access.link && <div className="pf-copy"><span><small>এক্সেস লিংক</small><b>{access.link}</b></span><CopyButton text={access.link} title="লিংক কপি" /></div>}
              {access.business_portfolio_id && <div className="pf-copy"><span><small>Business Portfolio ID</small><b>{access.business_portfolio_id}</b></span><CopyButton text={access.business_portfolio_id} title="আইডি কপি" /></div>}
              <ol className="pf-steps">
                <li>ফেসবুকে আপনার পেজের <b>Settings → Page access</b> খুলুন।</li>
                <li><b>Add new</b> চেপে ওপরের লিংকের আইডিটা খুঁজে নিন।</li>
                <li>পুরো এক্সেস (Full control বা Ads) দিয়ে সেভ করুন।</li>
              </ol>
            </section>
          )}

          {/* ── order history summary ── */}
          <section className="card">
            <div className="pf-h"><h2>📊 অর্ডারের ইতিহাস</h2><Link href="/orders">সব অর্ডার ›</Link></div>
            {list.length === 0 ? <p className="muted">এখনো কোনো অর্ডার করা হয়নি। <Link href="/orders/new">প্রথম অর্ডার দিন →</Link></p> : <>
              <div className="pf-bar" aria-hidden="true">
                {steps.map(([s, c]) => count(s) > 0 && <i key={s} style={{ flex: count(s), background: c }} />)}
              </div>
              <div className="pf-legend">
                {steps.map(([s, c]) => count(s) > 0 && <span key={s}><i style={{ background: c }} />{STATUS[s].label} <b>{bnNum(count(s))}</b></span>)}
              </div>
              <div className="pf-facts">
                {byService[0] && <div><small>সবচেয়ে বেশি নেওয়া সেবা</small><b>{byService[0][0]}</b><em>{bnNum(byService[0][1])}টি অর্ডার</em></div>}
                {byPage[0] && <div><small>সবচেয়ে বেশি প্রমোট করা পেজ</small><b>{byPage[0][0]}</b><em>{bnNum(byPage[0][1])}টি অর্ডার</em></div>}
                <div><small>প্রথম অর্ডার</small><b>{day(list[list.length - 1].created_at)}</b></div>
                <div><small>সর্বশেষ অর্ডার</small><b>{day(list[0].created_at)}</b></div>
              </div>
              <h3 className="sec-h">সাম্প্রতিক অর্ডার</h3>
              <div className="pf-orders">
                {list.slice(0, 6).map((o) => (
                  <Link key={o.id} href={`/orders/${o.id}`} className="pf-order">
                    <span><b>#{bnNum(o.order_no)} · {o.service_name}</b><small>{o.page_name || '—'} · {bnDate(o.created_at)}</small></span>
                    <span className="pf-order-r"><b>{o.total_bdt == null ? 'কোটেশন বাকি' : tk(o.total_bdt)}</b><em className={`badge ${STATUS[o.status]?.cls}`}>{STATUS[o.status]?.label}</em></span>
                  </Link>
                ))}
              </div>
            </>}
          </section>
        </>}

        {/* ── facebook pages ── */}
        {!isAdmin && (
          <section className="card">
            <div className="pf-h"><h2>📘 আপনার ফেসবুক পেজ</h2><span className="muted">{bnNum((pages || []).length)}টি</span></div>
            <div className="list" style={{ marginBottom: 12 }}>
              {(pages || []).length === 0 && <p className="muted">এখনো কোনো পেজ যোগ করা হয়নি।</p>}
              {(pages || []).map((p) => (
                <div className="row" key={p.id}>
                  <div><b><PageLink name={p.name} url={p.url} /></b>{p.url && <div className="muted"><a href={p.url} target="_blank" rel="noopener noreferrer">{p.url}</a></div>}</div>
                  <form action={archivePage}><input type="hidden" name="id" value={p.id} /><button className="btn sm ghost">সরান</button></form>
                </div>
              ))}
            </div>
            <details className="pf-add"><summary>+ নতুন পেজ যোগ করুন</summary><AddPageForm /></details>
          </section>
        )}

        {!isAdmin && <TelegramCard status={tg} />}

        {/* ── shortcuts ── */}
        <section className="pf-links">
          {!isAdmin && <Link href="/ledger"><Icon name="book" />হিসাবের খাতা</Link>}
          {!isAdmin && <Link href="/wallet"><Icon name="wallet" />ব্যালেন্স ও ফেরত</Link>}
          <Link href="/notifications"><Icon name="bell" />নোটিফিকেশন সেটিং</Link>
          {!isAdmin && <Link href="/support"><Icon name="chat" />সাপোর্ট</Link>}
          <form action="/auth/signout" method="post"><button className="bad"><Icon name="logout" />লগআউট</button></form>
        </section>
      </main>
    </>
  );
}
