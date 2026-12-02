// Put customers with the most orders first (cancelled orders not counted), then by name.
export async function rankByOrders(supabase, list) {
  const rows = list || [];
  if (!rows.length) return rows;
  const { data } = await supabase.rpc('customer_order_counts');
  const n = Object.fromEntries((data || []).map((r) => [r.customer_id, Number(r.n)]));
  return rows
    .map((c) => ({ ...c, order_count: n[c.id] || 0 }))
    .sort((a, b) => b.order_count - a.order_count || (a.full_name || a.email || '').localeCompare(b.full_name || b.email || ''));
}
