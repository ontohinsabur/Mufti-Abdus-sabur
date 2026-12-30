import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import { hit, normQ } from '@/lib/search';
import { bnNum } from '@/lib/format';
import TopBar from '@/components/TopBar';
import Pager, { paginate } from '@/components/Pager';
import PageRow from './PageRow';

export const metadata = { title: 'পেজ | MAS CRM' };

// সব কাস্টমারের ফেসবুক পেজ: নাম ও লিংক এক জায়গা থেকে এডিট। মেনুতে শুধু কম্পিউটারে দেখায়।
export default async function Pages({ searchParams }) {
  const { supabase, profile } = await requireAdmin('customers.edit');
  const sp = (await searchParams) || {};
  const none = sp.f === 'none';
  const k = normQ(sp.q);
  const [{ data: raw }, { data: orders }] = await Promise.all([
    supabase.from('facebook_pages').select('id, name, url, customer_id, profiles(full_name, email, phone)').eq('archived', false).order('name').limit(1000),
    supabase.from('orders').select('page_id').not('page_id', 'is', null).limit(5000),
  ]);
  const n = {}; (orders || []).forEach((o) => { n[o.page_id] = (n[o.page_id] || 0) + 1; });
  const all = (raw || []).map((p) => ({ id: p.id, name: p.name, url: p.url, customer_id: p.customer_id, customer: p.profiles?.full_name || p.profiles?.email || 'কাস্টমার', phone: p.profiles?.phone, orders: n[p.id] || 0 }));
  const noUrl = all.filter((p) => !p.url).length;
  const list = all.filter((p) => (!none || !p.url) && hit(k, null, [p.name, p.url, p.customer, p.phone]));
  const pg = paginate(list, sp, 30);
  const link = (f) => { const s = new URLSearchParams(Object.entries({ f, q: sp.q }).filter(([, v]) => v)).toString(); return `/admin/pages${s ? `?${s}` : ''}`; };
  return (
    <>
      <TopBar profile={profile} active="/admin/pages" />
      <main className="wrap pp">
        <div className="pp-head"><div><h1>পেজ</h1><p>নাম বদলালে ওই পেজের আগের সব অর্ডারেও নতুন নাম দেখাবে।</p></div></div>
        <form className="ph-search">
          {none && <input type="hidden" name="f" value="none" />}
          <label htmlFor="fpq" className="sr-only">খুঁজুন</label>
          <input id="fpq" name="q" defaultValue={sp.q || ''} placeholder="পেজের নাম, লিংক বা কাস্টমার" />
        </form>
        <nav className="pp-chips ol-chips">
          <Link href={link('')} className={none ? '' : 'on'}>সব<small>{bnNum(all.length)}</small></Link>
          <Link href={link('none')} className={none ? 'on' : ''}>লিংক নেই<small>{bnNum(noUrl)}</small></Link>
        </nav>
        {!list.length ? <div className="pp-empty"><b>∅</b><h2>কোনো পেজ পাওয়া যায়নি</h2><p>ফিল্টার বা খোঁজা বদলে দেখুন।</p></div>
          : <div className="fp-list">{pg.rows.map((p) => <PageRow key={p.id} p={p} />)}</div>}
        <Pager page={pg.page} pages={pg.pages} base="/admin/pages" sp={sp} />
      </main>
    </>
  );
}
