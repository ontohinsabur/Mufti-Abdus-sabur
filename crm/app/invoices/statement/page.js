import { redirect } from 'next/navigation';
import { getSession } from '@/lib/supabase/server';
import PrintButton from '@/components/PrintButton';
import { myInvoices, money, invDate } from '@/lib/invoiceList';

export const metadata = { title: 'ইনভয়েস স্টেটমেন্ট | MAS CRM' };

// সব ইনভয়েসের এক পাতার হিসাব — প্রিন্ট/PDF করা যায়
export default async function Statement() {
  const { supabase, user, profile } = await getSession();
  if (!user) redirect('/login');
  const [rows, { data: biz }] = await Promise.all([myInvoices(supabase), supabase.from('settings').select('value').eq('key', 'business').maybeSingle()]);
  const live = rows.filter((o) => o.status !== 'cancelled');
  const total = live.reduce((a, o) => a + Number(o.total_bdt || 0), 0);
  const paid = live.reduce((a, o) => a + Math.min(Number(o.paid_amount || 0), Number(o.total_bdt || 0)), 0);
  const due = rows.reduce((a, o) => a + o.due, 0);
  const b = biz?.value || {};
  return (
    <main className="stm">
      <div className="stm-tools no-print"><a href="/invoices" className="btn ghost">← ইনভয়েস</a><PrintButton label="⬇ PDF ডাউনলোড / প্রিন্ট" /></div>
      <article className="stm-paper">
        <header className="stm-head">
          <div><img src="/brand-logo.svg" alt={b.name || 'Mufti Abdus Sabur'} /><small>{b.tagline}</small></div>
          <div className="stm-title"><b>STATEMENT</b><small>তারিখ: {invDate(new Date())}</small></div>
        </header>
        <div className="stm-to"><small>গ্রাহক</small><b>{profile.full_name || profile.email}</b><span>{profile.email}{profile.phone ? ` · ${profile.phone}` : ''}</span></div>
        <div className="stm-sum">
          <div><small>মোট বিল</small><b>{money(total)}</b></div>
          <div><small>পরিশোধিত</small><b>{money(paid)}</b></div>
          <div className={due > 0.009 ? 'bad' : ''}><small>বকেয়া</small><b>{money(due)}</b></div>
        </div>
        <table className="stm-table">
          <thead><tr><th>তারিখ</th><th>ইনভয়েস</th><th>সার্ভিস</th><th>মোট</th><th>পরিশোধিত</th><th>বকেয়া</th></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id} className={o.status === 'cancelled' ? 'x' : ''}>
                <td data-l="তারিখ">{invDate(o.created_at)}</td>
                <td className="mono" data-l="ইনভয়েস">{o.invoice_no || `#${o.order_no}`}</td>
                <td data-l="সার্ভিস">{o.service_name}{o.status === 'cancelled' ? ' (বাতিল)' : ''}</td>
                <td data-l="মোট">{money(o.total_bdt)}</td>
                <td data-l="পরিশোধিত">{money(Math.min(Number(o.paid_amount || 0), Number(o.total_bdt || 0)))}</td>
                <td data-l="বকেয়া">{o.due > 0.009 ? money(o.due) : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={3} className="stm-ft">সর্বমোট</td><td data-l="মোট বিল">{money(total)}</td><td data-l="পরিশোধিত">{money(paid)}</td><td data-l="বকেয়া">{money(due)}</td></tr></tfoot>
        </table>
        <footer className="stm-foot">{b.name || 'Mufti Abdus Sabur'} · muftiabdussabur.com{b.phone ? ` · ${b.phone}` : ''}</footer>
      </article>
    </main>
  );
}
