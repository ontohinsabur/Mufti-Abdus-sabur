// কাস্টমারের ইনভয়েস (দাম ঠিক হওয়া অর্ডার) — বকেয়াসহ
export async function myInvoices(supabase) {
  const { data } = await supabase.from('orders')
    .select('id, order_no, invoice_no, service_name, page_name, total_bdt, paid_amount, status, created_at, pay_later, due_date')
    .not('total_bdt', 'is', null).order('created_at', { ascending: false }).limit(1000);
  return (data || []).map((o) => ({
    ...o,
    due: o.status === 'cancelled' || o.status === 'off' ? 0 : Math.max(0, Number(o.total_bdt) - Number(o.paid_amount)),
  }));
}
export const money = (x) => '৳' + Number(x || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const invDate = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' });
