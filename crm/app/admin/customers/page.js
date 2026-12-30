import WaIcon from '@/components/WaIcon';
import { rankByOrders } from '@/lib/rankCustomers';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { norm } from '@/lib/search';
import TopBar from '@/components/TopBar';
import StatusBadge from '@/components/StatusBadge';
import VerifiedBadge from '@/components/VerifiedBadge';
import WaButton from '@/components/WaButton';
import { waCustomer, waApproved } from '@/lib/waText';
import { can } from '@/lib/perms';
import { contactFlags } from '@/lib/contact';
import { bnNum } from '@/lib/format';
import Avatar from '@/components/Avatar';
import { initials, presence } from '@/lib/chatTime';

const TABS = [['pending', 'অপেক্ষমাণ'], ['approved', 'অনুমোদিত'], ['rejected', 'বাতিল'], ['all', 'সবাই']];

export default async function Customers({ searchParams }) {
  const { supabase, profile } = await requireAdmin('customers.view');
  const sp = await searchParams;
  let status = sp?.status;
  if (!status) {
    const { count } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer').eq('status', 'pending');
    status = count ? 'pending' : 'approved';
  }
  const q = norm(sp?.q).replace(/[,()%*\\]/g, ' ').trim().slice(0, 60);
  let query = supabase.from('profiles').select('*, facebook_pages(count)').eq('role', 'customer').order('created_at', { ascending: false });
  if (status !== 'all') query = query.eq('status', status);
  const tag = (sp?.tag || '').trim().slice(0, 40);
  if (tag) query = query.contains('tags', [tag]);
  if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%,whatsapp.ilike.%${q}%`);
  // ট্যাগের পাশে সংখ্যা: এখন বাছাই করা অবস্থার (অনুমোদিত/অপেক্ষমাণ…) কতজন গ্রাহক
  let tagQ = supabase.from('profiles').select('tags, status').eq('role', 'customer');
  let allQ = supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer');
  if (status !== 'all') { tagQ = tagQ.eq('status', status); allQ = allQ.eq('status', status); }
  const [{ data: raw }, { data: tagRows }, { count: allCount }, { data: tagAll }] = await Promise.all([query, tagQ.neq('tags', '{}'), allQ,
    supabase.from('profiles').select('tags').eq('role', 'customer').neq('tags', '{}')]);
  const tagCount = {}; (tagRows || []).forEach((r) => (r.tags || []).forEach((t) => { tagCount[t] = (tagCount[t] || 0) + 1; }));
  const allTags = [...new Set((tagAll || []).flatMap((r) => r.tags || []))].sort();
  const contact = can(profile, 'customers.contact');
  const qs = (o) => '/admin/customers?' + new URLSearchParams(Object.entries({ status, q, tag, ...o }).filter(([, v]) => v)).toString();
  const rows = await rankByOrders(supabase, raw);
  // অনলাইনের সবুজ বিন্দুর জন্য
  const ids = (rows || []).map((c) => c.id);
  const { data: pres } = ids.length ? await supabase.from('presence').select('user_id, last_seen_at').in('user_id', ids) : { data: [] };
  const seen = Object.fromEntries((pres || []).map((p) => [p.user_id, p.last_seen_at]));
  return (
    <>
      <TopBar profile={profile} active="/admin/customers" />
      <main className="wrap">
        <h1>গ্রাহক</h1>
        <div className="tabs">{TABS.map(([k, l]) => <Link key={k} href={`/admin/customers?status=${k}`} className={status === k ? 'active' : ''}>{l}</Link>)}</div>
        <form style={{ marginBottom: 12 }}><input type="hidden" name="status" value={status} />{tag && <input type="hidden" name="tag" value={tag} />}<input name="q" defaultValue={q} placeholder="নাম, ইমেইল বা মোবাইল দিয়ে খুঁজুন" /></form>
        {allTags.length > 0 && <nav className="chipnav sm tagnav"><Link href={qs({ tag: '' })} className={!tag ? 'on' : ''}>সব ({bnNum(allCount || 0)})</Link>{allTags.map((t) => <Link key={t} href={qs({ tag: t })} className={tag === t ? 'on' : ''}>🏷 {t} ({bnNum(tagCount[t] || 0)})</Link>)}</nav>}
        <div className="list cust-grid">
          {(rows || []).length === 0 && <p className="muted">এই তালিকায় কেউ নেই।</p>}
          {(rows || []).map((c) => (
            <div className="row cust-row" key={c.id}>
              <Link href={`/admin/customers/${c.id}`} className="cust-av-l" aria-hidden="true" tabIndex={-1}><Avatar src={c.avatar_url} text={initials(c.full_name || c.email || '?')} className={`chat-av cust-av ${presence(seen[c.id]).online ? 'on' : ''}`} /></Link>
              <Link href={`/admin/customers/${c.id}`} className="cust-main">
                <span className="cust-name"><b>{c.full_name || '(নাম নেই)'}</b><VerifiedBadge profile={c} /> <StatusBadge status={c.status} /></span>
                <div className="muted cust-contact"><span>{c.email}</span>{c.phone && <em>{c.phone}</em>}</div>
                <div className="muted cust-meta">অর্ডার: {(c.order_count || 0).toLocaleString('bn-BD')} · পেজ: {(c.facebook_pages?.[0]?.count || 0).toLocaleString('bn-BD')} · যোগ: {new Date(c.created_at).toLocaleDateString('bn-BD')}</div>
                {contactFlags(c).length > 0 && <div className="tagrow">{contactFlags(c).map((f) => <span key={f} className="tag warn">⚠ {f}</span>)}</div>}
                {(c.tags || []).length > 0 && <div className="tagrow">{c.tags.map((t) => <span key={t} className="tag">{t}</span>)}</div>}
              </Link>
              {contact && (c.whatsapp || c.phone) && <WaButton number={c.whatsapp || c.phone} text={c.status === 'approved' && !c.order_count ? waApproved(c) : waCustomer(c)} className="btn sm wa-mini" title="WhatsApp"><WaIcon /></WaButton>}
              <Link href={`/admin/customers/${c.id}`} className="cust-go" aria-hidden="true">›</Link>
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
