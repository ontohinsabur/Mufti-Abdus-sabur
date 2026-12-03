import Link from 'next/link';
import { requireAdmin } from '@/lib/admin';
import TopBar from '@/components/TopBar';
import ChatList from '@/components/ChatList';

export default async function AdminSupport({ searchParams }) {
  const { supabase, user, profile } = await requireAdmin();
  const sp = (await searchParams) || {}; const st = sp.status === 'closed' ? 'closed' : 'open';
  const q = (sp.q || '').trim().toLowerCase();
  const { data } = await supabase.from('support_tickets').select('*, profiles(full_name, email, phone, status, role)').eq('status', st).order('last_message_at', { ascending: false });
  const tickets = (data || []).filter((t) => !q || [t.subject, t.last_message, t.profiles?.full_name, t.profiles?.email, t.profiles?.phone].some((x) => (x || '').toLowerCase().includes(q)));
  return (
    <>
      <TopBar profile={profile} active="/admin/support" />
      <main className="wrap narrow chat-index">
        <div className="chat-index-h">
          <h1>সাপোর্ট</h1>
          <Link href="/admin/support/new" className="chat-new" title="কাস্টমারকে মেসেজ দিন">✎<span>নতুন মেসেজ</span></Link>
        </div>
        <form className="chat-search"><input name="q" defaultValue={sp.q || ''} placeholder="🔍 নাম, বিষয় বা বার্তা খুঁজুন" />{st === 'closed' && <input type="hidden" name="status" value="closed" />}</form>
        <div className="chat-tabs">
          <Link href="/admin/support" className={st === 'open' ? 'on' : ''}>চলমান</Link>
          <Link href="/admin/support?status=closed" className={st === 'closed' ? 'on' : ''}>বন্ধ</Link>
        </div>
        <ChatList tickets={tickets} me={user.id} admin base="/admin/support" empty={q ? 'কিছু পাওয়া যায়নি।' : st === 'open' ? 'কোনো চলমান আলোচনা নেই।' : 'কোনো বন্ধ আলোচনা নেই।'} />
      </main>
    </>
  );
}
