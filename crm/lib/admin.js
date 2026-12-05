import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import { isStaff, can } from '@/lib/perms';

// staff only; with perm, also that permission (admin has all)
export async function requireAdmin(perm) {
  const s = await getSession();
  if (!s.user) redirect('/login');
  if (!isStaff(s.profile)) redirect(s.profile?.role && s.profile.role !== 'customer' ? '/suspended' : '/');
  if (perm && !can(s.profile, perm)) redirect('/admin?denied=1');
  return s;
}
