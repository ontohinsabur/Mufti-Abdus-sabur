import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import { markAllRead } from '../actions';
import { bnDate } from '@/lib/format';

export const metadata = { title: 'সব নোটিফিকেশন | MAS CRM' };

// নোটিফিকেশনের তালিকা (সেটিং আলাদা পাতায়: /notifications)
export default async function AllNotifications() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { data: list } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100);
  const unread = (list || []).filter((n) => !n.read_at).length;
  return (
    <>
      <TopBar profile={profile} active="/notifications/all" />
      <main className="wrap narrow">
        <div className="panel-h" style={{ marginBottom: 12 }}><h1 style={{ margin: 0 }}>নোটিফিকেশন</h1><Link href="/notifications" className="btn sm ghost">⚙ সেটিং</Link></div>
        <div className="card">
          <div className="row" style={{ border: 0, padding: 0, marginBottom: 8 }}><h2 style={{ margin: 0 }}>সাম্প্রতিক</h2>
            {unread > 0 && <form action={markAllRead}><button className="btn sm ghost">সব পড়া হয়েছে</button></form>}</div>
          {!list?.length ? <p className="muted">এখনো কোনো নোটিফিকেশন নেই।</p> : (
            <div className="list">{list.map((n) => (
              <Link key={n.id} href={n.url || '#'} className={`row nt-row ${n.read_at ? 'read' : 'unread'}`} style={{ color: 'inherit' }}>
                <div><b className="nt-title">{!n.read_at && <i className="nt-dot" />}{n.title}</b>{n.body && <div className="muted" style={{ whiteSpace: 'pre-line' }}>{n.body}</div>}<div className="muted">{bnDate(n.created_at)}</div></div>
              </Link>
            ))}</div>
          )}
        </div>
      </main>
    </>
  );
}
