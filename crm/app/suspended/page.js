import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { isStaff } from '@/lib/perms';

export const metadata = { title: 'এক্সেস বন্ধ | MAS CRM' };

export default async function Suspended() {
  const { user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin');
  if (!profile || profile.role === 'customer') redirect('/dashboard');
  return (
    <main className="wrap" style={{ maxWidth: 460, paddingTop: 80, textAlign: 'center' }}>
      <div className="panel">
        <div style={{ fontSize: 48 }}>⏸</div>
        <h1 style={{ margin: '8px 0' }}>আপনার এক্সেস সাময়িক বন্ধ</h1>
        <p className="muted">অ্যাডমিন আপনার টিম এক্সেস বন্ধ রেখেছেন। দরকার হলে অ্যাডমিনের সাথে যোগাযোগ করুন।</p>
        <form action="/auth/signout" method="post"><button className="btn">লগআউট</button></form>
      </div>
    </main>
  );
}
