import { isStaff } from '@/lib/perms';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import TopBar from '@/components/TopBar';
import LedgerHome from '@/components/LedgerHome';
import { buildLedger } from '@/lib/money';

export default async function Ledger() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  if (isStaff(profile)) redirect('/admin/customers');
  const since = new Date(Date.now() - 2 * 86400000).toISOString();
  const [ledger, { data: pending }, { data: sum }] = await Promise.all([
    buildLedger(supabase, user.id),
    supabase.from('payments').select('amount, method, trx_id, created_at').eq('customer_id', user.id).eq('status', 'submitted').gte('created_at', since),
    supabase.rpc('customer_summary').single(),
  ]);
  return (
    <>
      <TopBar profile={profile} active="/ledger" />
      <main className="wrap"><LedgerHome ledger={ledger} pending={pending || []} wallet={Number(sum?.wallet || 0)} /></main>
    </>
  );
}
