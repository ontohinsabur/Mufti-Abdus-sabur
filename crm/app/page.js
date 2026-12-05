import { isStaff } from '@/lib/perms';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';

export default async function Home() {
  const { user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin');
  if (profile && ['manager', 'assistant'].includes(profile.role)) redirect('/suspended');
  if (profile?.status !== 'approved') redirect('/pending');
  redirect('/dashboard');
}
