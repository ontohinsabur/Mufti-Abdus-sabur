import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import { bnDate } from '@/lib/format';

export const metadata = { title: 'বিজ্ঞপ্তি' };

// All active notices in full. The dashboard only shows their titles in a scrolling strip that links here.
export default async function Notices() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const { data: list } = await supabase.from('notices').select('*').eq('active', true).order('created_at', { ascending: false });
  return (
    <>
      <TopBar profile={profile} active="/notices" />
      <main className="wrap narrow">
        <h1>📢 বিজ্ঞপ্তি</h1>
        {!list?.length ? <div className="card"><p className="muted" style={{ margin: 0 }}>এখন কোনো বিজ্ঞপ্তি নেই।</p></div> : (
          list.map((x) => (
            <article key={x.id} id={`n-${x.id}`} className="card notice nt-card">
              <h2>{x.title}</h2>
              <small className="muted">{bnDate(x.created_at)}</small>
              {x.body && <p>{x.body}</p>}
            </article>
          ))
        )}
      </main>
    </>
  );
}
