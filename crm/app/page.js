import { isStaff } from '@/lib/perms';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';

export default async function Home() {
  const { user, profile } = await getSession();
  if (!user) redirect('/login');
  // লগইনের আগে Share করা লিংক থাকলে সেটা নিয়ে অর্ডার ফর্মে
  if ((isStaff(profile) || profile?.status === 'approved') && (await cookies()).get('mas_share')) redirect('/share?resume=1');
  if (isStaff(profile)) redirect('/admin');
  if (profile && ['manager', 'assistant'].includes(profile.role)) redirect('/suspended');
  if (profile?.status !== 'approved') redirect('/pending');
  redirect('/dashboard');
}
